using System.Reflection;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.Routing;
using TripatraErp.Api.Modules.Auth.Controllers;
using TripatraErp.Api.Modules.Billing.Controllers;
using TripatraErp.Api.Shared.Security;
using TripatraErp.Api.Shared.Services;

namespace TripatraErp.Tests;

public sealed class RbacAndSecurityArchitectureTests
{
    private static readonly Assembly ApiAssembly = typeof(InvoicesController).Assembly;

    private static IReadOnlyList<Type> GetAllControllers() =>
        ApiAssembly.GetTypes()
            .Where(t => t.IsClass && !t.IsAbstract && typeof(ControllerBase).IsAssignableFrom(t))
            .OrderBy(t => t.FullName)
            .ToList();

    private static IReadOnlyList<MethodInfo> GetHttpActionMethods(Type controller) =>
        controller.GetMethods(BindingFlags.Instance | BindingFlags.Public | BindingFlags.DeclaredOnly)
            .Where(m => m.GetCustomAttributes<HttpMethodAttribute>(inherit: true).Any())
            .ToList();

    private static bool IsMutatingAction(MethodInfo method) =>
        method.GetCustomAttributes<HttpMethodAttribute>(inherit: true)
            .SelectMany(a => a.HttpMethods)
            .Any(m => m is "POST" or "PUT" or "PATCH" or "DELETE");

    private static IReadOnlyList<string> ExtractRequiredPermissions(MemberInfo member) =>
        member.GetCustomAttributesData()
            .Where(d => d.AttributeType == typeof(RequirePermissionAttribute))
            .Select(d => d.ConstructorArguments.FirstOrDefault().Value as string)
            .Where(code => !string.IsNullOrWhiteSpace(code))
            .Select(code => code!)
            .ToList();

    [Fact]
    public void NoControllerOrAction_ShouldUseHardcodedAuthorizeRoles()
    {
        var violations = new List<string>();

        foreach (var controller in GetAllControllers())
        {
            foreach (var attr in controller.GetCustomAttributes<AuthorizeAttribute>(inherit: true))
            {
                if (!string.IsNullOrWhiteSpace(attr.Roles))
                    violations.Add($"{controller.Name} memakai [Authorize(Roles = \"{attr.Roles}\")]");
            }

            foreach (var method in GetHttpActionMethods(controller))
            {
                foreach (var attr in method.GetCustomAttributes<AuthorizeAttribute>(inherit: true))
                {
                    if (!string.IsNullOrWhiteSpace(attr.Roles))
                        violations.Add($"{controller.Name}.{method.Name} memakai [Authorize(Roles = \"{attr.Roles}\")]");
                }
            }
        }

        Assert.True(
            violations.Count == 0,
            "Ditemukan hardcode [Authorize(Roles = ...)] yang mematahkan Custom Role & Matriks RBAC:\n- " +
            string.Join("\n- ", violations));
    }

    [Fact]
    public void EveryProtectedEndpoint_MustDeclareValidRequirePermission()
    {
        var validCodes = PermissionCatalog.All.Select(p => p.Code).ToHashSet(StringComparer.Ordinal);
        var violations = new List<string>();

        foreach (var controller in GetAllControllers())
        {
            if (controller == typeof(AuthController))
                continue; // AuthController khusus lifecycle sesi (login, me, logout)

            var classPerms = ExtractRequiredPermissions(controller);

            foreach (var method in GetHttpActionMethods(controller))
            {
                var isAnonymous =
                    method.GetCustomAttributes<AllowAnonymousAttribute>(inherit: true).Any() ||
                    controller.GetCustomAttributes<AllowAnonymousAttribute>(inherit: true).Any();

                if (isAnonymous)
                    continue;

                var methodPerms = ExtractRequiredPermissions(method);
                var effectivePerms = methodPerms.Count > 0 ? methodPerms : classPerms;

                if (effectivePerms.Count == 0)
                {
                    violations.Add($"{controller.Name}.{method.Name} tidak memiliki [RequirePermission(...)]");
                    continue;
                }

                foreach (var code in effectivePerms)
                {
                    if (!validCodes.Contains(code))
                        violations.Add($"{controller.Name}.{method.Name} memakai kode izin tidak terdaftar: '{code}'");
                }
            }
        }

        Assert.True(
            violations.Count == 0,
            "Ditemukan endpoint tanpa proteksi [RequirePermission] yang valid:\n- " +
            string.Join("\n- ", violations));
    }

    [Fact]
    public void EveryMutatingController_MustWireAuditLogService()
    {
        var violations = new List<string>();

        foreach (var controller in GetAllControllers())
        {
            var hasMutations = GetHttpActionMethods(controller).Any(IsMutatingAction);
            if (!hasMutations)
                continue;

            var ctorParams = controller.GetConstructors()
                .SelectMany(c => c.GetParameters())
                .Select(p => p.ParameterType)
                .ToList();

            var directlyInjected = ctorParams.Contains(typeof(AuditLogService));
            var injectedViaService = ctorParams.Any(depType =>
                depType.Assembly == ApiAssembly &&
                depType.GetConstructors()
                    .SelectMany(c => c.GetParameters())
                    .Any(p => p.ParameterType == typeof(AuditLogService)));

            if (!directlyInjected && !injectedViaService)
            {
                violations.Add($"{controller.Name} memiliki aksi tulis (POST/PUT/PATCH/DELETE) tanpa AuditLogService.");
            }
        }

        Assert.True(
            violations.Count == 0,
            "Setiap controller dengan aksi tulis wajib terhubung ke AuditLogService:\n- " +
            string.Join("\n- ", violations));
    }

    [Fact]
    public void PermissionCatalog_MustHaveUniqueCodesAndValidRoleMappings()
    {
        var duplicatePerms = PermissionCatalog.All
            .GroupBy(p => p.Code, StringComparer.OrdinalIgnoreCase)
            .Where(g => g.Count() > 1)
            .Select(g => g.Key)
            .ToList();

        Assert.Empty(duplicatePerms);

        var duplicateRoles = PermissionCatalog.SystemRoles
            .GroupBy(r => r.Code, StringComparer.OrdinalIgnoreCase)
            .Where(g => g.Count() > 1)
            .Select(g => g.Key)
            .ToList();

        Assert.Empty(duplicateRoles);

        var allCodes = PermissionCatalog.All.Select(p => p.Code).ToHashSet(StringComparer.Ordinal);
        foreach (var role in PermissionCatalog.SystemRoles)
        {
            var unknown = role.DefaultPermissions.Where(p => !allCodes.Contains(p)).ToList();
            Assert.True(
                unknown.Count == 0,
                $"Role '{role.Code}' memiliki permission tidak dikenal: {string.Join(", ", unknown)}");
        }
    }

    [Fact]
    public void SystemRoles_MustEnforceLeastPrivilegeBoundaries()
    {
        var byCode = PermissionCatalog.SystemRoles.ToDictionary(r => r.Code);
        var allCodes = PermissionCatalog.All.Select(p => p.Code).ToHashSet(StringComparer.Ordinal);

        // 1. Superadmin wajib punya 100% izin
        Assert.Equal(allCodes.Count, byCode["superadmin"].DefaultPermissions.Distinct().Count());

        // 2. Viewer tidak boleh punya izin tulis/hapus/void/cancel apa pun
        var viewerWritePerms = byCode["viewer"].DefaultPermissions
            .Where(p => p.EndsWith(".manage") || p.EndsWith(".void") || p.EndsWith(".delete") || p.EndsWith(".cancel"))
            .ToList();
        Assert.Empty(viewerWritePerms);

        // 3. Operasional tidak boleh menyentuh angka billing, SPH, harga BBM, bank, profil PT, cancel DO, atau governance
        var opsPerms = byCode["operasional"].DefaultPermissions.ToHashSet(StringComparer.Ordinal);
        Assert.DoesNotContain(opsPerms, p => p.StartsWith("billing."));
        Assert.DoesNotContain(opsPerms, p => p.StartsWith("quotations."));
        Assert.DoesNotContain(opsPerms, p => p.StartsWith("governance."));
        Assert.DoesNotContain(PermissionCatalog.MasterCustomersManage, opsPerms);
        Assert.DoesNotContain(PermissionCatalog.MasterProductsView, opsPerms);
        Assert.DoesNotContain(PermissionCatalog.MasterProductsManage, opsPerms);
        Assert.DoesNotContain(PermissionCatalog.MasterBanksView, opsPerms);
        Assert.DoesNotContain(PermissionCatalog.MasterCompanyManage, opsPerms);
        Assert.DoesNotContain(PermissionCatalog.DeliveryOrdersCancel, opsPerms);

        // 4. Finance default tidak boleh VOID invoice, hapus pembayaran, ubah DO, ubah profil PT, atau kelola user/role
        var finPerms = byCode["finance"].DefaultPermissions.ToHashSet(StringComparer.Ordinal);
        Assert.DoesNotContain(PermissionCatalog.BillingInvoicesVoid, finPerms);
        Assert.DoesNotContain(PermissionCatalog.BillingPaymentsDelete, finPerms);
        Assert.DoesNotContain(PermissionCatalog.DeliveryOrdersManage, finPerms);
        Assert.DoesNotContain(PermissionCatalog.DeliveryOrdersCancel, finPerms);
        Assert.DoesNotContain(PermissionCatalog.MasterCompanyManage, finPerms);
        Assert.DoesNotContain(PermissionCatalog.GovernanceRolesManage, finPerms);

        // 5. Admin Operasional tidak boleh VOID invoice, hapus pembayaran, ubah profil PT, atau ubah matriks role
        var adminPerms = byCode["admin"].DefaultPermissions.ToHashSet(StringComparer.Ordinal);
        Assert.DoesNotContain(PermissionCatalog.BillingInvoicesVoid, adminPerms);
        Assert.DoesNotContain(PermissionCatalog.BillingPaymentsDelete, adminPerms);
        Assert.DoesNotContain(PermissionCatalog.MasterCompanyManage, adminPerms);
        Assert.DoesNotContain(PermissionCatalog.GovernanceRolesManage, adminPerms);
    }
}

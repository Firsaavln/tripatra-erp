using Microsoft.EntityFrameworkCore;
using TripatraErp.Api.Modules.Auth.Entities;
using TripatraErp.Api.Shared.Security;

namespace TripatraErp.Api.Shared.Data;

public static class RbacSeeder
{
    public static async Task SeedAsync(AppDbContext db, CancellationToken ct = default)
    {
        // 1. Seed seluruh katalog permission
        var existingPerms = await db.Permissions.ToDictionaryAsync(p => p.Code, ct);
        var addedPerms = false;

        foreach (var def in PermissionCatalog.All)
        {
            if (!existingPerms.TryGetValue(def.Code, out var perm))
            {
                perm = new Permission
                {
                    Code = def.Code,
                    Module = def.Module,
                    Name = def.Name,
                    Description = def.Description
                };
                db.Permissions.Add(perm);
                existingPerms[def.Code] = perm;
                addedPerms = true;
            }
            else if (perm.Module != def.Module || perm.Name != def.Name || perm.Description != def.Description)
            {
                perm.Module = def.Module;
                perm.Name = def.Name;
                perm.Description = def.Description;
                addedPerms = true;
            }
        }

        if (addedPerms)
            await db.SaveChangesAsync(ct);

        // 2. Seed 5 System Roles bawaan + default permission jika role baru dibuat
        var existingRoles = await db.Roles
            .Include(r => r.RolePermissions)
            .ToDictionaryAsync(r => r.Code, ct);

        var rolesChanged = false;

        foreach (var roleDef in PermissionCatalog.SystemRoles)
        {
            if (!existingRoles.TryGetValue(roleDef.Code, out var role))
            {
                role = new Role
                {
                    Code = roleDef.Code,
                    Name = roleDef.Name,
                    Description = roleDef.Description,
                    IsSystem = true,
                    CreatedAt = DateTime.UtcNow,
                    UpdatedAt = DateTime.UtcNow
                };

                foreach (var code in roleDef.DefaultPermissions)
                {
                    if (existingPerms.TryGetValue(code, out var perm))
                    {
                        role.RolePermissions.Add(new RolePermission { PermissionId = perm.Id });
                    }
                }

                db.Roles.Add(role);
                rolesChanged = true;
            }
            else if (role.Code == "superadmin")
            {
                // Superadmin selalu memiliki seluruh izin terbaru saat modul baru ditambahkan
                var currentIds = role.RolePermissions.Select(rp => rp.PermissionId).ToHashSet();
                foreach (var perm in existingPerms.Values)
                {
                    if (!currentIds.Contains(perm.Id))
                    {
                        role.RolePermissions.Add(new RolePermission { PermissionId = perm.Id });
                        rolesChanged = true;
                    }
                }
            }
        }

        if (rolesChanged)
            await db.SaveChangesAsync(ct);
    }
}

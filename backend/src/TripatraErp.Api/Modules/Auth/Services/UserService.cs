using System.Text.RegularExpressions;
using Microsoft.EntityFrameworkCore;
using TripatraErp.Api.Modules.Auth.Dtos;
using TripatraErp.Api.Modules.Auth.Entities;
using TripatraErp.Api.Shared.Common;
using TripatraErp.Api.Shared.Data;
using TripatraErp.Api.Shared.Services;

namespace TripatraErp.Api.Modules.Auth.Services;

public sealed partial class UserService(
    AppDbContext db,
    AuditLogService auditLog)
{
    [GeneratedRegex("^[a-z][a-z0-9_]{1,49}$")]
    private static partial Regex RoleCodeRegex();

    public async Task<UserListResponseDto> GetUsersAsync(
        string? search,
        string? role,
        bool? isActive,
        int page,
        int pageSize,
        CancellationToken ct = default)
    {
        var safePage = Math.Max(1, page);
        var safePageSize = Math.Clamp(pageSize, 5, 50);

        var allStats = await db.Users.AsNoTracking()
            .Select(u => new { u.IsActive, u.Role })
            .ToListAsync(ct);

        var roleLookup = await db.Roles.AsNoTracking()
            .ToDictionaryAsync(r => r.Code, r => r.Name, ct);

        var summary = new UserSummaryDto(
            Total: allStats.Count,
            Active: allStats.Count(x => x.IsActive),
            Inactive: allStats.Count(x => !x.IsActive),
            SuperadminCount: allStats.Count(x => x.IsActive && x.Role == "superadmin"),
            TotalRoles: roleLookup.Count
        );

        var query = db.Users.AsNoTracking().AsQueryable();

        if (!string.IsNullOrWhiteSpace(search))
        {
            var pattern = $"%{search.Trim()}%";
            query = query.Where(u =>
                EF.Functions.ILike(u.Name, pattern) ||
                EF.Functions.ILike(u.Email, pattern));
        }

        if (!string.IsNullOrWhiteSpace(role))
        {
            var r = role.Trim().ToLowerInvariant();
            query = query.Where(u => u.Role == r);
        }

        if (isActive.HasValue)
        {
            query = query.Where(u => u.IsActive == isActive.Value);
        }

        var totalCount = await query.CountAsync(ct);
        var totalPages = Math.Max(1, (int)Math.Ceiling(totalCount / (double)safePageSize));
        if (safePage > totalPages) safePage = totalPages;

        var rows = await query
            .OrderByDescending(u => u.IsActive)
            .ThenBy(u => u.Name)
            .Skip((safePage - 1) * safePageSize)
            .Take(safePageSize)
            .ToListAsync(ct);

        var items = rows.Select(u => new UserItemDto(
            u.Id,
            u.Name,
            u.Email,
            u.Role,
            roleLookup.GetValueOrDefault(u.Role, u.Role),
            u.IsActive,
            u.TokenVersion,
            u.CreatedAt,
            u.UpdatedAt
        )).ToList();

        return new UserListResponseDto(
            summary,
            new PagedResultDto<UserItemDto>(items, safePage, safePageSize, totalCount, totalPages)
        );
    }

    public async Task<(UserItemDto? Item, string? ErrorMessage)> CreateUserAsync(
        CreateUserRequest req,
        string actorRole,
        CancellationToken ct = default)
    {
        var roleCode = req.Role.Trim().ToLowerInvariant();
        var roleEntity = await db.Roles.AsNoTracking().FirstOrDefaultAsync(r => r.Code == roleCode, ct);
        if (roleEntity is null)
            return (null, $"Role '{req.Role}' tidak ditemukan.");

        if (roleCode == "superadmin" && actorRole != "superadmin")
            return (null, "Hanya Superadmin (Owner) yang dapat membuat akun Superadmin.");

        var email = req.Email.Trim().ToLowerInvariant();
        if (await db.Users.AnyAsync(u => u.Email == email, ct))
            return (null, $"Email '{email}' sudah terdaftar pada akun lain.");

        var now = DateTime.UtcNow;
        var entity = new User
        {
            Name = req.Name.Trim(),
            Email = email,
            PasswordHash = BCrypt.Net.BCrypt.HashPassword(req.Password, workFactor: 11),
            Role = roleCode,
            IsActive = req.IsActive,
            TokenVersion = 1,
            CreatedAt = now,
            UpdatedAt = now
        };

        db.Users.Add(entity);
        await db.SaveChangesAsync(ct);

        await auditLog.RecordAsync(
            module: "Governance",
            action: "USER_CREATED",
            entityName: "User",
            entityId: entity.Id.ToString(),
            entityReference: entity.Email,
            newValues: new { entity.Name, entity.Email, entity.Role, entity.IsActive },
            ct: ct);

        return (MapUser(entity, roleEntity.Name), null);
    }

    public async Task<(UserItemDto? Item, bool NotFound, string? ErrorMessage)> UpdateUserAsync(
        long id,
        UpdateUserRequest req,
        long actorUserId,
        string actorRole,
        CancellationToken ct = default)
    {
        var entity = await db.Users.FirstOrDefaultAsync(u => u.Id == id, ct);
        if (entity is null)
            return (null, true, null);

        var nextRoleCode = req.Role.Trim().ToLowerInvariant();
        var roleEntity = await db.Roles.AsNoTracking().FirstOrDefaultAsync(r => r.Code == nextRoleCode, ct);
        if (roleEntity is null)
            return (null, false, $"Role '{req.Role}' tidak ditemukan.");

        if ((entity.Role == "superadmin" || nextRoleCode == "superadmin") && actorRole != "superadmin")
            return (null, false, "Hanya Superadmin (Owner) yang berwenang mengelola akun Superadmin.");

        if (entity.Id == actorUserId)
        {
            if (!req.IsActive)
                return (null, false, "Anda tidak dapat menonaktifkan akun sendiri.");
            if (entity.Role != nextRoleCode)
                return (null, false, "Anda tidak dapat mengubah role akun sendiri.");
        }

        // Last Superadmin Guard
        var removingSuperadmin = entity.Role == "superadmin" && entity.IsActive &&
                                 (!req.IsActive || nextRoleCode != "superadmin");
        if (removingSuperadmin)
        {
            var remainingSuperadmins = await db.Users.CountAsync(
                u => u.Role == "superadmin" && u.IsActive && u.Id != entity.Id, ct);
            if (remainingSuperadmins == 0)
                return (null, false, "Minimal harus tersisa 1 akun Superadmin aktif agar sistem tidak terkunci.");
        }

        var email = req.Email.Trim().ToLowerInvariant();
        if (await db.Users.AnyAsync(u => u.Email == email && u.Id != id, ct))
            return (null, false, $"Email '{email}' sudah digunakan akun lain.");

        var oldSnapshot = new { entity.Name, entity.Email, entity.Role, entity.IsActive };
        var securityChanged = entity.Role != nextRoleCode || entity.IsActive != req.IsActive;

        entity.Name = req.Name.Trim();
        entity.Email = email;
        entity.Role = nextRoleCode;
        entity.IsActive = req.IsActive;
        if (securityChanged)
        {
            entity.TokenVersion++;
        }
        entity.UpdatedAt = DateTime.UtcNow;

        await db.SaveChangesAsync(ct);

        await auditLog.RecordAsync(
            module: "Governance",
            action: !req.IsActive && oldSnapshot.IsActive ? "USER_DEACTIVATED" : "USER_UPDATED",
            entityName: "User",
            entityId: entity.Id.ToString(),
            entityReference: entity.Email,
            oldValues: oldSnapshot,
            newValues: new { entity.Name, entity.Email, entity.Role, entity.IsActive, sessionRevoked = securityChanged },
            reason: req.Reason,
            ct: ct);

        return (MapUser(entity, roleEntity.Name), false, null);
    }

    public async Task<(bool NotFound, string? ErrorMessage)> ResetPasswordAsync(
        long id,
        ResetUserPasswordRequest req,
        string actorRole,
        CancellationToken ct = default)
    {
        var entity = await db.Users.FirstOrDefaultAsync(u => u.Id == id, ct);
        if (entity is null)
            return (true, null);

        if (entity.Role == "superadmin" && actorRole != "superadmin")
            return (false, "Hanya Superadmin yang berwenang mereset password akun Superadmin.");

        entity.PasswordHash = BCrypt.Net.BCrypt.HashPassword(req.NewPassword, workFactor: 11);
        entity.TokenVersion++;
        entity.UpdatedAt = DateTime.UtcNow;

        await db.SaveChangesAsync(ct);

        await auditLog.RecordAsync(
            module: "Governance",
            action: "USER_PASSWORD_RESET",
            entityName: "User",
            entityId: entity.Id.ToString(),
            entityReference: entity.Email,
            newValues: new { entity.TokenVersion },
            reason: req.Reason,
            ct: ct);

        return (false, null);
    }

    public async Task<(bool NotFound, string? ErrorMessage)> RevokeSessionAsync(
        long id,
        RevokeSessionRequest req,
        long actorUserId,
        string actorRole,
        CancellationToken ct = default)
    {
        var entity = await db.Users.FirstOrDefaultAsync(u => u.Id == id, ct);
        if (entity is null)
            return (true, null);

        if (entity.Role == "superadmin" && actorRole != "superadmin")
            return (false, "Hanya Superadmin yang dapat mencabut sesi akun Superadmin.");

        if (entity.Id == actorUserId)
            return (false, "Gunakan tombol Keluar (Logout) untuk mengakhiri sesi Anda sendiri.");

        entity.TokenVersion++;
        entity.UpdatedAt = DateTime.UtcNow;
        await db.SaveChangesAsync(ct);

        await auditLog.RecordAsync(
            module: "Governance",
            action: "USER_SESSION_REVOKED",
            entityName: "User",
            entityId: entity.Id.ToString(),
            entityReference: entity.Email,
            newValues: new { entity.TokenVersion },
            reason: req.Reason ?? "Pencabutan sesi paksa oleh administrator",
            ct: ct);

        return (false, null);
    }

    // ==================== ROLE & PERMISSION MATRIX ====================

    public async Task<RolesMatrixResponseDto> GetRolesMatrixAsync(CancellationToken ct = default)
    {
        var userCounts = await db.Users.AsNoTracking()
            .GroupBy(u => u.Role)
            .Select(g => new { RoleCode = g.Key, Count = g.Count() })
            .ToDictionaryAsync(x => x.RoleCode, x => x.Count, ct);

        var roles = await db.Roles.AsNoTracking()
            .Include(r => r.RolePermissions)
                .ThenInclude(rp => rp.Permission)
            .OrderByDescending(r => r.IsSystem)
            .ThenBy(r => r.Id)
            .ToListAsync(ct);

        var allPerms = await db.Permissions.AsNoTracking()
            .OrderBy(p => p.Id)
            .Select(p => new PermissionItemDto(p.Id, p.Code, p.Module, p.Name, p.Description))
            .ToListAsync(ct);

        var roleDtos = roles.Select(r => new RoleItemDto(
            r.Id,
            r.Code,
            r.Name,
            r.Description,
            r.IsSystem,
            userCounts.GetValueOrDefault(r.Code, 0),
            r.RolePermissions.Select(rp => rp.Permission.Code).OrderBy(c => c).ToList()
        )).ToList();

        return new RolesMatrixResponseDto(roleDtos, allPerms);
    }

    public async Task<(RoleItemDto? Item, string? ErrorMessage)> CreateRoleAsync(
        UpsertRoleRequest req,
        CancellationToken ct = default)
    {
        var code = req.Code.Trim().ToLowerInvariant();
        if (!RoleCodeRegex().IsMatch(code))
            return (null, "Kode role harus huruf kecil, diawali huruf, hanya boleh huruf/angka/underscore (misal: finance_junior).");

        if (await db.Roles.AnyAsync(r => r.Code == code, ct))
            return (null, $"Role dengan kode '{code}' sudah ada.");

        var requestedCodes = req.Permissions.Select(p => p.Trim()).Distinct().ToList();
        var matchedPerms = await db.Permissions
            .Where(p => requestedCodes.Contains(p.Code))
            .ToListAsync(ct);

        var now = DateTime.UtcNow;
        var entity = new Role
        {
            Code = code,
            Name = req.Name.Trim(),
            Description = req.Description?.Trim() ?? string.Empty,
            IsSystem = false,
            CreatedAt = now,
            UpdatedAt = now,
            RolePermissions = matchedPerms
                .Select(p => new RolePermission { PermissionId = p.Id })
                .ToList()
        };

        db.Roles.Add(entity);
        await db.SaveChangesAsync(ct);

        await auditLog.RecordAsync(
            module: "Governance",
            action: "ROLE_CREATED",
            entityName: "Role",
            entityId: entity.Id.ToString(),
            entityReference: entity.Code,
            newValues: new { entity.Code, entity.Name, permissions = matchedPerms.Select(p => p.Code).ToList() },
            ct: ct);

        return (new RoleItemDto(
            entity.Id, entity.Code, entity.Name, entity.Description, entity.IsSystem, 0,
            matchedPerms.Select(p => p.Code).OrderBy(c => c).ToList()), null);
    }

    public async Task<(RoleItemDto? Item, bool NotFound, string? ErrorMessage)> UpdateRoleAsync(
        long id,
        UpsertRoleRequest req,
        CancellationToken ct = default)
    {
        var entity = await db.Roles
            .Include(r => r.RolePermissions)
                .ThenInclude(rp => rp.Permission)
            .FirstOrDefaultAsync(r => r.Id == id, ct);

        if (entity is null)
            return (null, true, null);

        if (entity.Code == "superadmin")
            return (null, false, "Izin role Superadmin terkunci penuh demi keamanan sistem.");

        var oldPerms = entity.RolePermissions.Select(rp => rp.Permission.Code).OrderBy(c => c).ToList();
        var oldSnapshot = new { entity.Name, entity.Description, permissions = oldPerms };

        var requestedCodes = req.Permissions.Select(p => p.Trim()).Distinct().ToList();
        var matchedPerms = await db.Permissions
            .Where(p => requestedCodes.Contains(p.Code))
            .ToListAsync(ct);

        entity.Name = req.Name.Trim();
        entity.Description = req.Description?.Trim() ?? string.Empty;
        entity.UpdatedAt = DateTime.UtcNow;

        db.RolePermissions.RemoveRange(entity.RolePermissions);
        entity.RolePermissions = matchedPerms
            .Select(p => new RolePermission { RoleId = entity.Id, PermissionId = p.Id })
            .ToList();

        await db.SaveChangesAsync(ct);

        var newPermCodes = matchedPerms.Select(p => p.Code).OrderBy(c => c).ToList();
        await auditLog.RecordAsync(
            module: "Governance",
            action: "ROLE_UPDATED",
            entityName: "Role",
            entityId: entity.Id.ToString(),
            entityReference: entity.Code,
            oldValues: oldSnapshot,
            newValues: new { entity.Name, entity.Description, permissions = newPermCodes },
            ct: ct);

        var userCount = await db.Users.CountAsync(u => u.Role == entity.Code, ct);
        return (new RoleItemDto(
            entity.Id, entity.Code, entity.Name, entity.Description, entity.IsSystem,
            userCount, newPermCodes), false, null);
    }

    public async Task<(bool NotFound, string? ErrorMessage)> DeleteRoleAsync(
        long id,
        CancellationToken ct = default)
    {
        var entity = await db.Roles.FirstOrDefaultAsync(r => r.Id == id, ct);
        if (entity is null)
            return (true, null);

        if (entity.IsSystem)
            return (false, "Role bawaan sistem tidak dapat dihapus.");

        var usedByUsers = await db.Users.AnyAsync(u => u.Role == entity.Code, ct);
        if (usedByUsers)
            return (false, "Role ini masih dipakai oleh user aktif/nonaktif. Pindahkan user ke role lain terlebih dahulu.");

        db.Roles.Remove(entity);
        await db.SaveChangesAsync(ct);

        await auditLog.RecordAsync(
            module: "Governance",
            action: "ROLE_DELETED",
            entityName: "Role",
            entityId: id.ToString(),
            entityReference: entity.Code,
            oldValues: new { entity.Code, entity.Name },
            ct: ct);

        return (false, null);
    }

    private static UserItemDto MapUser(User u, string roleName) =>
        new(u.Id, u.Name, u.Email, u.Role, roleName, u.IsActive, u.TokenVersion, u.CreatedAt, u.UpdatedAt);
}

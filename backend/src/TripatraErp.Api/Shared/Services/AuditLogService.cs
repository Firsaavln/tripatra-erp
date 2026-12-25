using System.Security.Claims;
using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using TripatraErp.Api.Shared.Common;
using TripatraErp.Api.Shared.Data;

namespace TripatraErp.Api.Shared.Services;

public sealed record AuditLogItemDto(
    long Id,
    DateTime CreatedAt,
    long? ActorUserId,
    string ActorName,
    string? ActorEmail,
    string ActorRole,
    string Module,
    string Action,
    string EntityName,
    string? EntityId,
    string? EntityReference,
    string? Reason,
    string? OldValuesJson,
    string? NewValuesJson,
    string? IpAddress
);

public sealed class AuditLogService(
    AppDbContext db,
    IHttpContextAccessor httpContextAccessor)
{
    private static readonly JsonSerializerOptions JsonOpts = new()
    {
        WriteIndented = false,
        PropertyNamingPolicy = JsonNamingPolicy.CamelCase
    };

    public async Task RecordAsync(
        string module,
        string action,
        string entityName,
        string? entityId = null,
        string? entityReference = null,
        object? oldValues = null,
        object? newValues = null,
        string? reason = null,
        long? actorUserIdOverride = null,
        string? actorNameOverride = null,
        string? actorEmailOverride = null,
        string? actorRoleOverride = null,
        bool saveChanges = true,
        CancellationToken ct = default)
    {
        var httpCtx = httpContextAccessor.HttpContext;
        var user = httpCtx?.User;

        long? userId = actorUserIdOverride;
        if (!userId.HasValue &&
            long.TryParse(user?.FindFirstValue(ClaimTypes.NameIdentifier), out var parsedId))
        {
            userId = parsedId;
        }

        var actorName = actorNameOverride
            ?? user?.FindFirstValue(ClaimTypes.Name)
            ?? "System";
        var actorEmail = actorEmailOverride
            ?? user?.FindFirstValue(ClaimTypes.Email);
        var actorRole = actorRoleOverride
            ?? user?.FindFirstValue(ClaimTypes.Role)
            ?? "system";

        var ip = httpCtx?.Request.Headers["CF-Connecting-IP"].FirstOrDefault()?.Trim()
                 ?? httpCtx?.Request.Headers["X-Forwarded-For"].FirstOrDefault()?.Split(',')[0].Trim()
                 ?? httpCtx?.Connection.RemoteIpAddress?.ToString();

        var entry = new AuditLog
        {
            CreatedAt = DateTime.UtcNow,
            ActorUserId = userId,
            ActorName = TruncateRequired(actorName, 150, "System"),
            ActorEmail = TruncateOptional(actorEmail, 150),
            ActorRole = TruncateRequired(actorRole, 50, "system"),
            Module = TruncateRequired(module, 80, "System"),
            Action = TruncateRequired(action, 80, "UNKNOWN"),
            EntityName = TruncateRequired(entityName, 80, "Entity"),
            EntityId = TruncateOptional(entityId, 80),
            EntityReference = TruncateOptional(entityReference, 150),
            Reason = TruncateOptional(reason, 500),
            OldValuesJson = oldValues is null ? null : JsonSerializer.Serialize(oldValues, JsonOpts),
            NewValuesJson = newValues is null ? null : JsonSerializer.Serialize(newValues, JsonOpts),
            IpAddress = TruncateOptional(ip, 64)
        };

        db.AuditLogs.Add(entry);
        if (saveChanges)
        {
            await db.SaveChangesAsync(ct);
        }
    }

    public async Task<PagedResultDto<AuditLogItemDto>> GetListAsync(
        string? search,
        string? module,
        string? action,
        DateOnly? from,
        DateOnly? to,
        int page,
        int pageSize,
        CancellationToken ct = default)
    {
        var safePage = Math.Max(1, page);
        var safePageSize = Math.Clamp(pageSize, 10, 50);

        var query = db.AuditLogs.AsNoTracking().AsQueryable();

        if (!string.IsNullOrWhiteSpace(search))
        {
            var pattern = $"%{search.Trim()}%";
            query = query.Where(a =>
                EF.Functions.ILike(a.ActorName, pattern) ||
                (a.ActorEmail != null && EF.Functions.ILike(a.ActorEmail, pattern)) ||
                (a.EntityReference != null && EF.Functions.ILike(a.EntityReference, pattern)) ||
                (a.Reason != null && EF.Functions.ILike(a.Reason, pattern)) ||
                EF.Functions.ILike(a.Action, pattern));
        }

        if (!string.IsNullOrWhiteSpace(module))
        {
            var m = module.Trim();
            query = query.Where(a => a.Module == m);
        }

        if (!string.IsNullOrWhiteSpace(action))
        {
            var act = action.Trim();
            query = query.Where(a => a.Action == act);
        }

        if (from.HasValue)
        {
            var fromUtc = DateTime.SpecifyKind(from.Value.ToDateTime(TimeOnly.MinValue).AddHours(-7), DateTimeKind.Utc);
            query = query.Where(a => a.CreatedAt >= fromUtc);
        }

        if (to.HasValue)
        {
            var toUtc = DateTime.SpecifyKind(to.Value.AddDays(1).ToDateTime(TimeOnly.MinValue).AddHours(-7), DateTimeKind.Utc);
            query = query.Where(a => a.CreatedAt < toUtc);
        }

        var totalCount = await query.CountAsync(ct);
        var totalPages = Math.Max(1, (int)Math.Ceiling(totalCount / (double)safePageSize));
        if (safePage > totalPages) safePage = totalPages;

        var items = await query
            .OrderByDescending(a => a.CreatedAt)
            .ThenByDescending(a => a.Id)
            .Skip((safePage - 1) * safePageSize)
            .Take(safePageSize)
            .Select(a => new AuditLogItemDto(
                a.Id, a.CreatedAt, a.ActorUserId, a.ActorName, a.ActorEmail, a.ActorRole,
                a.Module, a.Action, a.EntityName, a.EntityId, a.EntityReference,
                a.Reason, a.OldValuesJson, a.NewValuesJson, a.IpAddress))
            .ToListAsync(ct);

        return new PagedResultDto<AuditLogItemDto>(items, safePage, safePageSize, totalCount, totalPages);
    }

    private static string TruncateRequired(string? value, int maxLength, string fallback)
    {
        var trimmed = string.IsNullOrWhiteSpace(value) ? fallback : value.Trim();
        return trimmed.Length <= maxLength ? trimmed : trimmed[..maxLength];
    }

    private static string? TruncateOptional(string? value, int maxLength)
    {
        if (string.IsNullOrWhiteSpace(value)) return null;
        var trimmed = value.Trim();
        return trimmed.Length <= maxLength ? trimmed : trimmed[..maxLength];
    }
}

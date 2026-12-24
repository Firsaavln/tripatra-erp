namespace TripatraErp.Api.Shared.Data;

public sealed class AuditLog
{
    public long Id { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public long? ActorUserId { get; set; }
    public string ActorName { get; set; } = "System";
    public string? ActorEmail { get; set; }
    public string ActorRole { get; set; } = "system";
    public string Module { get; set; } = string.Empty;
    public string Action { get; set; } = string.Empty;
    public string EntityName { get; set; } = string.Empty;
    public string? EntityId { get; set; }
    public string? EntityReference { get; set; }
    public string? Reason { get; set; }
    public string? OldValuesJson { get; set; }
    public string? NewValuesJson { get; set; }
    public string? IpAddress { get; set; }
}

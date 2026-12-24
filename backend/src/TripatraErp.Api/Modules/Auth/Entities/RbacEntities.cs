namespace TripatraErp.Api.Modules.Auth.Entities;

public sealed class Role
{
    public long Id { get; set; }
    public string Code { get; set; } = string.Empty; // lowercase slug, misal: finance_junior
    public string Name { get; set; } = string.Empty;
    public string Description { get; set; } = string.Empty;
    public bool IsSystem { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;

    public ICollection<RolePermission> RolePermissions { get; set; } = [];
}

public sealed class Permission
{
    public long Id { get; set; }
    public string Code { get; set; } = string.Empty; // format: modul.entitas.aksi
    public string Module { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public string Description { get; set; } = string.Empty;

    public ICollection<RolePermission> RolePermissions { get; set; } = [];
}

public sealed class RolePermission
{
    public long RoleId { get; set; }
    public Role Role { get; set; } = null!;
    public long PermissionId { get; set; }
    public Permission Permission { get; set; } = null!;
}

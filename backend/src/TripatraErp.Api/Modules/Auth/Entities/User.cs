namespace TripatraErp.Api.Modules.Auth.Entities;

public sealed class User
{
    public long Id { get; set; }
    public string Name { get; set; } = string.Empty;
    public string Email { get; set; } = string.Empty;
    public string PasswordHash { get; set; } = string.Empty;
    public string Role { get; set; } = "admin"; // superadmin | admin | finance | operasional | viewer | custom role code
    public bool IsActive { get; set; } = true;
    public int TokenVersion { get; set; } = 1;
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;
}

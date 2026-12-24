using System.ComponentModel.DataAnnotations;

namespace TripatraErp.Api.Modules.Auth.Dtos;

public sealed record LoginRequest(
    [Required, EmailAddress, MaxLength(150)] string Email,
    [Required, MaxLength(255)] string Password
);

public sealed record AuthUserDto(
    long Id,
    string Name,
    string Email,
    string Role,
    IReadOnlyList<string>? Permissions = null
);

using System.ComponentModel.DataAnnotations;
using TripatraErp.Api.Shared.Common;

namespace TripatraErp.Api.Modules.Auth.Dtos;

public sealed record UserSummaryDto(
    int Total,
    int Active,
    int Inactive,
    int SuperadminCount,
    int TotalRoles
);

public sealed record UserItemDto(
    long Id,
    string Name,
    string Email,
    string Role,
    string RoleName,
    bool IsActive,
    int TokenVersion,
    DateTime CreatedAt,
    DateTime UpdatedAt
);

public sealed record UserListResponseDto(
    UserSummaryDto Summary,
    PagedResultDto<UserItemDto> Data
);

public sealed record CreateUserRequest(
    [Required, MinLength(2), MaxLength(120)] string Name,
    [Required, EmailAddress, MaxLength(150)] string Email,
    [Required, MinLength(8), MaxLength(100)] string Password,
    [Required, MaxLength(50)] string Role,
    bool IsActive = true
);

public sealed record UpdateUserRequest(
    [Required, MinLength(2), MaxLength(120)] string Name,
    [Required, EmailAddress, MaxLength(150)] string Email,
    [Required, MaxLength(50)] string Role,
    bool IsActive,
    [MaxLength(500)] string? Reason
);

public sealed record ResetUserPasswordRequest(
    [Required, MinLength(8), MaxLength(100)] string NewPassword,
    [MaxLength(500)] string? Reason
);

public sealed record RevokeSessionRequest(
    [MaxLength(500)] string? Reason
);

public sealed record PermissionItemDto(
    long Id,
    string Code,
    string Module,
    string Name,
    string Description
);

public sealed record RoleItemDto(
    long Id,
    string Code,
    string Name,
    string Description,
    bool IsSystem,
    int UserCount,
    IReadOnlyList<string> Permissions
);

public sealed record RolesMatrixResponseDto(
    IReadOnlyList<RoleItemDto> Roles,
    IReadOnlyList<PermissionItemDto> AllPermissions
);

public sealed record UpsertRoleRequest(
    [Required, MinLength(2), MaxLength(50)] string Code,
    [Required, MinLength(2), MaxLength(100)] string Name,
    [MaxLength(300)] string? Description,
    [Required] IReadOnlyList<string> Permissions
);

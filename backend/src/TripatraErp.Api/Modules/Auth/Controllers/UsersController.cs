using System.Security.Claims;
using Microsoft.AspNetCore.Mvc;
using TripatraErp.Api.Modules.Auth.Dtos;
using TripatraErp.Api.Modules.Auth.Services;
using TripatraErp.Api.Shared.Common;
using TripatraErp.Api.Shared.Security;
using TripatraErp.Api.Shared.Services;

namespace TripatraErp.Api.Modules.Auth.Controllers;

[ApiController]
[Route("api/users")]
public sealed class UsersController(UserService userService) : ControllerBase
{
    [HttpGet]
    [RequirePermission(PermissionCatalog.GovernanceUsersView)]
    public async Task<ActionResult<UserListResponseDto>> GetList(
        [FromQuery] string? q,
        [FromQuery] string? role,
        [FromQuery] bool? isActive,
        [FromQuery] int page = 1,
        [FromQuery] int pageSize = 10,
        CancellationToken ct = default)
    {
        return Ok(await userService.GetUsersAsync(q, role, isActive, page, pageSize, ct));
    }

    [HttpPost]
    [RequirePermission(PermissionCatalog.GovernanceUsersManage)]
    public async Task<ActionResult<UserItemDto>> Create(
        [FromBody] CreateUserRequest req,
        CancellationToken ct)
    {
        var actorRole = User.FindFirstValue(ClaimTypes.Role) ?? string.Empty;
        var (item, error) = await userService.CreateUserAsync(req, actorRole, ct);
        if (error is not null) return BadRequest(new { message = error });

        return Created($"/api/users/{item!.Id}", item);
    }

    [HttpPut("{id:long}")]
    [RequirePermission(PermissionCatalog.GovernanceUsersManage)]
    public async Task<ActionResult<UserItemDto>> Update(
        long id,
        [FromBody] UpdateUserRequest req,
        CancellationToken ct)
    {
        long.TryParse(User.FindFirstValue(ClaimTypes.NameIdentifier), out var actorId);
        var actorRole = User.FindFirstValue(ClaimTypes.Role) ?? string.Empty;

        var (item, notFound, error) = await userService.UpdateUserAsync(id, req, actorId, actorRole, ct);
        if (notFound) return NotFound(new { message = "User tidak ditemukan." });
        if (error is not null) return BadRequest(new { message = error });

        return Ok(item);
    }

    [HttpPost("{id:long}/reset-password")]
    [RequirePermission(PermissionCatalog.GovernanceUsersManage)]
    public async Task<IActionResult> ResetPassword(
        long id,
        [FromBody] ResetUserPasswordRequest req,
        CancellationToken ct)
    {
        var actorRole = User.FindFirstValue(ClaimTypes.Role) ?? string.Empty;
        var (notFound, error) = await userService.ResetPasswordAsync(id, req, actorRole, ct);
        if (notFound) return NotFound(new { message = "User tidak ditemukan." });
        if (error is not null) return BadRequest(new { message = error });

        return NoContent();
    }

    [HttpPost("{id:long}/revoke-session")]
    [RequirePermission(PermissionCatalog.GovernanceUsersManage)]
    public async Task<IActionResult> RevokeSession(
        long id,
        [FromBody] RevokeSessionRequest req,
        CancellationToken ct)
    {
        long.TryParse(User.FindFirstValue(ClaimTypes.NameIdentifier), out var actorId);
        var actorRole = User.FindFirstValue(ClaimTypes.Role) ?? string.Empty;

        var (notFound, error) = await userService.RevokeSessionAsync(id, req, actorId, actorRole, ct);
        if (notFound) return NotFound(new { message = "User tidak ditemukan." });
        if (error is not null) return BadRequest(new { message = error });

        return NoContent();
    }
}

[ApiController]
[Route("api/roles")]
public sealed class RolesController(UserService userService) : ControllerBase
{
    [HttpGet]
    [RequirePermission(PermissionCatalog.GovernanceUsersView)]
    public async Task<ActionResult<RolesMatrixResponseDto>> GetMatrix(CancellationToken ct)
    {
        return Ok(await userService.GetRolesMatrixAsync(ct));
    }

    [HttpPost]
    [RequirePermission(PermissionCatalog.GovernanceRolesManage)]
    public async Task<ActionResult<RoleItemDto>> Create(
        [FromBody] UpsertRoleRequest req,
        CancellationToken ct)
    {
        var (item, error) = await userService.CreateRoleAsync(req, ct);
        if (error is not null) return BadRequest(new { message = error });

        return Created($"/api/roles/{item!.Id}", item);
    }

    [HttpPut("{id:long}")]
    [RequirePermission(PermissionCatalog.GovernanceRolesManage)]
    public async Task<ActionResult<RoleItemDto>> Update(
        long id,
        [FromBody] UpsertRoleRequest req,
        CancellationToken ct)
    {
        var (item, notFound, error) = await userService.UpdateRoleAsync(id, req, ct);
        if (notFound) return NotFound(new { message = "Role tidak ditemukan." });
        if (error is not null) return BadRequest(new { message = error });

        return Ok(item);
    }

    [HttpDelete("{id:long}")]
    [RequirePermission(PermissionCatalog.GovernanceRolesManage)]
    public async Task<IActionResult> Delete(long id, CancellationToken ct)
    {
        var (notFound, error) = await userService.DeleteRoleAsync(id, ct);
        if (notFound) return NotFound(new { message = "Role tidak ditemukan." });
        if (error is not null) return BadRequest(new { message = error });

        return NoContent();
    }
}

[ApiController]
[Route("api/audit-logs")]
public sealed class AuditLogsController(AuditLogService auditLogService) : ControllerBase
{
    [HttpGet]
    [RequirePermission(PermissionCatalog.GovernanceAuditView)]
    public async Task<ActionResult<PagedResultDto<AuditLogItemDto>>> GetList(
        [FromQuery] string? q,
        [FromQuery] string? module,
        [FromQuery] string? action,
        [FromQuery] DateOnly? from,
        [FromQuery] DateOnly? to,
        [FromQuery] int page = 1,
        [FromQuery] int pageSize = 15,
        CancellationToken ct = default)
    {
        return Ok(await auditLogService.GetListAsync(q, module, action, from, to, page, pageSize, ct));
    }
}

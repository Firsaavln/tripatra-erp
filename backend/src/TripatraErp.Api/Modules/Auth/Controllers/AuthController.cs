using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.EntityFrameworkCore;
using TripatraErp.Api.Modules.Auth.Dtos;
using TripatraErp.Api.Modules.Auth.Services;
using TripatraErp.Api.Shared.Data;
using TripatraErp.Api.Shared.Security;
using TripatraErp.Api.Shared.Services;

namespace TripatraErp.Api.Modules.Auth.Controllers;

[ApiController]
[Route("api/auth")]
public sealed class AuthController(
    AppDbContext db,
    JwtTokenService jwtTokenService,
    AuditLogService auditLog,
    IWebHostEnvironment env) : ControllerBase
{
    public const string CookieName = "tripatra_token";

    [HttpPost("login")]
    [EnableRateLimiting("login")]
    public async Task<ActionResult<AuthUserDto>> Login([FromBody] LoginRequest req, CancellationToken ct)
    {
        var normalizedEmail = req.Email.Trim().ToLowerInvariant();
        var user = await db.Users.AsNoTracking().FirstOrDefaultAsync(u => u.Email == normalizedEmail, ct);

        if (user is null || !user.IsActive || !BCrypt.Net.BCrypt.Verify(req.Password, user.PasswordHash))
        {
            await auditLog.RecordAsync(
                module: "Auth",
                action: "LOGIN_FAILED",
                entityName: "User",
                entityReference: normalizedEmail,
                reason: user is { IsActive: false } ? "Akun nonaktif mencoba login" : "Kredensial tidak valid",
                actorNameOverride: user?.Name ?? "Anonymous",
                actorEmailOverride: normalizedEmail,
                actorRoleOverride: user?.Role ?? "anonymous",
                ct: ct);

            return Unauthorized(new { message = "Email atau password salah, atau akun tidak aktif." });
        }

        var (token, expiresAt) = jwtTokenService.CreateToken(user);

        Response.Cookies.Append(CookieName, token, new CookieOptions
        {
            HttpOnly = true,
            Secure = !env.IsDevelopment(),
            SameSite = SameSiteMode.Lax,
            Expires = expiresAt,
            Path = "/"
        });

        await auditLog.RecordAsync(
            module: "Auth",
            action: "LOGIN_SUCCESS",
            entityName: "User",
            entityId: user.Id.ToString(),
            entityReference: user.Email,
            actorUserIdOverride: user.Id,
            actorNameOverride: user.Name,
            actorEmailOverride: user.Email,
            actorRoleOverride: user.Role,
            ct: ct);

        var permissions = await LoadPermissionsAsync(user.Role, ct);
        return Ok(new AuthUserDto(user.Id, user.Name, user.Email, user.Role, permissions));
    }

    [Authorize]
    [HttpGet("me")]
    public async Task<ActionResult<AuthUserDto>> Me(CancellationToken ct)
    {
        var userIdStr = User.FindFirstValue(ClaimTypes.NameIdentifier);
        if (!long.TryParse(userIdStr, out var userId))
            return Unauthorized();

        var user = await db.Users
            .AsNoTracking()
            .Where(u => u.Id == userId && u.IsActive)
            .Select(u => new { u.Id, u.Name, u.Email, u.Role })
            .FirstOrDefaultAsync(ct);

        if (user is null) return Unauthorized();

        var permissions = await LoadPermissionsAsync(user.Role, ct);
        return Ok(new AuthUserDto(user.Id, user.Name, user.Email, user.Role, permissions));
    }

    [HttpPost("logout")]
    public IActionResult Logout()
    {
        Response.Cookies.Delete(CookieName, new CookieOptions { Path = "/" });
        return NoContent();
    }

    private async Task<IReadOnlyList<string>> LoadPermissionsAsync(string roleCode, CancellationToken ct)
    {
        if (roleCode == "superadmin")
            return PermissionCatalog.All.Select(p => p.Code).ToList();

        return await db.RolePermissions.AsNoTracking()
            .Where(rp => rp.Role.Code == roleCode)
            .Select(rp => rp.Permission.Code)
            .OrderBy(c => c)
            .ToListAsync(ct);
    }
}

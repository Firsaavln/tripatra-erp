using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using System.Text;
using Microsoft.IdentityModel.Tokens;
using TripatraErp.Api.Modules.Auth.Entities;

namespace TripatraErp.Api.Modules.Auth.Services;

public sealed class JwtTokenService(IConfiguration config)
{
    public (string Token, DateTimeOffset ExpiresAt) CreateToken(User user)
    {
        var expireMinutes = int.TryParse(config["Jwt:ExpireMinutes"], out var m) ? m : 120;
        var expiresAt = DateTimeOffset.UtcNow.AddMinutes(expireMinutes);

        var key = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(config["Jwt:Key"]!));
        var creds = new SigningCredentials(key, SecurityAlgorithms.HmacSha256);

        var claims = new[]
        {
            new Claim(ClaimTypes.NameIdentifier, user.Id.ToString()),
            new Claim(ClaimTypes.Name, user.Name),
            new Claim(ClaimTypes.Email, user.Email),
            new Claim(ClaimTypes.Role, user.Role),
            new Claim("tv", user.TokenVersion.ToString())
        };

        var jwt = new JwtSecurityToken(
            issuer: config["Jwt:Issuer"],
            audience: config["Jwt:Audience"],
            claims: claims,
            expires: expiresAt.UtcDateTime,
            signingCredentials: creds
        );

        return (new JwtSecurityTokenHandler().WriteToken(jwt), expiresAt);
    }
}

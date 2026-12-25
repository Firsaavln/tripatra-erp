using System.Security.Claims;
using System.Text;
using System.Threading.RateLimiting;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.HttpOverrides;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.EntityFrameworkCore;
using Microsoft.IdentityModel.Tokens;
using TripatraErp.Api.Modules.Auth.Controllers;
using TripatraErp.Api.Modules.Auth.Services;
using TripatraErp.Api.Modules.Billing.Services;
using TripatraErp.Api.Modules.DeliveryOrders.Services;
using TripatraErp.Api.Modules.MasterData.Services;
using TripatraErp.Api.Modules.Quotations.Services;
using TripatraErp.Api.Modules.Reporting.Services;
using TripatraErp.Api.Shared.Data;
using TripatraErp.Api.Shared.Middleware;
using TripatraErp.Api.Shared.Security;
using TripatraErp.Api.Shared.Services;

var builder = WebApplication.CreateBuilder(args);

// 1. PostgreSQL + EF Core + otomatis snake_case
builder.Services.AddDbContext<AppDbContext>(options =>
    options.UseNpgsql(builder.Configuration.GetConnectionString("DefaultConnection"))
           .UseSnakeCaseNamingConvention());

// 2. Controllers, ProblemDetails & Modular Services
builder.Services.AddControllers();
builder.Services.AddProblemDetails();
builder.Services.AddHttpContextAccessor();

builder.Services.AddSingleton<TerbilangService>();
builder.Services.AddSingleton<JwtTokenService>();
builder.Services.AddSingleton<IAuthorizationPolicyProvider, PermissionPolicyProvider>();
builder.Services.AddSingleton<IAuthorizationHandler, PermissionAuthorizationHandler>();

builder.Services.AddScoped<AuditLogService>();
builder.Services.AddScoped<UserService>();
builder.Services.AddScoped<DocumentNumberService>();
builder.Services.AddScoped<InvoiceCalculationService>();
builder.Services.AddScoped<DashboardService>();
builder.Services.AddScoped<ReportService>();
builder.Services.AddScoped<CustomerService>();
builder.Services.AddScoped<ProductService>();
builder.Services.AddScoped<FleetService>();
builder.Services.AddScoped<BankAccountService>();
builder.Services.AddScoped<CompanySettingService>();
builder.Services.AddScoped<QuotationService>();
builder.Services.AddScoped<DeliveryOrderService>();
builder.Services.AddScoped<InvoiceService>();

// 3. CORS ketat (wajib explicit origin saat AllowCredentials aktif)
var allowedOrigins = builder.Configuration.GetSection("Cors:AllowedOrigins").Get<string[]>()
    ?? ["http://localhost:3000"];

builder.Services.AddCors(options =>
{
    options.AddPolicy("FrontendPolicy", policy =>
    {
        policy.WithOrigins(allowedOrigins)
              .AllowAnyHeader()
              .AllowAnyMethod()
              .AllowCredentials();
    });
});

// 4. Rate Limiter anti brute-force untuk login (5 percobaan/menit per IP)
builder.Services.AddRateLimiter(options =>
{
    options.RejectionStatusCode = StatusCodes.Status429TooManyRequests;
    options.AddPolicy("login", ctx =>
        RateLimitPartition.GetFixedWindowLimiter(
            partitionKey: ctx.Connection.RemoteIpAddress?.ToString() ?? "unknown",
            factory: _ => new FixedWindowRateLimiterOptions
            {
                PermitLimit = 5,
                Window = TimeSpan.FromMinutes(1),
                QueueLimit = 0
            }));
});

// 5. JWT Auth via HttpOnly Cookie + Instant Kill-Switch (IsActive + TokenVersion) + Live RBAC Claims
var jwtKey = builder.Configuration["Jwt:Key"]
    ?? throw new InvalidOperationException("Jwt:Key belum diset di User Secrets atau Environment Variable.");

if (Encoding.UTF8.GetByteCount(jwtKey) < 32)
    throw new InvalidOperationException("Jwt:Key minimal harus 32 byte (256-bit).");

builder.Services
    .AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
    .AddJwtBearer(options =>
    {
        options.TokenValidationParameters = new TokenValidationParameters
        {
            ValidateIssuer = true,
            ValidateAudience = true,
            ValidateLifetime = true,
            ValidateIssuerSigningKey = true,
            ValidIssuer = builder.Configuration["Jwt:Issuer"],
            ValidAudience = builder.Configuration["Jwt:Audience"],
            IssuerSigningKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(jwtKey)),
            ClockSkew = TimeSpan.FromMinutes(1)
        };

        options.Events = new JwtBearerEvents
        {
            OnMessageReceived = ctx =>
            {
                if (ctx.Request.Cookies.TryGetValue(AuthController.CookieName, out var token)
                    && !string.IsNullOrWhiteSpace(token))
                {
                    ctx.Token = token;
                }
                return Task.CompletedTask;
            },
            OnTokenValidated = async ctx =>
            {
                var userIdStr = ctx.Principal?.FindFirstValue(ClaimTypes.NameIdentifier);
                var tvStr = ctx.Principal?.FindFirstValue("tv");
                if (!long.TryParse(userIdStr, out var userId) || !int.TryParse(tvStr, out var tokenVersion))
                {
                    ctx.Fail("Sesi tidak valid. Silakan login kembali.");
                    return;
                }

                var db = ctx.HttpContext.RequestServices.GetRequiredService<AppDbContext>();
                var ct = ctx.HttpContext.RequestAborted;

                var account = await db.Users
                    .AsNoTracking()
                    .Where(u => u.Id == userId)
                    .Select(u => new { u.IsActive, u.Role, u.TokenVersion })
                    .FirstOrDefaultAsync(ct);

                if (account is null || !account.IsActive)
                {
                    ctx.Fail("Akun Anda telah dinonaktifkan.");
                    return;
                }

                if (account.TokenVersion != tokenVersion)
                {
                    ctx.Fail("Sesi Anda telah dicabut karena perubahan keamanan akun. Silakan login ulang.");
                    return;
                }

                // Muat permission role secara real-time agar perubahan izin langsung berlaku
                var permCodes = account.Role == "superadmin"
                    ? PermissionCatalog.All.Select(p => p.Code).ToList()
                    : await db.RolePermissions.AsNoTracking()
                        .Where(rp => rp.Role.Code == account.Role)
                        .Select(rp => rp.Permission.Code)
                        .ToListAsync(ct);

                if (ctx.Principal?.Identity is ClaimsIdentity identity)
                {
                    foreach (var code in permCodes)
                    {
                        identity.AddClaim(new Claim("perm", code));
                    }
                }
            }
        };
    });

builder.Services.AddAuthorization();

// 6. Forwarded Headers untuk Nginx + Cloudflare Tunnel (.NET 10)
builder.Services.Configure<ForwardedHeadersOptions>(options =>
{
    options.ForwardedHeaders =
        ForwardedHeaders.XForwardedFor | ForwardedHeaders.XForwardedProto;
    options.KnownIPNetworks.Clear();
    options.KnownProxies.Clear();
});

var app = builder.Build();

var autoMigrate = app.Configuration.GetValue<bool>("Database:AutoMigrate");
if (app.Environment.IsDevelopment() || app.Environment.IsEnvironment("Testing") || autoMigrate)
{
    using var scope = app.Services.CreateScope();
    var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
    await DbSeeder.SeedAsync(db);

    if ((app.Environment.IsDevelopment() || app.Environment.IsEnvironment("Testing")) &&
        args.Contains("--seed-demo", StringComparer.OrdinalIgnoreCase))
    {
        var docNumbers = scope.ServiceProvider.GetRequiredService<DocumentNumberService>();
        var invoiceCalc = scope.ServiceProvider.GetRequiredService<InvoiceCalculationService>();
        await DemoDataSeeder.SeedAsync(db, docNumbers, invoiceCalc);
        return;
    }
}

app.UseForwardedHeaders();
app.UseMiddleware<SecurityHeadersMiddleware>();
app.UseExceptionHandler();

if (!app.Environment.IsDevelopment())
{
    app.UseHsts();
}

app.UseCors("FrontendPolicy");
app.UseRateLimiter();
app.UseAuthentication();
app.UseAuthorization();

app.MapGet("/api/health", async (AppDbContext db, CancellationToken ct) =>
{
    var canConnect = await db.Database.CanConnectAsync(ct);
    return canConnect
        ? Results.Ok(new { status = "healthy", database = "connected", timestamp = DateTime.UtcNow })
        : Results.Problem("Database PostgreSQL tidak dapat dijangkau.", statusCode: 503);
});

app.MapControllers();

app.Run();

using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using TripatraErp.Api.Modules.Reporting.Dtos;
using TripatraErp.Api.Modules.Reporting.Services;
using TripatraErp.Api.Shared.Security;

namespace TripatraErp.Api.Modules.Reporting.Controllers;

[ApiController]
[Route("api/reporting")]
public sealed class DashboardController(DashboardService dashboardService) : ControllerBase
{
    [AllowAnonymous]
    [HttpGet("branding")]
    public async Task<ActionResult<CompanyBrandingDto>> GetBranding(CancellationToken ct)
        => Ok(await dashboardService.GetBrandingAsync(ct));

    [HttpGet("dashboard")]
    [RequirePermission(PermissionCatalog.DashboardView)]
    public async Task<ActionResult<DashboardResponseDto>> GetDashboard(
        [FromQuery] string? month,
        [FromQuery] int range = 6,
        CancellationToken ct = default)
        => Ok(await dashboardService.GetDashboardAsync(month, range, ct));
}

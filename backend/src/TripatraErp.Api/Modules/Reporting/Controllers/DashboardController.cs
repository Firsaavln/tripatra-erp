using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using TripatraErp.Api.Modules.Reporting.Dtos;
using TripatraErp.Api.Modules.Reporting.Services;

namespace TripatraErp.Api.Modules.Reporting.Controllers;

[ApiController]
[Route("api/reporting")]
public sealed class DashboardController(DashboardService dashboardService) : ControllerBase
{
    [AllowAnonymous]
    [HttpGet("branding")]
    public async Task<ActionResult<CompanyBrandingDto>> GetBranding(CancellationToken ct)
    {
        var branding = await dashboardService.GetBrandingAsync(ct);
        return Ok(branding);
    }

    [Authorize]
    [HttpGet("dashboard")]
    public async Task<ActionResult<DashboardResponseDto>> GetDashboard(
        [FromQuery] string? month,
        [FromQuery] int range = 6,
        CancellationToken ct = default)
    {
        var data = await dashboardService.GetDashboardAsync(month, range, ct);
        return Ok(data);
    }
}

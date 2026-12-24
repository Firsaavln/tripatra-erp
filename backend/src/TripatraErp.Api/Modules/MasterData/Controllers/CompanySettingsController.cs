using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using TripatraErp.Api.Modules.MasterData.Dtos;
using TripatraErp.Api.Modules.MasterData.Services;

namespace TripatraErp.Api.Modules.MasterData.Controllers;

[ApiController]
[Route("api/master/company-settings")]
[Authorize]
public sealed class CompanySettingsController(CompanySettingService service) : ControllerBase
{
    [HttpGet]
    public async Task<ActionResult<CompanySettingDto>> Get(CancellationToken ct)
    {
        var data = await service.GetAsync(ct);
        return Ok(data);
    }

    [HttpPut]
    [Authorize(Roles = "superadmin")]
    public async Task<ActionResult<CompanySettingDto>> Update(
        [FromBody] UpdateCompanySettingRequest req,
        CancellationToken ct)
    {
        var updated = await service.UpdateAsync(req, ct);
        return Ok(updated);
    }
}

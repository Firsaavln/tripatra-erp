using Microsoft.AspNetCore.Mvc;
using TripatraErp.Api.Modules.MasterData.Dtos;
using TripatraErp.Api.Modules.MasterData.Services;
using TripatraErp.Api.Shared.Security;
using TripatraErp.Api.Shared.Services;

namespace TripatraErp.Api.Modules.MasterData.Controllers;

[ApiController]
[Route("api/master/company-settings")]
public sealed class CompanySettingsController(
    CompanySettingService service,
    AuditLogService auditLog) : ControllerBase
{
    [HttpGet]
    [RequirePermission(PermissionCatalog.MasterCompanyManage)]
    public async Task<ActionResult<CompanySettingDto>> Get(CancellationToken ct)
        => Ok(await service.GetAsync(ct));

    [HttpPut]
    [RequirePermission(PermissionCatalog.MasterCompanyManage)]
    public async Task<ActionResult<CompanySettingDto>> Update(
        [FromBody] UpdateCompanySettingRequest req,
        CancellationToken ct)
    {
        var before = await service.GetAsync(ct);
        var updated = await service.UpdateAsync(req, ct);

        await auditLog.RecordAsync("MasterData", "COMPANY_SETTINGS_UPDATED", "CompanySetting",
            entityId: "1",
            entityReference: updated.CompanyName,
            oldValues: before,
            newValues: updated,
            ct: ct);

        return Ok(updated);
    }
}

using Microsoft.AspNetCore.Mvc;
using TripatraErp.Api.Modules.MasterData.Dtos;
using TripatraErp.Api.Modules.MasterData.Services;
using TripatraErp.Api.Shared.Security;
using TripatraErp.Api.Shared.Services;

namespace TripatraErp.Api.Modules.MasterData.Controllers;

[ApiController]
[Route("api/master/bank-accounts")]
public sealed class BankAccountsController(
    BankAccountService bankAccountService,
    AuditLogService auditLog) : ControllerBase
{
    [HttpGet]
    [RequirePermission(PermissionCatalog.MasterBanksView)]
    public async Task<ActionResult<BankAccountListResponseDto>> GetList(CancellationToken ct)
        => Ok(await bankAccountService.GetListAsync(ct));

    [HttpPost]
    [RequirePermission(PermissionCatalog.MasterBanksManage)]
    public async Task<ActionResult<BankAccountItemDto>> Create(
        [FromBody] UpsertBankAccountRequest req,
        CancellationToken ct)
    {
        var item = await bankAccountService.CreateAsync(req, ct);

        await auditLog.RecordAsync("MasterData", "BANK_ACCOUNT_CREATED", "BankAccount",
            entityId: item.Id.ToString(), newValues: item, ct: ct);

        return Created($"/api/master/bank-accounts/{item.Id}", item);
    }

    [HttpPut("{id:long}")]
    [RequirePermission(PermissionCatalog.MasterBanksManage)]
    public async Task<ActionResult<BankAccountItemDto>> Update(
        long id,
        [FromBody] UpsertBankAccountRequest req,
        CancellationToken ct)
    {
        var item = await bankAccountService.UpdateAsync(id, req, ct);
        if (item is null) return NotFound(new { message = "Rekening bank tidak ditemukan." });

        await auditLog.RecordAsync("MasterData", "BANK_ACCOUNT_UPDATED", "BankAccount",
            entityId: id.ToString(), newValues: item, ct: ct);

        return Ok(item);
    }

    [HttpDelete("{id:long}")]
    [RequirePermission(PermissionCatalog.MasterBanksManage)]
    public async Task<IActionResult> Archive(long id, CancellationToken ct)
    {
        var archived = await bankAccountService.ArchiveAsync(id, ct);
        if (!archived) return NotFound(new { message = "Rekening bank tidak ditemukan." });

        await auditLog.RecordAsync("MasterData", "BANK_ACCOUNT_ARCHIVED", "BankAccount",
            entityId: id.ToString(), ct: ct);

        return NoContent();
    }
}

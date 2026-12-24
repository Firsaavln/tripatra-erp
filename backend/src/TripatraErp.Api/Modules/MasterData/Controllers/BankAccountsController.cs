using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using TripatraErp.Api.Modules.MasterData.Dtos;
using TripatraErp.Api.Modules.MasterData.Services;

namespace TripatraErp.Api.Modules.MasterData.Controllers;

[ApiController]
[Route("api/master/bank-accounts")]
[Authorize]
public sealed class BankAccountsController(BankAccountService bankAccountService) : ControllerBase
{
    [HttpGet]
    public async Task<ActionResult<BankAccountListResponseDto>> GetList(CancellationToken ct)
    {
        var result = await bankAccountService.GetListAsync(ct);
        return Ok(result);
    }

    [HttpPost]
    [Authorize(Roles = "superadmin,admin,finance")]
    public async Task<ActionResult<BankAccountItemDto>> Create(
        [FromBody] UpsertBankAccountRequest req,
        CancellationToken ct)
    {
        var item = await bankAccountService.CreateAsync(req, ct);
        return Created($"/api/master/bank-accounts/{item.Id}", item);
    }

    [HttpPut("{id:long}")]
    [Authorize(Roles = "superadmin,admin,finance")]
    public async Task<ActionResult<BankAccountItemDto>> Update(
        long id,
        [FromBody] UpsertBankAccountRequest req,
        CancellationToken ct)
    {
        var item = await bankAccountService.UpdateAsync(id, req, ct);
        return item is null
            ? NotFound(new { message = "Rekening bank tidak ditemukan." })
            : Ok(item);
    }

    [HttpDelete("{id:long}")]
    [Authorize(Roles = "superadmin,admin")]
    public async Task<IActionResult> Archive(long id, CancellationToken ct)
    {
        var archived = await bankAccountService.ArchiveAsync(id, ct);
        return archived ? NoContent() : NotFound(new { message = "Rekening bank tidak ditemukan." });
    }
}

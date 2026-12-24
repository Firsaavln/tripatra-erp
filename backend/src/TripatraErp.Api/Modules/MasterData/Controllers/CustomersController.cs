using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using TripatraErp.Api.Modules.MasterData.Dtos;
using TripatraErp.Api.Modules.MasterData.Services;

namespace TripatraErp.Api.Modules.MasterData.Controllers;

[ApiController]
[Route("api/master/customers")]
[Authorize(Roles = "superadmin,admin,finance,operasional")]
public sealed class CustomersController(CustomerService customerService) : ControllerBase
{
    [HttpGet]
    public async Task<ActionResult<CustomerListResponseDto>> GetList(
        [FromQuery] string? q,
        [FromQuery] string? term,
        [FromQuery] string? status,
        [FromQuery] int page = 1,
        [FromQuery] int pageSize = 10,
        CancellationToken ct = default)
    {
        var result = await customerService.GetListAsync(q, term, status, page, pageSize, ct);
        return Ok(result);
    }

    [HttpGet("next-code")]
    public async Task<ActionResult<NextCodeResponseDto>> GetNextCode(CancellationToken ct)
    {
        var code = await customerService.GenerateNextCodeAsync(ct);
        return Ok(new NextCodeResponseDto(code));
    }

    [HttpPost]
    public async Task<ActionResult<CustomerItemDto>> Create(
        [FromBody] UpsertCustomerRequest req,
        CancellationToken ct)
    {
        var (item, conflict) = await customerService.CreateAsync(req, ct);
        if (conflict is not null)
            return Conflict(new { message = conflict });

        return Created($"/api/master/customers/{item!.Id}", item);
    }

    [HttpPut("{id:long}")]
    public async Task<ActionResult<CustomerItemDto>> Update(
        long id,
        [FromBody] UpsertCustomerRequest req,
        CancellationToken ct)
    {
        var (item, notFound, conflict) = await customerService.UpdateAsync(id, req, ct);
        if (notFound)
            return NotFound(new { message = "Customer tidak ditemukan." });
        if (conflict is not null)
            return Conflict(new { message = conflict });

        return Ok(item);
    }

    [HttpDelete("{id:long}")]
    [Authorize(Roles = "superadmin,admin")]
    public async Task<IActionResult> Archive(long id, CancellationToken ct)
    {
        var archived = await customerService.ArchiveAsync(id, ct);
        return archived ? NoContent() : NotFound(new { message = "Customer tidak ditemukan." });
    }
}

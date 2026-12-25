using Microsoft.AspNetCore.Mvc;
using TripatraErp.Api.Modules.MasterData.Dtos;
using TripatraErp.Api.Modules.MasterData.Services;
using TripatraErp.Api.Shared.Security;
using TripatraErp.Api.Shared.Services;

namespace TripatraErp.Api.Modules.MasterData.Controllers;

[ApiController]
[Route("api/master/customers")]
public sealed class CustomersController(
    CustomerService customerService,
    AuditLogService auditLog) : ControllerBase
{
    [HttpGet]
    [RequirePermission(PermissionCatalog.MasterCustomersView)]
    public async Task<ActionResult<CustomerListResponseDto>> GetList(
        [FromQuery] string? q,
        [FromQuery] string? term,
        [FromQuery] string? status,
        [FromQuery] int page = 1,
        [FromQuery] int pageSize = 10,
        CancellationToken ct = default)
        => Ok(await customerService.GetListAsync(q, term, status, page, pageSize, ct));

    [HttpGet("next-code")]
    [RequirePermission(PermissionCatalog.MasterCustomersManage)]
    public async Task<ActionResult<NextCodeResponseDto>> GetNextCode(CancellationToken ct)
        => Ok(new NextCodeResponseDto(await customerService.GenerateNextCodeAsync(ct)));

    [HttpPost]
    [RequirePermission(PermissionCatalog.MasterCustomersManage)]
    public async Task<ActionResult<CustomerItemDto>> Create(
        [FromBody] UpsertCustomerRequest req,
        CancellationToken ct)
    {
        var (item, conflict) = await customerService.CreateAsync(req, ct);
        if (conflict is not null) return Conflict(new { message = conflict });

        await auditLog.RecordAsync("MasterData", "CUSTOMER_CREATED", "Customer",
            entityId: item!.Id.ToString(), newValues: item, ct: ct);

        return Created($"/api/master/customers/{item.Id}", item);
    }

    [HttpPut("{id:long}")]
    [RequirePermission(PermissionCatalog.MasterCustomersManage)]
    public async Task<ActionResult<CustomerItemDto>> Update(
        long id,
        [FromBody] UpsertCustomerRequest req,
        CancellationToken ct)
    {
        var (item, notFound, conflict) = await customerService.UpdateAsync(id, req, ct);
        if (notFound) return NotFound(new { message = "Customer tidak ditemukan." });
        if (conflict is not null) return Conflict(new { message = conflict });

        await auditLog.RecordAsync("MasterData", "CUSTOMER_UPDATED", "Customer",
            entityId: id.ToString(), newValues: item, ct: ct);

        return Ok(item);
    }

    [HttpDelete("{id:long}")]
    [RequirePermission(PermissionCatalog.MasterCustomersManage)]
    public async Task<IActionResult> Archive(long id, CancellationToken ct)
    {
        var archived = await customerService.ArchiveAsync(id, ct);
        if (!archived) return NotFound(new { message = "Customer tidak ditemukan." });

        await auditLog.RecordAsync("MasterData", "CUSTOMER_ARCHIVED", "Customer",
            entityId: id.ToString(), ct: ct);

        return NoContent();
    }
}

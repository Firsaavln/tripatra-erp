using System.Security.Claims;
using Microsoft.AspNetCore.Mvc;
using TripatraErp.Api.Modules.Quotations.Dtos;
using TripatraErp.Api.Modules.Quotations.Services;
using TripatraErp.Api.Shared.Security;
using TripatraErp.Api.Shared.Services;

namespace TripatraErp.Api.Modules.Quotations.Controllers;

[ApiController]
[Route("api/quotations")]
public sealed class QuotationsController(
    QuotationService quotationService,
    AuditLogService auditLog) : ControllerBase
{
    [HttpGet]
    [RequirePermission(PermissionCatalog.QuotationsView)]
    public async Task<ActionResult<QuotationListResponseDto>> GetList(
        [FromQuery] string? q,
        [FromQuery] string? status,
        [FromQuery] string? month,
        [FromQuery] int page = 1,
        [FromQuery] int pageSize = 10,
        CancellationToken ct = default)
        => Ok(await quotationService.GetListAsync(q, status, month, page, pageSize, ct));

    [HttpGet("form-options")]
    [RequirePermission(PermissionCatalog.QuotationsManage)]
    public async Task<ActionResult<QuotationFormOptionsDto>> GetFormOptions(
        [FromQuery] DateOnly? quotationDate,
        CancellationToken ct = default)
        => Ok(await quotationService.GetFormOptionsAsync(quotationDate, ct));

    [HttpGet("{id:long}")]
    [RequirePermission(PermissionCatalog.QuotationsView)]
    public async Task<ActionResult<QuotationDetailDto>> GetById(long id, CancellationToken ct)
    {
        var detail = await quotationService.GetByIdAsync(id, ct);
        return detail is null ? NotFound(new { message = "Penawaran harga tidak ditemukan." }) : Ok(detail);
    }

    [HttpGet("{id:long}/print")]
    [RequirePermission(PermissionCatalog.QuotationsView)]
    public async Task<ActionResult<QuotationPrintDto>> GetPrintData(long id, CancellationToken ct)
    {
        var data = await quotationService.GetPrintDataAsync(id, ct);
        return data is null ? NotFound(new { message = "Penawaran harga tidak ditemukan." }) : Ok(data);
    }

    [HttpPost]
    [RequirePermission(PermissionCatalog.QuotationsManage)]
    public async Task<ActionResult<QuotationDetailDto>> Create(
        [FromBody] UpsertQuotationRequest req,
        CancellationToken ct)
    {
        var userIdStr = User.FindFirstValue(ClaimTypes.NameIdentifier);
        long? userId = long.TryParse(userIdStr, out var parsed) ? parsed : null;

        var (item, error) = await quotationService.CreateAsync(req, userId, ct);
        if (error is not null) return BadRequest(new { message = error });

        await auditLog.RecordAsync("Quotations", "QUOTATION_CREATED", "Quotation",
            entityId: item!.Id.ToString(),
            entityReference: item.QuotationNo,
            newValues: new { item.QuotationNo, item.CustomerNameSnapshot, item.Status },
            ct: ct);

        return Created($"/api/quotations/{item.Id}", item);
    }

    [HttpPut("{id:long}")]
    [RequirePermission(PermissionCatalog.QuotationsManage)]
    public async Task<ActionResult<QuotationDetailDto>> Update(
        long id,
        [FromBody] UpsertQuotationRequest req,
        CancellationToken ct)
    {
        var (item, notFound, error) = await quotationService.UpdateAsync(id, req, ct);
        if (notFound) return NotFound(new { message = "Penawaran harga tidak ditemukan." });
        if (error is not null) return BadRequest(new { message = error });

        await auditLog.RecordAsync("Quotations", "QUOTATION_UPDATED", "Quotation",
            entityId: item!.Id.ToString(),
            entityReference: item.QuotationNo,
            newValues: new { item.QuotationNo, item.CustomerNameSnapshot, item.Status },
            ct: ct);

        return Ok(item);
    }

    [HttpPatch("{id:long}/status")]
    [RequirePermission(PermissionCatalog.QuotationsManage)]
    public async Task<ActionResult<QuotationDetailDto>> UpdateStatus(
        long id,
        [FromBody] UpdateQuotationStatusRequest req,
        CancellationToken ct)
    {
        var before = await quotationService.GetByIdAsync(id, ct);
        var (item, notFound, error) = await quotationService.UpdateStatusAsync(id, req.Status, ct);
        if (notFound) return NotFound(new { message = "Penawaran harga tidak ditemukan." });
        if (error is not null) return BadRequest(new { message = error });

        await auditLog.RecordAsync("Quotations", "QUOTATION_STATUS_UPDATED", "Quotation",
            entityId: item!.Id.ToString(),
            entityReference: item.QuotationNo,
            oldValues: before is null ? null : new { before.Status },
            newValues: new { item.Status },
            ct: ct);

        return Ok(item);
    }

    [HttpDelete("{id:long}")]
    [RequirePermission(PermissionCatalog.QuotationsManage)]
    public async Task<IActionResult> Archive(long id, CancellationToken ct)
    {
        var before = await quotationService.GetByIdAsync(id, ct);
        var (notFound, error) = await quotationService.ArchiveAsync(id, ct);
        if (notFound) return NotFound(new { message = "Penawaran harga tidak ditemukan." });
        if (error is not null) return BadRequest(new { message = error });

        await auditLog.RecordAsync("Quotations", "QUOTATION_ARCHIVED", "Quotation",
            entityId: id.ToString(),
            entityReference: before?.QuotationNo,
            ct: ct);

        return NoContent();
    }
}

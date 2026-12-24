using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using TripatraErp.Api.Modules.Quotations.Dtos;
using TripatraErp.Api.Modules.Quotations.Services;

namespace TripatraErp.Api.Modules.Quotations.Controllers;

[ApiController]
[Route("api/quotations")]
[Authorize(Roles = "superadmin,admin,finance,viewer")]
public sealed class QuotationsController(QuotationService quotationService) : ControllerBase
{
    [HttpGet]
    public async Task<ActionResult<QuotationListResponseDto>> GetList(
        [FromQuery] string? q,
        [FromQuery] string? status,
        [FromQuery] string? month,
        [FromQuery] int page = 1,
        [FromQuery] int pageSize = 10,
        CancellationToken ct = default)
    {
        var result = await quotationService.GetListAsync(q, status, month, page, pageSize, ct);
        return Ok(result);
    }

    [HttpGet("form-options")]
    [Authorize(Roles = "superadmin,admin,finance")]
    public async Task<ActionResult<QuotationFormOptionsDto>> GetFormOptions(
        [FromQuery] DateOnly? quotationDate,
        CancellationToken ct = default)
    {
        var result = await quotationService.GetFormOptionsAsync(quotationDate, ct);
        return Ok(result);
    }

    [HttpGet("{id:long}")]
    public async Task<ActionResult<QuotationDetailDto>> GetById(long id, CancellationToken ct)
    {
        var detail = await quotationService.GetByIdAsync(id, ct);
        return detail is null
            ? NotFound(new { message = "Penawaran harga tidak ditemukan." })
            : Ok(detail);
    }

    [HttpGet("{id:long}/print")]
    public async Task<ActionResult<QuotationPrintDto>> GetPrintData(long id, CancellationToken ct)
    {
        var data = await quotationService.GetPrintDataAsync(id, ct);
        return data is null
            ? NotFound(new { message = "Penawaran harga tidak ditemukan." })
            : Ok(data);
    }

    [HttpPost]
    [Authorize(Roles = "superadmin,admin,finance")]
    public async Task<ActionResult<QuotationDetailDto>> Create(
        [FromBody] UpsertQuotationRequest req,
        CancellationToken ct)
    {
        var userIdStr = User.FindFirstValue(ClaimTypes.NameIdentifier);
        long? userId = long.TryParse(userIdStr, out var parsed) ? parsed : null;

        var (item, error) = await quotationService.CreateAsync(req, userId, ct);
        if (error is not null)
            return BadRequest(new { message = error });

        return Created($"/api/quotations/{item!.Id}", item);
    }

    [HttpPut("{id:long}")]
    [Authorize(Roles = "superadmin,admin,finance")]
    public async Task<ActionResult<QuotationDetailDto>> Update(
        long id,
        [FromBody] UpsertQuotationRequest req,
        CancellationToken ct)
    {
        var (item, notFound, error) = await quotationService.UpdateAsync(id, req, ct);
        if (notFound) return NotFound(new { message = "Penawaran harga tidak ditemukan." });
        if (error is not null) return BadRequest(new { message = error });

        return Ok(item);
    }

    [HttpPatch("{id:long}/status")]
    [Authorize(Roles = "superadmin,admin,finance")]
    public async Task<ActionResult<QuotationDetailDto>> UpdateStatus(
        long id,
        [FromBody] UpdateQuotationStatusRequest req,
        CancellationToken ct)
    {
        var (item, notFound, error) = await quotationService.UpdateStatusAsync(id, req.Status, ct);
        if (notFound) return NotFound(new { message = "Penawaran harga tidak ditemukan." });
        if (error is not null) return BadRequest(new { message = error });

        return Ok(item);
    }

    [HttpDelete("{id:long}")]
    [Authorize(Roles = "superadmin,admin")]
    public async Task<IActionResult> Archive(long id, CancellationToken ct)
    {
        var (notFound, error) = await quotationService.ArchiveAsync(id, ct);
        if (notFound) return NotFound(new { message = "Penawaran harga tidak ditemukan." });
        if (error is not null) return BadRequest(new { message = error });

        return NoContent();
    }
}

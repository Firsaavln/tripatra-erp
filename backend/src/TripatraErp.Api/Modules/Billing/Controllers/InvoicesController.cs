using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using TripatraErp.Api.Modules.Billing.Dtos;
using TripatraErp.Api.Modules.Billing.Services;

namespace TripatraErp.Api.Modules.Billing.Controllers;

[ApiController]
[Route("api/invoices")]
[Authorize(Roles = "superadmin,admin,finance,viewer")]
public sealed class InvoicesController(InvoiceService invoiceService) : ControllerBase
{
    [HttpGet]
    public async Task<ActionResult<InvoiceListResponseDto>> GetList(
        [FromQuery] string? q,
        [FromQuery] string? status,
        [FromQuery] string? month,
        [FromQuery] int page = 1,
        [FromQuery] int pageSize = 10,
        CancellationToken ct = default)
    {
        var result = await invoiceService.GetListAsync(q, status, month, page, pageSize, ct);
        return Ok(result);
    }

    [HttpGet("form-options")]
    [Authorize(Roles = "superadmin,admin,finance")]
    public async Task<ActionResult<InvoiceFormOptionsDto>> GetFormOptions(
        [FromQuery] DateOnly? invoiceDate,
        [FromQuery] long? excludeInvoiceId,
        CancellationToken ct = default)
    {
        var options = await invoiceService.GetFormOptionsAsync(invoiceDate, excludeInvoiceId, ct);
        return Ok(options);
    }

    [HttpGet("{id:long}")]
    public async Task<ActionResult<InvoiceDetailDto>> GetById(long id, CancellationToken ct)
    {
        var detail = await invoiceService.GetByIdAsync(id, ct);
        return detail is null
            ? NotFound(new { message = "Invoice tidak ditemukan." })
            : Ok(detail);
    }

    [HttpGet("{id:long}/print")]
    public async Task<ActionResult<InvoicePrintDto>> GetPrintData(long id, CancellationToken ct)
    {
        var data = await invoiceService.GetPrintDataAsync(id, ct);
        return data is null
            ? NotFound(new { message = "Invoice tidak ditemukan." })
            : Ok(data);
    }

    [HttpPost]
    [Authorize(Roles = "superadmin,admin,finance")]
    public async Task<ActionResult<InvoiceDetailDto>> Create(
        [FromBody] UpsertInvoiceRequest req,
        CancellationToken ct)
    {
        var userIdStr = User.FindFirstValue(ClaimTypes.NameIdentifier);
        long? userId = long.TryParse(userIdStr, out var parsed) ? parsed : null;

        var (item, error) = await invoiceService.CreateAsync(req, userId, ct);
        if (error is not null)
            return BadRequest(new { message = error });

        return Created($"/api/invoices/{item!.Id}", item);
    }

    [HttpPut("{id:long}")]
    [Authorize(Roles = "superadmin,admin,finance")]
    public async Task<ActionResult<InvoiceDetailDto>> Update(
        long id,
        [FromBody] UpsertInvoiceRequest req,
        CancellationToken ct)
    {
        var (item, notFound, error) = await invoiceService.UpdateAsync(id, req, ct);
        if (notFound) return NotFound(new { message = "Invoice tidak ditemukan." });
        if (error is not null) return BadRequest(new { message = error });

        return Ok(item);
    }

    [HttpPost("{id:long}/payments")]
    [Authorize(Roles = "superadmin,admin,finance")]
    public async Task<ActionResult<InvoiceDetailDto>> AddPayment(
        long id,
        [FromBody] CreateInvoicePaymentRequest req,
        CancellationToken ct)
    {
        var userIdStr = User.FindFirstValue(ClaimTypes.NameIdentifier);
        long? userId = long.TryParse(userIdStr, out var parsed) ? parsed : null;

        var (item, notFound, error) = await invoiceService.AddPaymentAsync(id, req, userId, ct);
        if (notFound) return NotFound(new { message = "Invoice tidak ditemukan." });
        if (error is not null) return BadRequest(new { message = error });

        return Ok(item);
    }

    [HttpDelete("{id:long}/payments/{paymentId:long}")]
    [Authorize(Roles = "superadmin,admin,finance")]
    public async Task<ActionResult<InvoiceDetailDto>> DeletePayment(
        long id,
        long paymentId,
        CancellationToken ct)
    {
        var (item, notFound, error) = await invoiceService.DeletePaymentAsync(id, paymentId, ct);
        if (notFound) return NotFound(new { message = "Data pembayaran tidak ditemukan." });
        if (error is not null) return BadRequest(new { message = error });

        return Ok(item);
    }

    [HttpPatch("{id:long}/void")]
    [Authorize(Roles = "superadmin,admin,finance")]
    public async Task<ActionResult<InvoiceDetailDto>> Void(long id, CancellationToken ct)
    {
        var (item, notFound, error) = await invoiceService.VoidAsync(id, ct);
        if (notFound) return NotFound(new { message = "Invoice tidak ditemukan." });
        if (error is not null) return BadRequest(new { message = error });

        return Ok(item);
    }

    [HttpDelete("{id:long}")]
    [Authorize(Roles = "superadmin,admin")]
    public async Task<IActionResult> Archive(long id, CancellationToken ct)
    {
        var (notFound, error) = await invoiceService.ArchiveAsync(id, ct);
        if (notFound) return NotFound(new { message = "Invoice tidak ditemukan." });
        if (error is not null) return BadRequest(new { message = error });

        return NoContent();
    }
}

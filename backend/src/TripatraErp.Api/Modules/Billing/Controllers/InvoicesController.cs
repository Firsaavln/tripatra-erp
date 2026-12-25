using System.Security.Claims;
using Microsoft.AspNetCore.Mvc;
using TripatraErp.Api.Modules.Billing.Dtos;
using TripatraErp.Api.Modules.Billing.Services;
using TripatraErp.Api.Shared.Security;
using TripatraErp.Api.Shared.Services;

namespace TripatraErp.Api.Modules.Billing.Controllers;

[ApiController]
[Route("api/invoices")]
public sealed class InvoicesController(
    InvoiceService invoiceService,
    AuditLogService auditLog) : ControllerBase
{
    [HttpGet]
    [RequirePermission(PermissionCatalog.BillingInvoicesView)]
    public async Task<ActionResult<InvoiceListResponseDto>> GetList(
        [FromQuery] string? q,
        [FromQuery] string? status,
        [FromQuery] string? month,
        [FromQuery] int page = 1,
        [FromQuery] int pageSize = 10,
        CancellationToken ct = default)
        => Ok(await invoiceService.GetListAsync(q, status, month, page, pageSize, ct));

    [HttpGet("form-options")]
    [RequirePermission(PermissionCatalog.BillingInvoicesManage)]
    public async Task<ActionResult<InvoiceFormOptionsDto>> GetFormOptions(
        [FromQuery] DateOnly? invoiceDate,
        [FromQuery] long? excludeInvoiceId,
        CancellationToken ct = default)
        => Ok(await invoiceService.GetFormOptionsAsync(invoiceDate, excludeInvoiceId, ct));

    [HttpGet("{id:long}")]
    [RequirePermission(PermissionCatalog.BillingInvoicesView)]
    public async Task<ActionResult<InvoiceDetailDto>> GetById(long id, CancellationToken ct)
    {
        var detail = await invoiceService.GetByIdAsync(id, ct);
        return detail is null ? NotFound(new { message = "Invoice tidak ditemukan." }) : Ok(detail);
    }

    [HttpGet("{id:long}/print")]
    [RequirePermission(PermissionCatalog.BillingInvoicesView)]
    public async Task<ActionResult<InvoicePrintDto>> GetPrintData(long id, CancellationToken ct)
    {
        var data = await invoiceService.GetPrintDataAsync(id, ct);
        return data is null ? NotFound(new { message = "Invoice tidak ditemukan." }) : Ok(data);
    }

    [HttpPost]
    [RequirePermission(PermissionCatalog.BillingInvoicesManage)]
    public async Task<ActionResult<InvoiceDetailDto>> Create(
        [FromBody] UpsertInvoiceRequest req,
        CancellationToken ct)
    {
        var userIdStr = User.FindFirstValue(ClaimTypes.NameIdentifier);
        long? userId = long.TryParse(userIdStr, out var parsed) ? parsed : null;

        var (item, error) = await invoiceService.CreateAsync(req, userId, ct);
        if (error is not null) return BadRequest(new { message = error });

        await auditLog.RecordAsync("Billing", "INVOICE_CREATED", "Invoice",
            entityId: item!.Id.ToString(),
            entityReference: item.InvoiceNo,
            newValues: new { item.InvoiceNo, item.CustomerNameSnapshot, item.DppAmount, item.PpnAmount, item.TotalAmount },
            ct: ct);

        return Created($"/api/invoices/{item.Id}", item);
    }

    [HttpPut("{id:long}")]
    [RequirePermission(PermissionCatalog.BillingInvoicesManage)]
    public async Task<ActionResult<InvoiceDetailDto>> Update(
        long id,
        [FromBody] UpsertInvoiceRequest req,
        CancellationToken ct)
    {
        var before = await invoiceService.GetByIdAsync(id, ct);
        var (item, notFound, error) = await invoiceService.UpdateAsync(id, req, ct);
        if (notFound) return NotFound(new { message = "Invoice tidak ditemukan." });
        if (error is not null) return BadRequest(new { message = error });

        await auditLog.RecordAsync("Billing", "INVOICE_UPDATED", "Invoice",
            entityId: item!.Id.ToString(),
            entityReference: item.InvoiceNo,
            oldValues: before is null ? null : new { before.TotalAmount, before.DueDate, before.CustomerNameSnapshot },
            newValues: new { item.TotalAmount, item.DueDate, item.CustomerNameSnapshot },
            ct: ct);

        return Ok(item);
    }

    [HttpPost("{id:long}/payments")]
    [RequirePermission(PermissionCatalog.BillingPaymentsManage)]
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

        await auditLog.RecordAsync("Billing", "PAYMENT_RECORDED", "InvoicePayment",
            entityId: item!.Id.ToString(),
            entityReference: item.InvoiceNo,
            newValues: new { req.PaymentDate, req.Amount, req.BankAccountId, req.ReferenceNo, item.PaidAmount, item.PaymentStatus },
            reason: req.Notes,
            ct: ct);

        return Ok(item);
    }

    [HttpDelete("{id:long}/payments/{paymentId:long}")]
    [RequirePermission(PermissionCatalog.BillingPaymentsDelete)]
    public async Task<ActionResult<InvoiceDetailDto>> DeletePayment(
        long id,
        long paymentId,
        [FromQuery] string? reason,
        CancellationToken ct)
    {
        var before = await invoiceService.GetByIdAsync(id, ct);
        var removedPayment = before?.Payments.FirstOrDefault(p => p.Id == paymentId);

        var (item, notFound, error) = await invoiceService.DeletePaymentAsync(id, paymentId, ct);
        if (notFound) return NotFound(new { message = "Data pembayaran tidak ditemukan." });
        if (error is not null) return BadRequest(new { message = error });

        await auditLog.RecordAsync("Billing", "PAYMENT_DELETED", "InvoicePayment",
            entityId: paymentId.ToString(),
            entityReference: item!.InvoiceNo,
            oldValues: removedPayment is null ? null : new { removedPayment.PaymentDate, removedPayment.Amount, removedPayment.ReferenceNo },
            newValues: new { item.PaidAmount, item.PaymentStatus },
            reason: reason ?? "Penghapusan riwayat pembayaran oleh pengguna berwenang",
            ct: ct);

        return Ok(item);
    }

    [HttpPatch("{id:long}/void")]
    [RequirePermission(PermissionCatalog.BillingInvoicesVoid)]
    public async Task<ActionResult<InvoiceDetailDto>> Void(
        long id,
        [FromQuery] string? reason,
        CancellationToken ct)
    {
        var before = await invoiceService.GetByIdAsync(id, ct);
        var (item, notFound, error) = await invoiceService.VoidAsync(id, ct);
        if (notFound) return NotFound(new { message = "Invoice tidak ditemukan." });
        if (error is not null) return BadRequest(new { message = error });

        await auditLog.RecordAsync("Billing", "INVOICE_VOIDED", "Invoice",
            entityId: item!.Id.ToString(),
            entityReference: item.InvoiceNo,
            oldValues: before is null ? null : new { before.PaymentStatus, before.TotalAmount },
            newValues: new { item.PaymentStatus, item.TotalAmount },
            reason: reason ?? "Pembatalan (VOID) invoice",
            ct: ct);

        return Ok(item);
    }

    [HttpDelete("{id:long}")]
    [RequirePermission(PermissionCatalog.BillingInvoicesVoid)]
    public async Task<IActionResult> Archive(
        long id,
        [FromQuery] string? reason,
        CancellationToken ct)
    {
        var before = await invoiceService.GetByIdAsync(id, ct);
        var (notFound, error) = await invoiceService.ArchiveAsync(id, ct);
        if (notFound) return NotFound(new { message = "Invoice tidak ditemukan." });
        if (error is not null) return BadRequest(new { message = error });

        await auditLog.RecordAsync("Billing", "INVOICE_ARCHIVED", "Invoice",
            entityId: id.ToString(),
            entityReference: before?.InvoiceNo,
            oldValues: before is null ? null : new { before.InvoiceNo, before.PaymentStatus, before.TotalAmount },
            reason: reason ?? "Pengarsipan invoice VOID",
            ct: ct);

        return NoContent();
    }
}

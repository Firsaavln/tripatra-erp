using System.Security.Claims;
using Microsoft.AspNetCore.Mvc;
using TripatraErp.Api.Modules.Reporting.Dtos;
using TripatraErp.Api.Modules.Reporting.Services;
using TripatraErp.Api.Shared.Security;
using TripatraErp.Api.Shared.Services;

namespace TripatraErp.Api.Modules.Reporting.Controllers;

[ApiController]
[Route("api/reports")]
public sealed class ReportsController(
    ReportService reportService,
    AuditLogService auditLog) : ControllerBase
{
    private const string ExcelContentType =
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

    private string ActorLabel()
    {
        var name = User.FindFirstValue(ClaimTypes.Name) ?? "User";
        var email = User.FindFirstValue(ClaimTypes.Email);
        return string.IsNullOrWhiteSpace(email) ? name : $"{name} ({email})";
    }

    [HttpGet("invoices")]
    [RequirePermission(PermissionCatalog.ReportsSalesView)]
    public async Task<ActionResult<InvoiceReportResponseDto>> GetInvoiceReport(
        [FromQuery] DateOnly? from,
        [FromQuery] DateOnly? to,
        [FromQuery] string? status,
        CancellationToken ct = default)
        => Ok(await reportService.GetInvoiceReportAsync(from, to, status, ct));

    [HttpGet("invoices/export")]
    [RequirePermission(PermissionCatalog.ReportsSalesExport)]
    public async Task<IActionResult> ExportInvoiceReport(
        [FromQuery] DateOnly? from,
        [FromQuery] DateOnly? to,
        [FromQuery] string? status,
        CancellationToken ct = default)
    {
        var (bytes, fileName) = await reportService.ExportInvoiceReportExcelAsync(from, to, status, ActorLabel(), ct);
        await auditLog.RecordAsync("Reports", "REPORT_EXPORTED", "InvoiceReport",
            entityReference: fileName,
            newValues: new { from, to, status, fileName }, ct: ct);
        return File(bytes, ExcelContentType, fileName);
    }

    [HttpGet("cashflow")]
    [RequirePermission(PermissionCatalog.ReportsCashflowView)]
    public async Task<ActionResult<CashflowReportResponseDto>> GetCashflowReport(
        [FromQuery] DateOnly? from,
        [FromQuery] DateOnly? to,
        [FromQuery] long? bankAccountId,
        CancellationToken ct = default)
        => Ok(await reportService.GetCashflowReportAsync(from, to, bankAccountId, ct));

    [HttpGet("cashflow/export")]
    [RequirePermission(PermissionCatalog.ReportsCashflowExport)]
    public async Task<IActionResult> ExportCashflowReport(
        [FromQuery] DateOnly? from,
        [FromQuery] DateOnly? to,
        [FromQuery] long? bankAccountId,
        CancellationToken ct = default)
    {
        var (bytes, fileName) = await reportService.ExportCashflowReportExcelAsync(from, to, bankAccountId, ActorLabel(), ct);
        await auditLog.RecordAsync("Reports", "REPORT_EXPORTED", "CashflowReport",
            entityReference: fileName,
            newValues: new { from, to, bankAccountId, fileName }, ct: ct);
        return File(bytes, ExcelContentType, fileName);
    }

    [HttpGet("delivery-orders")]
    [RequirePermission(PermissionCatalog.ReportsOperationsView)]
    public async Task<ActionResult<DeliveryOrderReportResponseDto>> GetDeliveryOrderReport(
        [FromQuery] DateOnly? from,
        [FromQuery] DateOnly? to,
        [FromQuery] string? paymentType,
        [FromQuery] string? status,
        CancellationToken ct = default)
        => Ok(await reportService.GetDeliveryOrderReportAsync(from, to, paymentType, status, ct));

    [HttpGet("delivery-orders/export")]
    [RequirePermission(PermissionCatalog.ReportsOperationsExport)]
    public async Task<IActionResult> ExportDeliveryOrderReport(
        [FromQuery] DateOnly? from,
        [FromQuery] DateOnly? to,
        [FromQuery] string? paymentType,
        [FromQuery] string? status,
        CancellationToken ct = default)
    {
        var (bytes, fileName) = await reportService.ExportDeliveryOrderReportExcelAsync(from, to, paymentType, status, ActorLabel(), ct);
        await auditLog.RecordAsync("Reports", "REPORT_EXPORTED", "DeliveryOrderReport",
            entityReference: fileName,
            newValues: new { from, to, paymentType, status, fileName }, ct: ct);
        return File(bytes, ExcelContentType, fileName);
    }

    [HttpGet("ar-aging")]
    [RequirePermission(PermissionCatalog.ReportsArAgingView)]
    public async Task<ActionResult<ArAgingReportResponseDto>> GetArAgingReport(
        [FromQuery] DateOnly? asOfDate,
        CancellationToken ct = default)
        => Ok(await reportService.GetArAgingReportAsync(asOfDate, ct));

    [HttpGet("ar-aging/export")]
    [RequirePermission(PermissionCatalog.ReportsArAgingExport)]
    public async Task<IActionResult> ExportArAgingReport(
        [FromQuery] DateOnly? asOfDate,
        CancellationToken ct = default)
    {
        var (bytes, fileName) = await reportService.ExportArAgingReportExcelAsync(asOfDate, ActorLabel(), ct);
        await auditLog.RecordAsync("Reports", "REPORT_EXPORTED", "ArAgingReport",
            entityReference: fileName,
            newValues: new { asOfDate, fileName }, ct: ct);
        return File(bytes, ExcelContentType, fileName);
    }
}

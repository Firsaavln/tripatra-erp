using System.Security.Claims;
using Microsoft.AspNetCore.Mvc;
using TripatraErp.Api.Modules.DeliveryOrders.Dtos;
using TripatraErp.Api.Modules.DeliveryOrders.Services;
using TripatraErp.Api.Shared.Security;
using TripatraErp.Api.Shared.Services;

namespace TripatraErp.Api.Modules.DeliveryOrders.Controllers;

[ApiController]
[Route("api/delivery-orders")]
public sealed class DeliveryOrdersController(
    DeliveryOrderService doService,
    AuditLogService auditLog) : ControllerBase
{
    [HttpGet]
    [RequirePermission(PermissionCatalog.DeliveryOrdersView)]
    public async Task<ActionResult<DeliveryOrderListResponseDto>> GetList(
        [FromQuery] string? q,
        [FromQuery] string? paymentType,
        [FromQuery] string? status,
        [FromQuery] string? month,
        [FromQuery] int page = 1,
        [FromQuery] int pageSize = 10,
        CancellationToken ct = default)
        => Ok(await doService.GetListAsync(q, paymentType, status, month, page, pageSize, ct));

    [HttpGet("form-options")]
    [RequirePermission(PermissionCatalog.DeliveryOrdersManage)]
    public async Task<ActionResult<DeliveryOrderFormOptionsDto>> GetFormOptions(
        [FromQuery] DateOnly? sentDate,
        CancellationToken ct = default)
        => Ok(await doService.GetFormOptionsAsync(sentDate, ct));

    [HttpGet("{id:long}")]
    [RequirePermission(PermissionCatalog.DeliveryOrdersView)]
    public async Task<ActionResult<DeliveryOrderItemDto>> GetById(long id, CancellationToken ct)
    {
        var detail = await doService.GetByIdAsync(id, ct);
        return detail is null ? NotFound(new { message = "Delivery Order tidak ditemukan." }) : Ok(detail);
    }

    [HttpGet("{id:long}/print")]
    [RequirePermission(PermissionCatalog.DeliveryOrdersView)]
    public async Task<ActionResult<DeliveryOrderPrintDto>> GetPrintData(long id, CancellationToken ct)
    {
        var data = await doService.GetPrintDataAsync(id, ct);
        return data is null ? NotFound(new { message = "Delivery Order tidak ditemukan." }) : Ok(data);
    }

    [HttpPost]
    [RequirePermission(PermissionCatalog.DeliveryOrdersManage)]
    public async Task<ActionResult<DeliveryOrderItemDto>> Create(
        [FromBody] UpsertDeliveryOrderRequest req,
        CancellationToken ct)
    {
        var userIdStr = User.FindFirstValue(ClaimTypes.NameIdentifier);
        long? userId = long.TryParse(userIdStr, out var parsed) ? parsed : null;

        var (item, error) = await doService.CreateAsync(req, userId, ct);
        if (error is not null) return BadRequest(new { message = error });

        await auditLog.RecordAsync("DeliveryOrders", "DO_CREATED", "DeliveryOrder",
            entityId: item!.Id.ToString(),
            entityReference: item.DoNo,
            newValues: new { item.DoNo, item.CustomerNameSnapshot, item.QtyLiter, item.PaymentType, item.PlateNumberSnapshot },
            ct: ct);

        return Created($"/api/delivery-orders/{item.Id}", item);
    }

    [HttpPut("{id:long}")]
    [RequirePermission(PermissionCatalog.DeliveryOrdersManage)]
    public async Task<ActionResult<DeliveryOrderItemDto>> Update(
        long id,
        [FromBody] UpsertDeliveryOrderRequest req,
        CancellationToken ct)
    {
        var before = await doService.GetByIdAsync(id, ct);
        var (item, notFound, error) = await doService.UpdateAsync(id, req, ct);
        if (notFound) return NotFound(new { message = "Delivery Order tidak ditemukan." });
        if (error is not null) return BadRequest(new { message = error });

        await auditLog.RecordAsync("DeliveryOrders", "DO_UPDATED", "DeliveryOrder",
            entityId: item!.Id.ToString(),
            entityReference: item.DoNo,
            oldValues: before is null ? null : new { before.QtyLiter, before.PaymentType, before.PlateNumberSnapshot, before.Status },
            newValues: new { item.QtyLiter, item.PaymentType, item.PlateNumberSnapshot, item.Status },
            ct: ct);

        return Ok(item);
    }

    [HttpPatch("{id:long}/status")]
    [RequirePermission(PermissionCatalog.DeliveryOrdersManage)]
    public async Task<ActionResult<DeliveryOrderItemDto>> UpdateStatus(
        long id,
        [FromBody] UpdateDeliveryOrderStatusRequest req,
        CancellationToken ct)
    {
        var isCancel = string.Equals(req.Status?.Trim(), "cancelled", StringComparison.OrdinalIgnoreCase);
        if (isCancel &&
            !User.IsInRole("superadmin") &&
            !User.HasClaim("perm", PermissionCatalog.DeliveryOrdersCancel))
        {
            return Forbid();
        }

        var before = await doService.GetByIdAsync(id, ct);
        var (item, notFound, error) = await doService.UpdateStatusAsync(id, req, ct);
        if (notFound) return NotFound(new { message = "Delivery Order tidak ditemukan." });
        if (error is not null) return BadRequest(new { message = error });

        await auditLog.RecordAsync("DeliveryOrders", isCancel ? "DO_CANCELLED" : "DO_STATUS_UPDATED", "DeliveryOrder",
            entityId: item!.Id.ToString(),
            entityReference: item.DoNo,
            oldValues: before is null ? null : new { before.Status, before.ReceivedDate, before.ReceiverName },
            newValues: new { item.Status, item.ReceivedDate, item.ReceiverName },
            ct: ct);

        return Ok(item);
    }

    [HttpDelete("{id:long}")]
    [RequirePermission(PermissionCatalog.DeliveryOrdersCancel)]
    public async Task<IActionResult> Archive(long id, CancellationToken ct)
    {
        var before = await doService.GetByIdAsync(id, ct);
        var (notFound, error) = await doService.ArchiveAsync(id, ct);
        if (notFound) return NotFound(new { message = "Delivery Order tidak ditemukan." });
        if (error is not null) return BadRequest(new { message = error });

        await auditLog.RecordAsync("DeliveryOrders", "DO_ARCHIVED", "DeliveryOrder",
            entityId: id.ToString(),
            entityReference: before?.DoNo,
            oldValues: before is null ? null : new { before.DoNo, before.Status, before.QtyLiter },
            ct: ct);

        return NoContent();
    }
}

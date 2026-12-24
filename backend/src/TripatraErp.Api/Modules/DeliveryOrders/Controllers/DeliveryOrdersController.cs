using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using TripatraErp.Api.Modules.DeliveryOrders.Dtos;
using TripatraErp.Api.Modules.DeliveryOrders.Services;

namespace TripatraErp.Api.Modules.DeliveryOrders.Controllers;

[ApiController]
[Route("api/delivery-orders")]
[Authorize(Roles = "superadmin,admin,operasional,finance,viewer")]
public sealed class DeliveryOrdersController(DeliveryOrderService doService) : ControllerBase
{
    [HttpGet]
    public async Task<ActionResult<DeliveryOrderListResponseDto>> GetList(
        [FromQuery] string? q,
        [FromQuery] string? paymentType,
        [FromQuery] string? status,
        [FromQuery] string? month,
        [FromQuery] int page = 1,
        [FromQuery] int pageSize = 10,
        CancellationToken ct = default)
    {
        var result = await doService.GetListAsync(q, paymentType, status, month, page, pageSize, ct);
        return Ok(result);
    }

    [HttpGet("form-options")]
    [Authorize(Roles = "superadmin,admin,operasional,finance")]
    public async Task<ActionResult<DeliveryOrderFormOptionsDto>> GetFormOptions(
        [FromQuery] DateOnly? sentDate,
        CancellationToken ct = default)
    {
        var options = await doService.GetFormOptionsAsync(sentDate, ct);
        return Ok(options);
    }

    [HttpGet("{id:long}")]
    public async Task<ActionResult<DeliveryOrderItemDto>> GetById(long id, CancellationToken ct)
    {
        var detail = await doService.GetByIdAsync(id, ct);
        return detail is null
            ? NotFound(new { message = "Delivery Order tidak ditemukan." })
            : Ok(detail);
    }

    [HttpGet("{id:long}/print")]
    public async Task<ActionResult<DeliveryOrderPrintDto>> GetPrintData(long id, CancellationToken ct)
    {
        var data = await doService.GetPrintDataAsync(id, ct);
        return data is null
            ? NotFound(new { message = "Delivery Order tidak ditemukan." })
            : Ok(data);
    }

    [HttpPost]
    [Authorize(Roles = "superadmin,admin,operasional")]
    public async Task<ActionResult<DeliveryOrderItemDto>> Create(
        [FromBody] UpsertDeliveryOrderRequest req,
        CancellationToken ct)
    {
        var userIdStr = User.FindFirstValue(ClaimTypes.NameIdentifier);
        long? userId = long.TryParse(userIdStr, out var parsed) ? parsed : null;

        var (item, error) = await doService.CreateAsync(req, userId, ct);
        if (error is not null)
            return BadRequest(new { message = error });

        return Created($"/api/delivery-orders/{item!.Id}", item);
    }

    [HttpPut("{id:long}")]
    [Authorize(Roles = "superadmin,admin,operasional")]
    public async Task<ActionResult<DeliveryOrderItemDto>> Update(
        long id,
        [FromBody] UpsertDeliveryOrderRequest req,
        CancellationToken ct)
    {
        var (item, notFound, error) = await doService.UpdateAsync(id, req, ct);
        if (notFound) return NotFound(new { message = "Delivery Order tidak ditemukan." });
        if (error is not null) return BadRequest(new { message = error });

        return Ok(item);
    }

    [HttpPatch("{id:long}/status")]
    [Authorize(Roles = "superadmin,admin,operasional,finance")]
    public async Task<ActionResult<DeliveryOrderItemDto>> UpdateStatus(
        long id,
        [FromBody] UpdateDeliveryOrderStatusRequest req,
        CancellationToken ct)
    {
        var (item, notFound, error) = await doService.UpdateStatusAsync(id, req, ct);
        if (notFound) return NotFound(new { message = "Delivery Order tidak ditemukan." });
        if (error is not null) return BadRequest(new { message = error });

        return Ok(item);
    }

    [HttpDelete("{id:long}")]
    [Authorize(Roles = "superadmin,admin")]
    public async Task<IActionResult> Archive(long id, CancellationToken ct)
    {
        var (notFound, error) = await doService.ArchiveAsync(id, ct);
        if (notFound) return NotFound(new { message = "Delivery Order tidak ditemukan." });
        if (error is not null) return BadRequest(new { message = error });

        return NoContent();
    }
}

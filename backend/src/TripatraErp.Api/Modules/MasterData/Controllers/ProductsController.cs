using System.Security.Claims;
using Microsoft.AspNetCore.Mvc;
using TripatraErp.Api.Modules.MasterData.Dtos;
using TripatraErp.Api.Modules.MasterData.Services;
using TripatraErp.Api.Shared.Security;
using TripatraErp.Api.Shared.Services;

namespace TripatraErp.Api.Modules.MasterData.Controllers;

[ApiController]
[Route("api/master/products")]
public sealed class ProductsController(
    ProductService productService,
    AuditLogService auditLog) : ControllerBase
{
    [HttpGet]
    [RequirePermission(PermissionCatalog.MasterProductsView)]
    public async Task<ActionResult<ProductOverviewResponseDto>> GetOverview(
        [FromQuery] long? productId,
        CancellationToken ct = default)
        => Ok(await productService.GetOverviewAsync(productId, ct));

    [HttpPost]
    [RequirePermission(PermissionCatalog.MasterProductsManage)]
    public async Task<ActionResult<ProductItemDto>> CreateProduct(
        [FromBody] UpsertProductRequest req,
        CancellationToken ct)
    {
        var (item, conflict) = await productService.CreateProductAsync(req, ct);
        if (conflict is not null) return Conflict(new { message = conflict });

        await auditLog.RecordAsync("MasterData", "PRODUCT_CREATED", "Product",
            entityId: item!.Id.ToString(), newValues: item, ct: ct);

        return Created($"/api/master/products/{item.Id}", item);
    }

    [HttpPut("{id:long}")]
    [RequirePermission(PermissionCatalog.MasterProductsManage)]
    public async Task<ActionResult<ProductItemDto>> UpdateProduct(
        long id,
        [FromBody] UpsertProductRequest req,
        CancellationToken ct)
    {
        var (item, notFound, conflict) = await productService.UpdateProductAsync(id, req, ct);
        if (notFound) return NotFound(new { message = "Produk tidak ditemukan." });
        if (conflict is not null) return Conflict(new { message = conflict });

        await auditLog.RecordAsync("MasterData", "PRODUCT_UPDATED", "Product",
            entityId: id.ToString(), newValues: item, ct: ct);

        return Ok(item);
    }

    [HttpDelete("{id:long}")]
    [RequirePermission(PermissionCatalog.MasterProductsManage)]
    public async Task<IActionResult> ArchiveProduct(long id, CancellationToken ct)
    {
        var archived = await productService.ArchiveProductAsync(id, ct);
        if (!archived) return NotFound(new { message = "Produk tidak ditemukan." });

        await auditLog.RecordAsync("MasterData", "PRODUCT_ARCHIVED", "Product",
            entityId: id.ToString(), ct: ct);

        return NoContent();
    }

    [HttpPost("price-histories")]
    [RequirePermission(PermissionCatalog.MasterProductsManage)]
    public async Task<ActionResult<FuelPriceHistoryItemDto>> AddFuelPrice(
        [FromBody] CreateFuelPriceRequest req,
        CancellationToken ct)
    {
        var userIdStr = User.FindFirstValue(ClaimTypes.NameIdentifier);
        long? userId = long.TryParse(userIdStr, out var parsed) ? parsed : null;

        var (item, productNotFound, conflict) = await productService.AddFuelPriceAsync(req, userId, ct);
        if (productNotFound) return NotFound(new { message = "Produk tidak ditemukan." });
        if (conflict is not null) return Conflict(new { message = conflict });

        await auditLog.RecordAsync("MasterData", "FUEL_PRICE_UPDATED", "FuelPriceHistory",
            entityId: item!.Id.ToString(), newValues: item, ct: ct);

        return Created($"/api/master/products/price-histories/{item.Id}", item);
    }

    [HttpDelete("price-histories/{id:long}")]
    [RequirePermission(PermissionCatalog.MasterProductsManage)]
    public async Task<IActionResult> DeleteFuelPrice(long id, CancellationToken ct)
    {
        var deleted = await productService.DeleteFuelPriceAsync(id, ct);
        if (!deleted) return NotFound(new { message = "Riwayat harga tidak ditemukan." });

        await auditLog.RecordAsync("MasterData", "FUEL_PRICE_DELETED", "FuelPriceHistory",
            entityId: id.ToString(), ct: ct);

        return NoContent();
    }
}

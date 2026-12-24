using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using TripatraErp.Api.Modules.MasterData.Dtos;
using TripatraErp.Api.Modules.MasterData.Services;

namespace TripatraErp.Api.Modules.MasterData.Controllers;

[ApiController]
[Route("api/master/products")]
[Authorize]
public sealed class ProductsController(ProductService productService) : ControllerBase
{
    [HttpGet]
    public async Task<ActionResult<ProductOverviewResponseDto>> GetOverview(
        [FromQuery] long? productId,
        CancellationToken ct = default)
    {
        var result = await productService.GetOverviewAsync(productId, ct);
        return Ok(result);
    }

    [HttpPost]
    [Authorize(Roles = "superadmin,admin,finance")]
    public async Task<ActionResult<ProductItemDto>> CreateProduct(
        [FromBody] UpsertProductRequest req,
        CancellationToken ct)
    {
        var (item, conflict) = await productService.CreateProductAsync(req, ct);
        if (conflict is not null)
            return Conflict(new { message = conflict });

        return Created($"/api/master/products/{item!.Id}", item);
    }

    [HttpPut("{id:long}")]
    [Authorize(Roles = "superadmin,admin,finance")]
    public async Task<ActionResult<ProductItemDto>> UpdateProduct(
        long id,
        [FromBody] UpsertProductRequest req,
        CancellationToken ct)
    {
        var (item, notFound, conflict) = await productService.UpdateProductAsync(id, req, ct);
        if (notFound)
            return NotFound(new { message = "Produk tidak ditemukan." });
        if (conflict is not null)
            return Conflict(new { message = conflict });

        return Ok(item);
    }

    [HttpDelete("{id:long}")]
    [Authorize(Roles = "superadmin,admin")]
    public async Task<IActionResult> ArchiveProduct(long id, CancellationToken ct)
    {
        var archived = await productService.ArchiveProductAsync(id, ct);
        return archived ? NoContent() : NotFound(new { message = "Produk tidak ditemukan." });
    }

    [HttpPost("price-histories")]
    [Authorize(Roles = "superadmin,admin,finance")]
    public async Task<ActionResult<FuelPriceHistoryItemDto>> AddFuelPrice(
        [FromBody] CreateFuelPriceRequest req,
        CancellationToken ct)
    {
        var userIdStr = User.FindFirstValue(ClaimTypes.NameIdentifier);
        long? userId = long.TryParse(userIdStr, out var parsed) ? parsed : null;

        var (item, productNotFound, conflict) = await productService.AddFuelPriceAsync(req, userId, ct);
        if (productNotFound)
            return NotFound(new { message = "Produk tidak ditemukan." });
        if (conflict is not null)
            return Conflict(new { message = conflict });

        return Created($"/api/master/products/price-histories/{item!.Id}", item);
    }

    [HttpDelete("price-histories/{id:long}")]
    [Authorize(Roles = "superadmin,admin,finance")]
    public async Task<IActionResult> DeleteFuelPrice(long id, CancellationToken ct)
    {
        var deleted = await productService.DeleteFuelPriceAsync(id, ct);
        return deleted ? NoContent() : NotFound(new { message = "Riwayat harga tidak ditemukan." });
    }
}

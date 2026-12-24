using Microsoft.EntityFrameworkCore;
using TripatraErp.Api.Modules.MasterData.Dtos;
using TripatraErp.Api.Modules.MasterData.Entities;
using TripatraErp.Api.Shared.Data;

namespace TripatraErp.Api.Modules.MasterData.Services;

public sealed class ProductService(AppDbContext db)
{
    public async Task<ProductOverviewResponseDto> GetOverviewAsync(
        long? productId,
        CancellationToken ct = default)
    {
        var products = await db.Products.AsNoTracking()
            .OrderBy(p => p.Name)
            .ToListAsync(ct);

        var historyCounts = await db.FuelPriceHistories.AsNoTracking()
            .GroupBy(h => h.ProductId)
            .Select(g => new { g.Key, Count = g.Count() })
            .ToDictionaryAsync(x => x.Key, x => x.Count, ct);

        var productDtos = products.Select(p => new ProductItemDto(
            p.Id,
            p.Code,
            p.Name,
            p.Unit,
            p.DefaultPrice,
            p.IsTaxable,
            p.IsActive,
            historyCounts.GetValueOrDefault(p.Id, 0),
            p.UpdatedAt
        )).ToList();

        var historyQuery = db.FuelPriceHistories.AsNoTracking()
            .Include(h => h.Product)
            .AsQueryable();

        if (productId.HasValue)
        {
            historyQuery = historyQuery.Where(h => h.ProductId == productId.Value);
        }

        var rawHistories = await historyQuery
            .OrderByDescending(h => h.EffectiveDate)
            .ThenByDescending(h => h.Id)
            .Take(60)
            .ToListAsync(ct);

        var historyDtos = rawHistories.Select(h => new FuelPriceHistoryItemDto(
            h.Id,
            h.ProductId,
            h.Product.Code,
            h.Product.Name,
            h.EffectiveDate,
            h.PriceInclTax,
            h.PpnRate,
            CalcDpp(h.PriceInclTax, h.PpnRate),
            h.Notes,
            h.CreatedAt
        )).ToList();

        var latestSolarHistory = await db.FuelPriceHistories.AsNoTracking()
            .Where(h => h.Product.Code == "SOLAR-IND")
            .OrderByDescending(h => h.EffectiveDate)
            .ThenByDescending(h => h.Id)
            .FirstOrDefaultAsync(ct);

        var solarProduct = products.FirstOrDefault(p => p.Code == "SOLAR-IND")
            ?? products.FirstOrDefault();

        var totalRevisions = historyCounts.Values.Sum();

        var summary = new ProductSummaryDto(
            TotalProducts: products.Count,
            ActiveProducts: products.Count(p => p.IsActive),
            LatestSolarPrice: latestSolarHistory?.PriceInclTax ?? solarProduct?.DefaultPrice ?? 0m,
            LatestEffectiveDate: latestSolarHistory?.EffectiveDate,
            TotalPriceRevisions: totalRevisions
        );

        return new ProductOverviewResponseDto(summary, productDtos, historyDtos);
    }

    public async Task<(ProductItemDto? Item, string? ConflictMessage)> CreateProductAsync(
        UpsertProductRequest req,
        CancellationToken ct = default)
    {
        var normalizedCode = req.Code.Trim().ToUpperInvariant();
        var exists = await db.Products.IgnoreQueryFilters()
            .AnyAsync(p => p.Code == normalizedCode, ct);

        if (exists)
            return (null, $"Kode produk '{normalizedCode}' sudah terdaftar.");

        var entity = new Product
        {
            Code = normalizedCode,
            Name = req.Name.Trim().ToUpperInvariant(),
            Unit = req.Unit.Trim().ToUpperInvariant(),
            DefaultPrice = Math.Round(req.DefaultPrice, 2, MidpointRounding.AwayFromZero),
            IsTaxable = req.IsTaxable,
            IsActive = req.IsActive
        };

        db.Products.Add(entity);
        await db.SaveChangesAsync(ct);

        return (MapProduct(entity, 0), null);
    }

    public async Task<(ProductItemDto? Item, bool NotFound, string? ConflictMessage)> UpdateProductAsync(
        long id,
        UpsertProductRequest req,
        CancellationToken ct = default)
    {
        var entity = await db.Products.FirstOrDefaultAsync(p => p.Id == id, ct);
        if (entity is null)
            return (null, true, null);

        var normalizedCode = req.Code.Trim().ToUpperInvariant();
        var codeTaken = await db.Products.IgnoreQueryFilters()
            .AnyAsync(p => p.Code == normalizedCode && p.Id != id, ct);

        if (codeTaken)
            return (null, false, $"Kode produk '{normalizedCode}' sudah dipakai produk lain.");

        entity.Code = normalizedCode;
        entity.Name = req.Name.Trim().ToUpperInvariant();
        entity.Unit = req.Unit.Trim().ToUpperInvariant();
        entity.DefaultPrice = Math.Round(req.DefaultPrice, 2, MidpointRounding.AwayFromZero);
        entity.IsTaxable = req.IsTaxable;
        entity.IsActive = req.IsActive;

        await db.SaveChangesAsync(ct);

        var count = await db.FuelPriceHistories.CountAsync(h => h.ProductId == id, ct);
        return (MapProduct(entity, count), false, null);
    }

    public async Task<bool> ArchiveProductAsync(long id, CancellationToken ct = default)
    {
        var entity = await db.Products.FirstOrDefaultAsync(p => p.Id == id, ct);
        if (entity is null)
            return false;

        entity.DeletedAt = DateTime.UtcNow;
        entity.IsActive = false;
        await db.SaveChangesAsync(ct);
        return true;
    }

    public async Task<(FuelPriceHistoryItemDto? Item, bool ProductNotFound, string? ConflictMessage)> AddFuelPriceAsync(
        CreateFuelPriceRequest req,
        long? userId,
        CancellationToken ct = default)
    {
        var product = await db.Products.FirstOrDefaultAsync(p => p.Id == req.ProductId, ct);
        if (product is null)
            return (null, true, null);

        var duplicateDate = await db.FuelPriceHistories
            .AnyAsync(h => h.ProductId == req.ProductId && h.EffectiveDate == req.EffectiveDate, ct);

        if (duplicateDate)
        {
            return (null, false,
                $"Harga untuk {product.Name} pada tanggal efektif {req.EffectiveDate:dd/MM/yyyy} sudah tercatat.");
        }

        var latestExistingDate = await db.FuelPriceHistories
            .Where(h => h.ProductId == req.ProductId)
            .MaxAsync(h => (DateOnly?)h.EffectiveDate, ct);

        var roundedPrice = Math.Round(req.PriceInclTax, 2, MidpointRounding.AwayFromZero);
        var roundedPpn = Math.Round(req.PpnRate, 2, MidpointRounding.AwayFromZero);

        var history = new FuelPriceHistory
        {
            ProductId = req.ProductId,
            EffectiveDate = req.EffectiveDate,
            PriceInclTax = roundedPrice,
            PpnRate = roundedPpn,
            Notes = string.IsNullOrWhiteSpace(req.Notes) ? null : req.Notes.Trim(),
            CreatedBy = userId,
            CreatedAt = DateTime.UtcNow
        };

        db.FuelPriceHistories.Add(history);

        // Sinkronisasi otomatis harga acuan produk jika tanggal efektif ini yang paling baru
        if (!latestExistingDate.HasValue || req.EffectiveDate >= latestExistingDate.Value)
        {
            product.DefaultPrice = roundedPrice;
        }

        await db.SaveChangesAsync(ct);

        var dto = new FuelPriceHistoryItemDto(
            history.Id,
            product.Id,
            product.Code,
            product.Name,
            history.EffectiveDate,
            history.PriceInclTax,
            history.PpnRate,
            CalcDpp(history.PriceInclTax, history.PpnRate),
            history.Notes,
            history.CreatedAt
        );

        return (dto, false, null);
    }

    public async Task<bool> DeleteFuelPriceAsync(long historyId, CancellationToken ct = default)
    {
        var history = await db.FuelPriceHistories.FirstOrDefaultAsync(h => h.Id == historyId, ct);
        if (history is null)
            return false;

        var productId = history.ProductId;
        db.FuelPriceHistories.Remove(history);
        await db.SaveChangesAsync(ct);

        // Kembalikan DefaultPrice produk ke riwayat terbaru yang tersisa (jika ada)
        var latestRemaining = await db.FuelPriceHistories
            .Where(h => h.ProductId == productId)
            .OrderByDescending(h => h.EffectiveDate)
            .ThenByDescending(h => h.Id)
            .FirstOrDefaultAsync(ct);

        if (latestRemaining is not null)
        {
            var product = await db.Products.FirstOrDefaultAsync(p => p.Id == productId, ct);
            if (product is not null)
            {
                product.DefaultPrice = latestRemaining.PriceInclTax;
                await db.SaveChangesAsync(ct);
            }
        }

        return true;
    }

    private static decimal CalcDpp(decimal priceInclTax, decimal ppnRate)
    {
        var divisor = 1m + (ppnRate / 100m);
        return divisor <= 0m
            ? priceInclTax
            : Math.Round(priceInclTax / divisor, 2, MidpointRounding.AwayFromZero);
    }

    private static ProductItemDto MapProduct(Product p, int historyCount) => new(
        p.Id, p.Code, p.Name, p.Unit, p.DefaultPrice,
        p.IsTaxable, p.IsActive, historyCount, p.UpdatedAt
    );
}

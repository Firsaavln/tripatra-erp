using System.Globalization;
using Microsoft.EntityFrameworkCore;
using TripatraErp.Api.Modules.DeliveryOrders.Dtos;
using TripatraErp.Api.Modules.DeliveryOrders.Entities;
using TripatraErp.Api.Modules.MasterData.Services;
using TripatraErp.Api.Shared.Common;
using TripatraErp.Api.Shared.Data;
using TripatraErp.Api.Shared.Services;

namespace TripatraErp.Api.Modules.DeliveryOrders.Services;

public sealed class DeliveryOrderService(
    AppDbContext db,
    DocumentNumberService documentNumberService,
    CompanySettingService companySettingService)
{
    private static readonly HashSet<string> ValidStatuses =
        ["draft", "dispatched", "delivered", "cancelled"];

    private bool IsPostgres =>
        db.Database.ProviderName?.Contains("Npgsql", StringComparison.OrdinalIgnoreCase) == true;

    public async Task<DeliveryOrderListResponseDto> GetListAsync(
        string? search,
        string? paymentType,
        string? status,
        string? month,
        int page,
        int pageSize,
        CancellationToken ct = default)
    {
        var safePage = Math.Max(1, page);
        var safePageSize = Math.Clamp(pageSize, 5, 50);

        // 1. Summary KPI Global
        var allStats = await db.DeliveryOrders.AsNoTracking()
            .GroupBy(d => new { d.Status, d.PaymentType })
            .Select(g => new
            {
                g.Key.Status,
                g.Key.PaymentType,
                Count = g.Count(),
                Liters = g.Sum(x => x.QtyLiter)
            })
            .ToListAsync(ct);

        var activeStats = allStats.Where(x => x.Status != "cancelled").ToList();
        var summary = new DeliveryOrderSummaryDto(
            Total: activeStats.Sum(x => x.Count),
            Dispatched: activeStats.Where(x => x.Status == "dispatched").Sum(x => x.Count),
            Delivered: activeStats.Where(x => x.Status == "delivered").Sum(x => x.Count),
            TotalLitersActive: activeStats.Sum(x => x.Liters),
            TunaiLiters: activeStats.Where(x => x.PaymentType == "TUNAI").Sum(x => x.Liters),
            TempoLiters: activeStats.Where(x => x.PaymentType == "TEMPO").Sum(x => x.Liters)
        );

        // 2. Query terfilter dengan ILike (native PostgreSQL)
        var query = db.DeliveryOrders.AsNoTracking().AsQueryable();

        if (!string.IsNullOrWhiteSpace(search))
        {
            var pattern = $"%{search.Trim()}%";
            query = query.Where(d =>
                EF.Functions.ILike(d.DoNo, pattern) ||
                EF.Functions.ILike(d.PoNo, pattern) ||
                EF.Functions.ILike(d.CustomerNameSnapshot, pattern) ||
                EF.Functions.ILike(d.PlateNumberSnapshot, pattern) ||
                EF.Functions.ILike(d.DriverNameSnapshot, pattern) ||
                (d.TopSeal != null && EF.Functions.ILike(d.TopSeal, pattern)) ||
                (d.BottomSeal != null && EF.Functions.ILike(d.BottomSeal, pattern)));
        }

        if (paymentType is "TUNAI" or "TEMPO")
        {
            query = query.Where(d => d.PaymentType == paymentType);
        }

        if (!string.IsNullOrWhiteSpace(status) && ValidStatuses.Contains(status.ToLowerInvariant()))
        {
            var s = status.ToLowerInvariant();
            query = query.Where(d => d.Status == s);
        }

        if (!string.IsNullOrWhiteSpace(month) &&
            DateOnly.TryParseExact(month + "-01", "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out var monthStart))
        {
            var monthEnd = monthStart.AddMonths(1).AddDays(-1);
            query = query.Where(d => d.SentDate >= monthStart && d.SentDate <= monthEnd);
        }

        var totalCount = await query.CountAsync(ct);
        var totalPages = Math.Max(1, (int)Math.Ceiling(totalCount / (double)safePageSize));
        if (safePage > totalPages) safePage = totalPages;

        var rows = await query
            .OrderByDescending(d => d.SentDate)
            .ThenByDescending(d => d.Id)
            .Skip((safePage - 1) * safePageSize)
            .Take(safePageSize)
            .ToListAsync(ct);

        var quotationIds = rows
            .Where(r => r.QuotationId.HasValue)
            .Select(r => r.QuotationId!.Value)
            .Distinct()
            .ToList();

        var quotationNoMap = quotationIds.Count == 0
            ? new Dictionary<long, string>()
            : await db.Quotations.AsNoTracking()
                .Where(q => quotationIds.Contains(q.Id))
                .ToDictionaryAsync(q => q.Id, q => q.QuotationNo, ct);

        var items = rows.Select(d => MapToDto(
            d,
            d.QuotationId.HasValue ? quotationNoMap.GetValueOrDefault(d.QuotationId.Value) : null
        )).ToList();

        return new DeliveryOrderListResponseDto(
            summary,
            new PagedResultDto<DeliveryOrderItemDto>(items, safePage, safePageSize, totalCount, totalPages)
        );
    }

    public async Task<DeliveryOrderFormOptionsDto> GetFormOptionsAsync(
        DateOnly? sentDate,
        CancellationToken ct = default)
    {
        var effectiveDate = sentDate ?? DateOnly.FromDateTime(DateTime.UtcNow.AddHours(7));
        var nextNo = await documentNumberService.PreviewNextAsync(
            DocumentNumberService.TypeDo, effectiveDate, ct);

        var approvedQuotations = await db.Quotations.AsNoTracking()
            .Include(q => q.Items)
            .Where(q => q.Status == "approved")
            .OrderByDescending(q => q.QuotationDate)
            .ThenByDescending(q => q.Id)
            .Take(50)
            .ToListAsync(ct);

        var quotationOptions = approvedQuotations.Select(q =>
        {
            var primaryItem = q.Items.OrderBy(i => i.Id).FirstOrDefault();
            return new DoQuotationOptionDto(
                q.Id,
                q.QuotationNo,
                q.CustomerId,
                q.CustomerNameSnapshot,
                primaryItem?.ProductId ?? 0,
                primaryItem?.PaymentTerm ?? "COD",
                q.QuotationDate
            );
        }).ToList();

        var customers = await db.Customers.AsNoTracking()
            .Where(c => c.IsActive)
            .OrderBy(c => c.Name)
            .Select(c => new DoCustomerOptionDto(
                c.Id, c.Code, c.Name, c.Address, c.Npwp, c.DefaultPaymentTerm))
            .ToListAsync(ct);

        var products = await db.Products.AsNoTracking()
            .Where(p => p.IsActive)
            .OrderBy(p => p.Name)
            .Select(p => new DoProductOptionDto(p.Id, p.Code, p.Name, p.Unit))
            .ToListAsync(ct);

        var vehicles = await db.Vehicles.AsNoTracking()
            .Where(v => v.IsActive)
            .OrderBy(v => v.PlateNumber)
            .Select(v => new DoVehicleOptionDto(v.Id, v.PlateNumber, v.VehicleType, v.CapacityLiter))
            .ToListAsync(ct);

        var drivers = await db.Drivers.AsNoTracking()
            .Where(d => d.IsActive)
            .OrderBy(d => d.Name)
            .Select(d => new DoDriverOptionDto(d.Id, d.Name, d.Phone))
            .ToListAsync(ct);

        return new DeliveryOrderFormOptionsDto(
            nextNo, quotationOptions, customers, products, vehicles, drivers
        );
    }

    public async Task<DeliveryOrderItemDto?> GetByIdAsync(long id, CancellationToken ct = default)
    {
        var entity = await db.DeliveryOrders.AsNoTracking()
            .FirstOrDefaultAsync(d => d.Id == id, ct);

        if (entity is null) return null;

        string? quotNo = null;
        if (entity.QuotationId.HasValue)
        {
            quotNo = await db.Quotations.AsNoTracking()
                .Where(q => q.Id == entity.QuotationId.Value)
                .Select(q => q.QuotationNo)
                .FirstOrDefaultAsync(ct);
        }

        return MapToDto(entity, quotNo);
    }

    public async Task<DeliveryOrderPrintDto?> GetPrintDataAsync(long id, CancellationToken ct = default)
    {
        var detail = await GetByIdAsync(id, ct);
        if (detail is null) return null;

        var company = await companySettingService.GetAsync(ct);
        return new DeliveryOrderPrintDto(detail, company);
    }

    public async Task<(DeliveryOrderItemDto? Item, string? ErrorMessage)> CreateAsync(
        UpsertDeliveryOrderRequest req,
        long? userId,
        CancellationToken ct = default)
    {
        if (req.QtyLiter <= 0m)
            return (null, "Volume pengiriman (Qty Liter) harus lebih besar dari 0.");

        var customer = await db.Customers.AsNoTracking()
            .FirstOrDefaultAsync(c => c.Id == req.CustomerId && c.IsActive, ct);
        if (customer is null)
            return (null, "Customer tidak ditemukan atau sudah tidak aktif.");

        var product = await db.Products.AsNoTracking()
            .FirstOrDefaultAsync(p => p.Id == req.ProductId && p.IsActive, ct);
        if (product is null)
            return (null, "Produk BBM tidak ditemukan atau sudah tidak aktif.");

        var vehicle = await db.Vehicles.AsNoTracking()
            .FirstOrDefaultAsync(v => v.Id == req.VehicleId && v.IsActive, ct);
        if (vehicle is null)
            return (null, "Armada truk tangki tidak ditemukan atau sudah tidak aktif.");

        var driver = await db.Drivers.AsNoTracking()
            .FirstOrDefaultAsync(d => d.Id == req.DriverId && d.IsActive, ct);
        if (driver is null)
            return (null, "Pengemudi tidak ditemukan atau sudah tidak aktif.");

        string? quotNo = null;
        if (req.QuotationId.HasValue)
        {
            var quotation = await db.Quotations.AsNoTracking()
                .FirstOrDefaultAsync(q => q.Id == req.QuotationId.Value, ct);
            if (quotation is null || quotation.CustomerId != req.CustomerId)
                return (null, "Referensi Penawaran Harga (SPH) tidak ditemukan atau bukan milik customer ini.");
            if (quotation.Status is "rejected" or "expired")
                return (null, $"Penawaran Harga '{quotation.QuotationNo}' berstatus '{quotation.Status.ToUpperInvariant()}' sehingga tidak dapat digunakan.");
            quotNo = quotation.QuotationNo;
        }

        var useTx = db.Database.IsRelational();
        await using var tx = useTx ? await db.Database.BeginTransactionAsync(ct) : null;

        var doNo = await documentNumberService.GenerateAsync(
            DocumentNumberService.TypeDo, req.SentDate, ct);

        var entity = new DeliveryOrder
        {
            DoNo = doNo,
            PoNo = string.IsNullOrWhiteSpace(req.PoNo) ? string.Empty : req.PoNo.Trim().ToUpperInvariant(),
            SentDate = req.SentDate,
            QuotationId = req.QuotationId,
            CustomerId = customer.Id,
            CustomerNameSnapshot = customer.Name,
            CustomerAddressSnapshot = string.IsNullOrWhiteSpace(req.CustomerAddress)
                ? customer.Address
                : req.CustomerAddress.Trim(),
            CustomerNpwpSnapshot = customer.Npwp,
            ProductId = product.Id,
            FuelTypeSnapshot = product.Name,
            VehicleId = vehicle.Id,
            VehicleTypeSnapshot = vehicle.VehicleType,
            PlateNumberSnapshot = vehicle.PlateNumber,
            DriverId = driver.Id,
            DriverNameSnapshot = driver.Name,
            QtyLiter = Math.Round(req.QtyLiter, 2, MidpointRounding.AwayFromZero),
            TankHeight = CleanOptional(req.TankHeight),
            TopSeal = CleanOptional(req.TopSeal)?.ToUpperInvariant(),
            BottomSeal = CleanOptional(req.BottomSeal)?.ToUpperInvariant(),
            PaymentType = NormalizePaymentType(req.PaymentType),
            Status = "dispatched",
            Notes = CleanOptional(req.Notes),
            CreatedBy = userId
        };

        db.DeliveryOrders.Add(entity);
        await db.SaveChangesAsync(ct);
        if (tx is not null) await tx.CommitAsync(ct);

        return (MapToDto(entity, quotNo), null);
    }

    public async Task<(DeliveryOrderItemDto? Item, bool NotFound, string? ErrorMessage)> UpdateAsync(
        long id,
        UpsertDeliveryOrderRequest req,
        CancellationToken ct = default)
    {
        if (req.QtyLiter <= 0m)
            return (null, false, "Volume pengiriman (Qty Liter) harus lebih besar dari 0.");

        var useTx = db.Database.IsRelational();
        await using var tx = useTx ? await db.Database.BeginTransactionAsync(ct) : null;

        await LockDeliveryOrderForUpdateAsync(id, ct);

        var entity = await db.DeliveryOrders.FirstOrDefaultAsync(d => d.Id == id, ct);
        if (entity is null)
            return (null, true, null);

        if (entity.Status is not ("draft" or "dispatched"))
            return (null, false, $"DO berstatus '{entity.Status.ToUpperInvariant()}' sudah terkunci untuk integritas audit.");

        var activeInvNo = await FindActiveInvoiceNoAsync(id, ct);
        if (activeInvNo is not null)
            return (null, false, $"DO ini sudah tertagih pada invoice aktif '{activeInvNo}' sehingga tidak dapat diubah.");

        var customer = await db.Customers.AsNoTracking()
            .FirstOrDefaultAsync(c => c.Id == req.CustomerId && c.IsActive, ct);
        if (customer is null)
            return (null, false, "Customer tidak ditemukan atau sudah tidak aktif.");

        var product = await db.Products.AsNoTracking()
            .FirstOrDefaultAsync(p => p.Id == req.ProductId && p.IsActive, ct);
        if (product is null)
            return (null, false, "Produk BBM tidak ditemukan atau sudah tidak aktif.");

        var vehicle = await db.Vehicles.AsNoTracking()
            .FirstOrDefaultAsync(v => v.Id == req.VehicleId && v.IsActive, ct);
        if (vehicle is null)
            return (null, false, "Armada truk tangki tidak ditemukan atau sudah tidak aktif.");

        var driver = await db.Drivers.AsNoTracking()
            .FirstOrDefaultAsync(d => d.Id == req.DriverId && d.IsActive, ct);
        if (driver is null)
            return (null, false, "Pengemudi tidak ditemukan atau sudah tidak aktif.");

        string? quotNo = null;
        if (req.QuotationId.HasValue)
        {
            var quotation = await db.Quotations.AsNoTracking()
                .FirstOrDefaultAsync(q => q.Id == req.QuotationId.Value, ct);
            if (quotation is null || quotation.CustomerId != req.CustomerId)
                return (null, false, "Referensi Penawaran Harga (SPH) tidak ditemukan atau bukan milik customer ini.");
            if (quotation.Status is "rejected" or "expired")
                return (null, false, $"Penawaran Harga '{quotation.QuotationNo}' berstatus '{quotation.Status.ToUpperInvariant()}' sehingga tidak dapat digunakan.");
            quotNo = quotation.QuotationNo;
        }

        entity.SentDate = req.SentDate;
        entity.PoNo = string.IsNullOrWhiteSpace(req.PoNo) ? string.Empty : req.PoNo.Trim().ToUpperInvariant();
        entity.QuotationId = req.QuotationId;
        entity.CustomerId = customer.Id;
        entity.CustomerNameSnapshot = customer.Name;
        entity.CustomerAddressSnapshot = string.IsNullOrWhiteSpace(req.CustomerAddress)
            ? customer.Address
            : req.CustomerAddress.Trim();
        entity.CustomerNpwpSnapshot = customer.Npwp;
        entity.ProductId = product.Id;
        entity.FuelTypeSnapshot = product.Name;
        entity.VehicleId = vehicle.Id;
        entity.VehicleTypeSnapshot = vehicle.VehicleType;
        entity.PlateNumberSnapshot = vehicle.PlateNumber;
        entity.DriverId = driver.Id;
        entity.DriverNameSnapshot = driver.Name;
        entity.QtyLiter = Math.Round(req.QtyLiter, 2, MidpointRounding.AwayFromZero);
        entity.TankHeight = CleanOptional(req.TankHeight);
        entity.TopSeal = CleanOptional(req.TopSeal)?.ToUpperInvariant();
        entity.BottomSeal = CleanOptional(req.BottomSeal)?.ToUpperInvariant();
        entity.PaymentType = NormalizePaymentType(req.PaymentType);
        entity.Notes = CleanOptional(req.Notes);

        await db.SaveChangesAsync(ct);
        if (tx is not null) await tx.CommitAsync(ct);

        return (MapToDto(entity, quotNo), false, null);
    }

    public async Task<(DeliveryOrderItemDto? Item, bool NotFound, string? ErrorMessage)> UpdateStatusAsync(
        long id,
        UpdateDeliveryOrderStatusRequest req,
        CancellationToken ct = default)
    {
        var nextStatus = req.Status.Trim().ToLowerInvariant();
        if (!ValidStatuses.Contains(nextStatus))
            return (null, false, $"Status '{req.Status}' tidak valid.");

        var useTx = db.Database.IsRelational();
        await using var tx = useTx ? await db.Database.BeginTransactionAsync(ct) : null;

        await LockDeliveryOrderForUpdateAsync(id, ct);

        var entity = await db.DeliveryOrders.FirstOrDefaultAsync(d => d.Id == id, ct);
        if (entity is null)
            return (null, true, null);

        var activeInvNo = await FindActiveInvoiceNoAsync(id, ct);
        if (activeInvNo is not null)
        {
            // Jika sudah masuk invoice aktif, hanya izinkan konfirmasi terima barang (dispatched -> delivered)
            var isConfirmDelivery = entity.Status == "dispatched" && nextStatus == "delivered";
            if (!isConfirmDelivery)
            {
                return (null, false,
                    $"DO ini sudah tertagih pada invoice aktif '{activeInvNo}'. Lakukan VOID invoice terlebih dahulu sebelum mengubah/membatalkan status DO.");
            }
        }

        if (nextStatus == "delivered" && req.ReceivedDate.HasValue && req.ReceivedDate.Value < entity.SentDate)
            return (null, false, "Tanggal terima tidak boleh lebih awal dari tanggal kirim DO.");

        entity.Status = nextStatus;

        if (nextStatus == "delivered")
        {
            var defaultToday = DateOnly.FromDateTime(DateTime.UtcNow.AddHours(7));
            entity.ReceivedDate = req.ReceivedDate
                ?? entity.ReceivedDate
                ?? (defaultToday < entity.SentDate ? entity.SentDate : defaultToday);

            if (!string.IsNullOrWhiteSpace(req.ReceiverName))
                entity.ReceiverName = req.ReceiverName.Trim().ToUpperInvariant();
        }
        else if (nextStatus is "draft" or "dispatched")
        {
            entity.ReceivedDate = null;
            entity.ReceiverName = null;
        }

        await db.SaveChangesAsync(ct);
        if (tx is not null) await tx.CommitAsync(ct);

        return (await GetByIdAsync(id, ct), false, null);
    }

    public async Task<(bool NotFound, string? ErrorMessage)> ArchiveAsync(
        long id,
        CancellationToken ct = default)
    {
        var useTx = db.Database.IsRelational();
        await using var tx = useTx ? await db.Database.BeginTransactionAsync(ct) : null;

        await LockDeliveryOrderForUpdateAsync(id, ct);

        var entity = await db.DeliveryOrders.FirstOrDefaultAsync(d => d.Id == id, ct);
        if (entity is null)
            return (true, null);

        if (entity.Status == "delivered")
            return (false, "DO yang sudah diterima customer (Delivered) tidak dapat diarsipkan demi integritas audit.");

        var activeInvNo = await FindActiveInvoiceNoAsync(id, ct);
        if (activeInvNo is not null)
            return (false, $"DO ini sudah tertagih pada invoice aktif '{activeInvNo}' dan tidak boleh diarsipkan.");

        entity.DeletedAt = DateTime.UtcNow;
        await db.SaveChangesAsync(ct);
        if (tx is not null) await tx.CommitAsync(ct);

        return (false, null);
    }

    private async Task LockDeliveryOrderForUpdateAsync(long deliveryOrderId, CancellationToken ct)
    {
        if (!IsPostgres) return;
        await db.Database.ExecuteSqlInterpolatedAsync(
            $"SELECT 1 FROM logistics.delivery_orders WHERE id = {deliveryOrderId} FOR UPDATE", ct);
    }

    private Task<string?> FindActiveInvoiceNoAsync(long deliveryOrderId, CancellationToken ct)
        => db.InvoiceItems.AsNoTracking()
            .Where(ii => ii.DeliveryOrderId == deliveryOrderId && ii.Invoice.PaymentStatus != "void")
            .Select(ii => ii.Invoice.InvoiceNo)
            .FirstOrDefaultAsync(ct);

    private static string NormalizePaymentType(string raw)
        => raw.Trim().ToUpperInvariant() == "TEMPO" ? "TEMPO" : "TUNAI";

    private static string? CleanOptional(string? value)
        => string.IsNullOrWhiteSpace(value) ? null : value.Trim();

    private static DeliveryOrderItemDto MapToDto(DeliveryOrder d, string? quotNo) => new(
        d.Id,
        d.DoNo,
        d.PoNo,
        d.SentDate,
        d.ReceivedDate,
        d.ReceiverName,
        d.QuotationId,
        quotNo,
        d.CustomerId,
        d.CustomerNameSnapshot,
        d.CustomerAddressSnapshot,
        d.CustomerNpwpSnapshot,
        d.ProductId,
        d.FuelTypeSnapshot,
        d.VehicleId,
        d.VehicleTypeSnapshot,
        d.PlateNumberSnapshot,
        d.DriverId,
        d.DriverNameSnapshot,
        d.QtyLiter,
        d.TankHeight,
        d.TopSeal,
        d.BottomSeal,
        d.PaymentType,
        d.Status,
        d.Notes,
        d.UpdatedAt
    );
}

using System.Globalization;
using Microsoft.EntityFrameworkCore;
using TripatraErp.Api.Modules.Billing.Dtos;
using TripatraErp.Api.Modules.Billing.Entities;
using TripatraErp.Api.Modules.MasterData.Dtos;
using TripatraErp.Api.Modules.MasterData.Services;
using TripatraErp.Api.Shared.Common;
using TripatraErp.Api.Shared.Data;
using TripatraErp.Api.Shared.Services;

namespace TripatraErp.Api.Modules.Billing.Services;

public sealed class InvoiceService(
    AppDbContext db,
    DocumentNumberService documentNumberService,
    InvoiceCalculationService calculationService,
    CompanySettingService companySettingService)
{
    private static readonly HashSet<string> ValidStatuses =
        ["unpaid", "partial", "paid", "void", "overdue"];

    private bool IsPostgres =>
        db.Database.ProviderName?.Contains("Npgsql", StringComparison.OrdinalIgnoreCase) == true;

    public async Task<InvoiceListResponseDto> GetListAsync(
        string? search,
        string? status,
        string? month,
        int page,
        int pageSize,
        CancellationToken ct = default)
    {
        var safePage = Math.Max(1, page);
        var safePageSize = Math.Clamp(pageSize, 5, 50);
        var today = DateOnly.FromDateTime(DateTime.UtcNow.AddHours(7));

        // 1. Summary KPI Global (non-void)
        var nonVoidInvoices = await db.Invoices.AsNoTracking()
            .Where(i => i.PaymentStatus != "void")
            .Select(i => new
            {
                i.PaymentStatus,
                i.DueDate,
                i.TotalAmount,
                i.PaidAmount
            })
            .ToListAsync(ct);

        var totalBilled = nonVoidInvoices.Sum(x => x.TotalAmount);
        var totalPaid = nonVoidInvoices.Sum(x => x.PaidAmount);
        var unpaidOrPartial = nonVoidInvoices.Where(x => x.PaymentStatus is "unpaid" or "partial").ToList();
        var overdueCount = unpaidOrPartial.Count(x => x.DueDate < today);

        var summary = new InvoiceSummaryDto(
            TotalInvoices: nonVoidInvoices.Count,
            UnpaidOrPartialCount: unpaidOrPartial.Count,
            OverdueCount: overdueCount,
            TotalBilledAmount: totalBilled,
            TotalPaidAmount: totalPaid,
            TotalOutstandingAmount: Math.Max(0m, totalBilled - totalPaid)
        );

        // 2. Query terfilter
        var query = db.Invoices.AsNoTracking()
            .Include(i => i.Items)
            .AsQueryable();

        if (!string.IsNullOrWhiteSpace(search))
        {
            var pattern = $"%{search.Trim()}%";
            query = query.Where(i =>
                EF.Functions.ILike(i.InvoiceNo, pattern) ||
                EF.Functions.ILike(i.CustomerNameSnapshot, pattern) ||
                (i.PoNo != null && EF.Functions.ILike(i.PoNo, pattern)));
        }

        if (!string.IsNullOrWhiteSpace(status))
        {
            var s = status.Trim().ToLowerInvariant();
            if (s == "overdue")
            {
                query = query.Where(i =>
                    (i.PaymentStatus == "unpaid" || i.PaymentStatus == "partial") &&
                    i.DueDate < today);
            }
            else if (ValidStatuses.Contains(s))
            {
                query = query.Where(i => i.PaymentStatus == s);
            }
        }

        if (!string.IsNullOrWhiteSpace(month) &&
            DateOnly.TryParseExact(month + "-01", "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out var monthStart))
        {
            var monthEnd = monthStart.AddMonths(1).AddDays(-1);
            query = query.Where(i => i.InvoiceDate >= monthStart && i.InvoiceDate <= monthEnd);
        }

        var totalCount = await query.CountAsync(ct);
        var totalPages = Math.Max(1, (int)Math.Ceiling(totalCount / (double)safePageSize));
        if (safePage > totalPages) safePage = totalPages;

        var rows = await query
            .OrderByDescending(i => i.InvoiceDate)
            .ThenByDescending(i => i.Id)
            .Skip((safePage - 1) * safePageSize)
            .Take(safePageSize)
            .ToListAsync(ct);

        var items = rows.Select(i =>
        {
            var remaining = Math.Max(0m, i.TotalAmount - i.PaidAmount);
            var isOverdue = i.PaymentStatus is ("unpaid" or "partial") && i.DueDate < today;
            var daysOverdue = isOverdue ? today.DayNumber - i.DueDate.DayNumber : 0;

            return new InvoiceListItemDto(
                i.Id,
                i.InvoiceNo,
                i.PoNo,
                i.QuotationId,
                i.CustomerId,
                i.CustomerNameSnapshot,
                i.InvoiceDate,
                i.DueDate,
                i.TaxMode,
                i.PpnRate,
                i.DppAmount,
                i.PpnAmount,
                i.TotalAmount,
                i.PaidAmount,
                remaining,
                i.PaymentStatus,
                isOverdue,
                daysOverdue,
                i.Items.Count,
                i.Items.Sum(x => x.QtyLiter),
                i.UpdatedAt
            );
        }).ToList();

        return new InvoiceListResponseDto(
            summary,
            new PagedResultDto<InvoiceListItemDto>(items, safePage, safePageSize, totalCount, totalPages)
        );
    }

    public async Task<InvoiceFormOptionsDto> GetFormOptionsAsync(
        DateOnly? invoiceDate,
        long? excludeInvoiceId,
        CancellationToken ct = default)
    {
        var effectiveDate = invoiceDate ?? DateOnly.FromDateTime(DateTime.UtcNow.AddHours(7));
        var nextNo = await documentNumberService.PreviewNextAsync(
            DocumentNumberService.TypeInvoice, effectiveDate, ct);

        var company = await companySettingService.GetAsync(ct);

        var customers = await db.Customers.AsNoTracking()
            .Where(c => c.IsActive)
            .OrderBy(c => c.Name)
            .Select(c => new InvoiceCustomerOptionDto(
                c.Id, c.Code, c.Name, c.Address, c.Npwp,
                c.DefaultPaymentTerm, c.DefaultTempoDays))
            .ToListAsync(ct);

        var products = await db.Products.AsNoTracking()
            .Where(p => p.IsActive)
            .OrderBy(p => p.Name)
            .Select(p => new InvoiceProductOptionDto(
                p.Id, p.Code, p.Name, p.Unit, p.DefaultPrice, p.IsTaxable))
            .ToListAsync(ct);

        var productPriceMap = products.ToDictionary(p => p.Id, p => p.DefaultPrice);

        var billedDoIdsQuery = db.InvoiceItems.AsNoTracking()
            .Where(ii => ii.DeliveryOrderId.HasValue && ii.Invoice.PaymentStatus != "void");

        if (excludeInvoiceId.HasValue)
        {
            billedDoIdsQuery = billedDoIdsQuery.Where(ii => ii.InvoiceId != excludeInvoiceId.Value);
        }

        var billedDoIds = await billedDoIdsQuery
            .Select(ii => ii.DeliveryOrderId!.Value)
            .Distinct()
            .ToListAsync(ct);

        var unbilledDos = await db.DeliveryOrders.AsNoTracking()
            .Where(d => (d.Status == "delivered" || d.Status == "dispatched") && !billedDoIds.Contains(d.Id))
            .OrderByDescending(d => d.SentDate)
            .ThenByDescending(d => d.Id)
            .Take(100)
            .ToListAsync(ct);

        var quotIds = unbilledDos
            .Where(d => d.QuotationId.HasValue)
            .Select(d => d.QuotationId!.Value)
            .Distinct()
            .ToList();

        var quotPrices = quotIds.Count == 0
            ? new Dictionary<(long QuotationId, long ProductId), decimal>()
            : (await db.QuotationItems.AsNoTracking()
                .Where(qi => quotIds.Contains(qi.QuotationId))
                .ToListAsync(ct))
                .GroupBy(qi => (qi.QuotationId, qi.ProductId))
                .ToDictionary(g => g.Key, g => g.First().PricePerLiter);

        var unbilledDoOptions = unbilledDos.Select(d =>
        {
            decimal suggestedPrice = 0m;
            if (d.QuotationId.HasValue &&
                quotPrices.TryGetValue((d.QuotationId.Value, d.ProductId), out var qPrice))
            {
                suggestedPrice = qPrice;
            }
            else if (productPriceMap.TryGetValue(d.ProductId, out var pPrice))
            {
                suggestedPrice = pPrice;
            }

            return new UnbilledDeliveryOrderOptionDto(
                d.Id,
                d.DoNo,
                d.PoNo,
                d.SentDate,
                d.CustomerId,
                d.QuotationId,
                d.ProductId,
                d.FuelTypeSnapshot,
                d.PlateNumberSnapshot,
                d.QtyLiter,
                suggestedPrice,
                d.PaymentType,
                d.Status
            );
        }).ToList();

        var banks = await db.BankAccounts.AsNoTracking()
            .Where(b => b.IsActive)
            .OrderBy(b => b.SortOrder)
            .ThenBy(b => b.Id)
            .Select(b => new BankAccountItemDto(
                b.Id, b.BankName, b.AccountNumber, b.AccountHolder,
                b.ShowOnQuotation, b.ShowOnInvoice, b.SortOrder, b.IsActive, b.UpdatedAt))
            .ToListAsync(ct);

        return new InvoiceFormOptionsDto(
            nextNo, company.DefaultPpnRate, customers, products, unbilledDoOptions, banks
        );
    }

    public async Task<InvoiceDetailDto?> GetByIdAsync(long id, CancellationToken ct = default)
    {
        var entity = await db.Invoices.AsNoTracking()
            .Include(i => i.Quotation)
            .Include(i => i.Items)
                .ThenInclude(ii => ii.DeliveryOrder)
            .Include(i => i.Payments)
                .ThenInclude(p => p.BankAccount)
            .FirstOrDefaultAsync(i => i.Id == id, ct);

        return entity is null ? null : MapDetail(entity);
    }

    public async Task<InvoicePrintDto?> GetPrintDataAsync(long id, CancellationToken ct = default)
    {
        var detail = await GetByIdAsync(id, ct);
        if (detail is null) return null;

        var company = await companySettingService.GetAsync(ct);
        var banks = await db.BankAccounts.AsNoTracking()
            .Where(b => b.IsActive && b.ShowOnInvoice)
            .OrderBy(b => b.SortOrder)
            .ThenBy(b => b.Id)
            .Select(b => new BankAccountItemDto(
                b.Id, b.BankName, b.AccountNumber, b.AccountHolder,
                b.ShowOnQuotation, b.ShowOnInvoice, b.SortOrder, b.IsActive, b.UpdatedAt))
            .ToListAsync(ct);

        return new InvoicePrintDto(detail, company, banks);
    }

    public async Task<(InvoiceDetailDto? Item, string? ErrorMessage)> CreateAsync(
        UpsertInvoiceRequest req,
        long? userId,
        CancellationToken ct = default)
    {
        var useTx = db.Database.IsRelational();
        await using var tx = useTx ? await db.Database.BeginTransactionAsync(ct) : null;

        await LockDeliveryOrdersForUpdateAsync(req, ct);

        var validationError = await ValidateUpsertAsync(req, excludeInvoiceId: null, ct);
        if (validationError is not null)
            return (null, validationError);

        var customer = await db.Customers.AsNoTracking()
            .FirstAsync(c => c.Id == req.CustomerId, ct);

        var normalizedTaxMode = req.TaxMode.Trim().ToLowerInvariant();
        var calc = calculationService.Calculate(
            req.Items.Select(i => new InvoiceLineInput(
                i.QtyLiter,
                i.InputPrice,
                i.ProductId,
                i.DeliveryOrderId,
                i.DescriptionSnapshot.Trim()
            )).ToList(),
            normalizedTaxMode,
            req.PpnRate
        );

        var invoiceNo = await documentNumberService.GenerateAsync(
            DocumentNumberService.TypeInvoice, req.InvoiceDate, ct);

        var entity = new Invoice
        {
            InvoiceNo = invoiceNo,
            PoNo = CleanOptional(req.PoNo)?.ToUpperInvariant(),
            QuotationId = req.QuotationId,
            CustomerId = customer.Id,
            CustomerNameSnapshot = customer.Name,
            CustomerAddressSnapshot = customer.Address,
            CustomerNpwpSnapshot = customer.Npwp,
            InvoiceDate = req.InvoiceDate,
            DueDate = req.DueDate,
            PaymentMethod = req.PaymentMethod.Trim(),
            TaxMode = normalizedTaxMode,
            PpnRate = Math.Round(req.PpnRate, 2, MidpointRounding.AwayFromZero),
            DppAmount = calc.DppAmount,
            PpnAmount = calc.PpnAmount,
            TotalAmount = calc.TotalAmount,
            PaidAmount = 0m,
            AmountInWords = calc.AmountInWords,
            PaymentStatus = "unpaid",
            Notes = CleanOptional(req.Notes),
            CreatedBy = userId,
            Items = calc.Items.Select(i => new InvoiceItem
            {
                DeliveryOrderId = i.DeliveryOrderId,
                ProductId = i.ProductId,
                DescriptionSnapshot = i.DescriptionSnapshot,
                QtyLiter = i.QtyLiter,
                UnitPrice = i.UnitPriceDpp,
                LineDppAmount = i.LineDppAmount
            }).ToList()
        };

        db.Invoices.Add(entity);
        await db.SaveChangesAsync(ct);
        if (tx is not null) await tx.CommitAsync(ct);

        return (await GetByIdAsync(entity.Id, ct), null);
    }

    public async Task<(InvoiceDetailDto? Item, bool NotFound, string? ErrorMessage)> UpdateAsync(
        long id,
        UpsertInvoiceRequest req,
        CancellationToken ct = default)
    {
        var useTx = db.Database.IsRelational();
        await using var tx = useTx ? await db.Database.BeginTransactionAsync(ct) : null;

        await LockInvoiceForUpdateAsync(id, ct);
        await LockDeliveryOrdersForUpdateAsync(req, ct);

        var entity = await db.Invoices
            .Include(i => i.Items)
            .FirstOrDefaultAsync(i => i.Id == id, ct);

        if (entity is null)
            return (null, true, null);

        if (entity.PaymentStatus != "unpaid" || entity.PaidAmount > 0m)
            return (null, false, "Invoice yang sudah memiliki pembayaran atau berstatus VOID terkunci demi integritas akuntansi.");

        var validationError = await ValidateUpsertAsync(req, excludeInvoiceId: id, ct);
        if (validationError is not null)
            return (null, false, validationError);

        var customer = await db.Customers.AsNoTracking()
            .FirstAsync(c => c.Id == req.CustomerId, ct);

        var normalizedTaxMode = req.TaxMode.Trim().ToLowerInvariant();
        var calc = calculationService.Calculate(
            req.Items.Select(i => new InvoiceLineInput(
                i.QtyLiter,
                i.InputPrice,
                i.ProductId,
                i.DeliveryOrderId,
                i.DescriptionSnapshot.Trim()
            )).ToList(),
            normalizedTaxMode,
            req.PpnRate
        );

        entity.InvoiceDate = req.InvoiceDate;
        entity.DueDate = req.DueDate;
        entity.PoNo = CleanOptional(req.PoNo)?.ToUpperInvariant();
        entity.QuotationId = req.QuotationId;
        entity.CustomerId = customer.Id;
        entity.CustomerNameSnapshot = customer.Name;
        entity.CustomerAddressSnapshot = customer.Address;
        entity.CustomerNpwpSnapshot = customer.Npwp;
        entity.PaymentMethod = req.PaymentMethod.Trim();
        entity.TaxMode = normalizedTaxMode;
        entity.PpnRate = Math.Round(req.PpnRate, 2, MidpointRounding.AwayFromZero);
        entity.DppAmount = calc.DppAmount;
        entity.PpnAmount = calc.PpnAmount;
        entity.TotalAmount = calc.TotalAmount;
        entity.AmountInWords = calc.AmountInWords;
        entity.Notes = CleanOptional(req.Notes);

        db.InvoiceItems.RemoveRange(entity.Items);
        entity.Items = calc.Items.Select(i => new InvoiceItem
        {
            DeliveryOrderId = i.DeliveryOrderId,
            ProductId = i.ProductId,
            DescriptionSnapshot = i.DescriptionSnapshot,
            QtyLiter = i.QtyLiter,
            UnitPrice = i.UnitPriceDpp,
            LineDppAmount = i.LineDppAmount
        }).ToList();

        await db.SaveChangesAsync(ct);
        if (tx is not null) await tx.CommitAsync(ct);

        return (await GetByIdAsync(entity.Id, ct), false, null);
    }

    public async Task<(InvoiceDetailDto? Item, bool NotFound, string? ErrorMessage)> AddPaymentAsync(
        long invoiceId,
        CreateInvoicePaymentRequest req,
        long? userId,
        CancellationToken ct = default)
    {
        var useTx = db.Database.IsRelational();
        await using var tx = useTx ? await db.Database.BeginTransactionAsync(ct) : null;

        await LockInvoiceForUpdateAsync(invoiceId, ct);

        var invoice = await db.Invoices
            .Include(i => i.Payments)
            .FirstOrDefaultAsync(i => i.Id == invoiceId, ct);

        if (invoice is null)
            return (null, true, null);

        if (invoice.PaymentStatus == "void")
            return (null, false, "Tidak dapat mencatat pembayaran untuk invoice berstatus VOID.");

        if (invoice.PaymentStatus == "paid")
            return (null, false, "Invoice ini sudah berstatus LUNAS.");

        var amount = Math.Round(req.Amount, 2, MidpointRounding.AwayFromZero);
        var remaining = Math.Round(invoice.TotalAmount - invoice.PaidAmount, 2, MidpointRounding.AwayFromZero);

        if (amount <= 0m)
            return (null, false, "Nominal pembayaran harus lebih besar dari 0.");

        if (amount > remaining)
            return (null, false, $"Nominal pembayaran melebihi sisa tagihan (Rp {remaining:N0}).");

        if (req.BankAccountId.HasValue)
        {
            var bankExists = await db.BankAccounts.AnyAsync(b => b.Id == req.BankAccountId.Value && b.IsActive, ct);
            if (!bankExists)
                return (null, false, "Rekening bank tujuan tidak ditemukan atau sudah tidak aktif.");
        }

        var payment = new InvoicePayment
        {
            InvoiceId = invoice.Id,
            BankAccountId = req.BankAccountId,
            PaymentDate = req.PaymentDate,
            Amount = amount,
            ReferenceNo = CleanOptional(req.ReferenceNo)?.ToUpperInvariant(),
            Notes = CleanOptional(req.Notes),
            CreatedBy = userId,
            CreatedAt = DateTime.UtcNow
        };

        invoice.Payments.Add(payment);
        RecalculatePaymentState(invoice);

        await db.SaveChangesAsync(ct);
        if (tx is not null) await tx.CommitAsync(ct);

        return (await GetByIdAsync(invoice.Id, ct), false, null);
    }

    public async Task<(InvoiceDetailDto? Item, bool NotFound, string? ErrorMessage)> DeletePaymentAsync(
        long invoiceId,
        long paymentId,
        CancellationToken ct = default)
    {
        var useTx = db.Database.IsRelational();
        await using var tx = useTx ? await db.Database.BeginTransactionAsync(ct) : null;

        await LockInvoiceForUpdateAsync(invoiceId, ct);

        var invoice = await db.Invoices
            .Include(i => i.Payments)
            .FirstOrDefaultAsync(i => i.Id == invoiceId, ct);

        if (invoice is null)
            return (null, true, null);

        if (invoice.PaymentStatus == "void")
            return (null, false, "Invoice berstatus VOID tidak dapat diubah.");

        var payment = invoice.Payments.FirstOrDefault(p => p.Id == paymentId);
        if (payment is null)
            return (null, true, null);

        invoice.Payments.Remove(payment);
        db.InvoicePayments.Remove(payment);
        RecalculatePaymentState(invoice);

        await db.SaveChangesAsync(ct);
        if (tx is not null) await tx.CommitAsync(ct);

        return (await GetByIdAsync(invoice.Id, ct), false, null);
    }

    public async Task<(InvoiceDetailDto? Item, bool NotFound, string? ErrorMessage)> VoidAsync(
        long id,
        CancellationToken ct = default)
    {
        var useTx = db.Database.IsRelational();
        await using var tx = useTx ? await db.Database.BeginTransactionAsync(ct) : null;

        await LockInvoiceForUpdateAsync(id, ct);

        var invoice = await db.Invoices.FirstOrDefaultAsync(i => i.Id == id, ct);
        if (invoice is null)
            return (null, true, null);

        if (invoice.PaymentStatus == "void")
            return (await GetByIdAsync(id, ct), false, null);

        if (invoice.PaidAmount > 0m)
            return (null, false, "Batalkan/hapus riwayat pembayaran terlebih dahulu sebelum melakukan VOID invoice.");

        invoice.PaymentStatus = "void";
        await db.SaveChangesAsync(ct);
        if (tx is not null) await tx.CommitAsync(ct);

        return (await GetByIdAsync(id, ct), false, null);
    }

    public async Task<(bool NotFound, string? ErrorMessage)> ArchiveAsync(
        long id,
        CancellationToken ct = default)
    {
        var invoice = await db.Invoices.FirstOrDefaultAsync(i => i.Id == id, ct);
        if (invoice is null)
            return (true, null);

        if (invoice.PaymentStatus != "void")
            return (false, "Hanya invoice berstatus VOID yang boleh diarsipkan. Lakukan VOID terlebih dahulu demi integritas urutan faktur.");

        invoice.DeletedAt = DateTime.UtcNow;
        await db.SaveChangesAsync(ct);
        return (false, null);
    }

    private async Task LockInvoiceForUpdateAsync(long invoiceId, CancellationToken ct)
    {
        if (!IsPostgres) return;
        await db.Database.ExecuteSqlInterpolatedAsync(
            $"SELECT 1 FROM billing.invoices WHERE id = {invoiceId} FOR UPDATE", ct);
    }

    private async Task LockDeliveryOrdersForUpdateAsync(UpsertInvoiceRequest req, CancellationToken ct)
    {
        if (!IsPostgres) return;
        var doIds = req.Items
            .Where(i => i.DeliveryOrderId.HasValue)
            .Select(i => i.DeliveryOrderId!.Value)
            .Distinct()
            .OrderBy(id => id)
            .ToArray();

        if (doIds.Length == 0) return;

        await db.Database.ExecuteSqlInterpolatedAsync(
            $"SELECT 1 FROM logistics.delivery_orders WHERE id = ANY({doIds}) FOR UPDATE", ct);
    }

    private async Task<string?> ValidateUpsertAsync(
        UpsertInvoiceRequest req,
        long? excludeInvoiceId,
        CancellationToken ct)
    {
        if (req.Items.Count == 0)
            return "Invoice minimal harus memiliki 1 baris item.";

        if (req.DueDate < req.InvoiceDate)
            return "Tanggal jatuh tempo (Due Date) tidak boleh lebih awal dari tanggal invoice.";

        if (req.PpnRate < 0m || req.PpnRate > 100m)
            return "Tarif PPN harus berada di antara 0% sampai 100%.";

        if (string.IsNullOrWhiteSpace(req.PaymentMethod))
            return "Metode pembayaran wajib diisi.";

        if (req.Items.Any(i => i.QtyLiter <= 0m))
            return "Volume (Qty Liter) pada setiap baris item harus lebih besar dari 0.";

        if (req.Items.Any(i => i.InputPrice <= 0m))
            return "Harga satuan pada setiap baris item harus lebih besar dari 0.";

        if (req.Items.Any(i => string.IsNullOrWhiteSpace(i.DescriptionSnapshot)))
            return "Deskripsi item invoice tidak boleh kosong.";

        var taxMode = req.TaxMode.Trim().ToLowerInvariant();
        if (taxMode is not ("inclusive" or "exclusive"))
            return "Mode pajak harus 'inclusive' atau 'exclusive'.";

        var customerActive = await db.Customers.AsNoTracking()
            .AnyAsync(c => c.Id == req.CustomerId && c.IsActive, ct);
        if (!customerActive)
            return "Customer tidak ditemukan atau sudah tidak aktif.";

        if (req.QuotationId.HasValue)
        {
            var quotationValid = await db.Quotations.AsNoTracking()
                .AnyAsync(q => q.Id == req.QuotationId.Value && q.CustomerId == req.CustomerId, ct);
            if (!quotationValid)
                return "Referensi Penawaran Harga (SPH) tidak ditemukan atau bukan milik customer ini.";
        }

        var productIds = req.Items.Select(i => i.ProductId).Distinct().ToList();
        var validProductCount = await db.Products.AsNoTracking()
            .CountAsync(p => productIds.Contains(p.Id) && (excludeInvoiceId.HasValue || p.IsActive), ct);
        if (validProductCount != productIds.Count)
            return "Salah satu produk BBM pada item invoice tidak ditemukan atau sudah tidak aktif.";

        // Validasi menyeluruh Delivery Order: duplikat, eksistensi, kepemilikan customer, status, & anti double-billing
        var doIds = req.Items
            .Where(i => i.DeliveryOrderId.HasValue)
            .Select(i => i.DeliveryOrderId!.Value)
            .ToList();

        if (doIds.Count != doIds.Distinct().Count())
            return "Terdapat nomor Delivery Order duplikat pada daftar item invoice.";

        if (doIds.Count > 0)
        {
            var dos = await db.DeliveryOrders.AsNoTracking()
                .Where(d => doIds.Contains(d.Id))
                .Select(d => new { d.Id, d.DoNo, d.CustomerId, d.Status })
                .ToListAsync(ct);

            if (dos.Count != doIds.Count)
                return "Salah satu Delivery Order yang dipilih tidak ditemukan atau telah diarsipkan.";

            var wrongCustomerDo = dos.FirstOrDefault(d => d.CustomerId != req.CustomerId);
            if (wrongCustomerDo is not null)
                return $"Delivery Order '{wrongCustomerDo.DoNo}' milik customer lain dan tidak dapat ditagihkan ke customer ini.";

            var invalidStatusDo = dos.FirstOrDefault(d => d.Status is not ("delivered" or "dispatched"));
            if (invalidStatusDo is not null)
                return $"Delivery Order '{invalidStatusDo.DoNo}' berstatus '{invalidStatusDo.Status.ToUpperInvariant()}' sehingga tidak dapat ditagihkan.";

            var conflictDoNo = await db.InvoiceItems.AsNoTracking()
                .Where(ii =>
                    ii.DeliveryOrderId.HasValue &&
                    doIds.Contains(ii.DeliveryOrderId.Value) &&
                    ii.Invoice.PaymentStatus != "void" &&
                    (!excludeInvoiceId.HasValue || ii.InvoiceId != excludeInvoiceId.Value))
                .Select(ii => ii.DeliveryOrder != null ? ii.DeliveryOrder.DoNo : ii.DeliveryOrderId.ToString())
                .FirstOrDefaultAsync(ct);

            if (conflictDoNo is not null)
                return $"Delivery Order '{conflictDoNo}' sudah pernah ditagihkan pada invoice aktif lain.";
        }

        return null;
    }

    private static void RecalculatePaymentState(Invoice invoice)
    {
        var totalPaid = Math.Round(invoice.Payments.Sum(p => p.Amount), 2, MidpointRounding.AwayFromZero);
        invoice.PaidAmount = totalPaid;

        if (totalPaid <= 0m)
        {
            invoice.PaymentStatus = "unpaid";
        }
        else if (totalPaid < invoice.TotalAmount)
        {
            invoice.PaymentStatus = "partial";
        }
        else
        {
            invoice.PaymentStatus = "paid";
        }
    }

    private static string? CleanOptional(string? value)
        => string.IsNullOrWhiteSpace(value) ? null : value.Trim();

    private static InvoiceDetailDto MapDetail(Invoice i)
    {
        var today = DateOnly.FromDateTime(DateTime.UtcNow.AddHours(7));
        var remaining = Math.Max(0m, i.TotalAmount - i.PaidAmount);
        var isOverdue = i.PaymentStatus is ("unpaid" or "partial") && i.DueDate < today;
        var daysOverdue = isOverdue ? today.DayNumber - i.DueDate.DayNumber : 0;
        var multiplier = 1m + (i.PpnRate / 100m);

        var items = i.Items.OrderBy(x => x.Id).Select(x =>
        {
            var inputPricePreview = i.TaxMode == "inclusive"
                ? Math.Round(x.UnitPrice * multiplier, 0, MidpointRounding.AwayFromZero)
                : Math.Round(x.UnitPrice, 2, MidpointRounding.AwayFromZero);

            return new InvoiceItemDto(
                x.Id,
                x.DeliveryOrderId,
                x.DeliveryOrder?.DoNo,
                x.ProductId,
                x.DescriptionSnapshot,
                x.QtyLiter,
                x.UnitPrice,
                inputPricePreview,
                x.LineDppAmount
            );
        }).ToList();

        var payments = i.Payments
            .OrderByDescending(p => p.PaymentDate)
            .ThenByDescending(p => p.Id)
            .Select(p => new InvoicePaymentDto(
                p.Id,
                p.InvoiceId,
                p.BankAccountId,
                p.BankAccount?.BankName,
                p.BankAccount?.AccountNumber,
                p.PaymentDate,
                p.Amount,
                p.ReferenceNo,
                p.Notes,
                p.CreatedAt
            )).ToList();

        return new InvoiceDetailDto(
            i.Id,
            i.InvoiceNo,
            i.PoNo,
            i.QuotationId,
            i.Quotation?.QuotationNo,
            i.CustomerId,
            i.CustomerNameSnapshot,
            i.CustomerAddressSnapshot,
            i.CustomerNpwpSnapshot,
            i.InvoiceDate,
            i.DueDate,
            i.PaymentMethod,
            i.TaxMode,
            i.PpnRate,
            i.DppAmount,
            i.PpnAmount,
            i.TotalAmount,
            i.PaidAmount,
            remaining,
            i.AmountInWords,
            i.PaymentStatus,
            isOverdue,
            daysOverdue,
            i.Notes,
            i.CreatedAt,
            i.UpdatedAt,
            items,
            payments
        );
    }
}

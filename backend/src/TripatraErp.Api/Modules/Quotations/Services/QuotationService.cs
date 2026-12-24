using System.Globalization;
using Microsoft.EntityFrameworkCore;
using TripatraErp.Api.Modules.MasterData.Dtos;
using TripatraErp.Api.Modules.MasterData.Services;
using TripatraErp.Api.Modules.Quotations.Dtos;
using TripatraErp.Api.Modules.Quotations.Entities;
using TripatraErp.Api.Shared.Common;
using TripatraErp.Api.Shared.Data;
using TripatraErp.Api.Shared.Services;

namespace TripatraErp.Api.Modules.Quotations.Services;

public sealed class QuotationService(
    AppDbContext db,
    DocumentNumberService documentNumberService,
    CompanySettingService companySettingService)
{
    private static readonly HashSet<string> ValidStatuses =
        ["draft", "sent", "approved", "rejected", "expired"];

    public async Task<QuotationListResponseDto> GetListAsync(
        string? search,
        string? status,
        string? month,
        int page,
        int pageSize,
        CancellationToken ct = default)
    {
        var safePage = Math.Max(1, page);
        var safePageSize = Math.Clamp(pageSize, 5, 50);

        // 1. Summary KPI
        var counts = await db.Quotations.AsNoTracking()
            .GroupBy(q => q.Status)
            .Select(g => new { Status = g.Key, Count = g.Count() })
            .ToDictionaryAsync(x => x.Status, x => x.Count, ct);

        var draftCount = counts.GetValueOrDefault("draft", 0);
        var sentCount = counts.GetValueOrDefault("sent", 0);
        var approvedCount = counts.GetValueOrDefault("approved", 0);
        var closedCount = counts.GetValueOrDefault("rejected", 0) + counts.GetValueOrDefault("expired", 0);

        var summary = new QuotationSummaryDto(
            Total: draftCount + sentCount + approvedCount + closedCount,
            Draft: draftCount,
            Sent: sentCount,
            Approved: approvedCount,
            Closed: closedCount
        );

        // 2. Query terfilter
        var query = db.Quotations.AsNoTracking()
            .Include(q => q.Items)
            .AsQueryable();

        if (!string.IsNullOrWhiteSpace(search))
        {
            var pattern = $"%{search.Trim()}%";
            query = query.Where(q =>
                EF.Functions.ILike(q.QuotationNo, pattern) ||
                EF.Functions.ILike(q.CustomerNameSnapshot, pattern) ||
                EF.Functions.ILike(q.Subject, pattern));
        }

        if (!string.IsNullOrWhiteSpace(status) && ValidStatuses.Contains(status.ToLowerInvariant()))
        {
            var s = status.ToLowerInvariant();
            query = query.Where(q => q.Status == s);
        }

        if (!string.IsNullOrWhiteSpace(month) &&
            DateOnly.TryParseExact(month + "-01", "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out var monthStart))
        {
            var monthEnd = monthStart.AddMonths(1).AddDays(-1);
            query = query.Where(q => q.QuotationDate >= monthStart && q.QuotationDate <= monthEnd);
        }

        var totalCount = await query.CountAsync(ct);
        var totalPages = Math.Max(1, (int)Math.Ceiling(totalCount / (double)safePageSize));
        if (safePage > totalPages) safePage = totalPages;

        var rows = await query
            .OrderByDescending(q => q.QuotationDate)
            .ThenByDescending(q => q.Id)
            .Skip((safePage - 1) * safePageSize)
            .Take(safePageSize)
            .ToListAsync(ct);

        var items = rows.Select(q =>
        {
            var firstItem = q.Items.OrderBy(i => i.Id).FirstOrDefault();
            return new QuotationListItemDto(
                q.Id,
                q.QuotationNo,
                q.QuotationDate,
                q.ValidUntil,
                q.CustomerId,
                q.CustomerNameSnapshot,
                q.RecipientTitleSnapshot,
                q.Subject,
                q.RegionNote,
                q.MinOrderLiter,
                q.LeadTimeDays,
                q.Status,
                q.Items.Count,
                firstItem?.PricePerLiter ?? 0m,
                firstItem?.ItemNameSnapshot ?? "—",
                q.UpdatedAt
            );
        }).ToList();

        return new QuotationListResponseDto(
            summary,
            new PagedResultDto<QuotationListItemDto>(items, safePage, safePageSize, totalCount, totalPages)
        );
    }

    public async Task<QuotationFormOptionsDto> GetFormOptionsAsync(
        DateOnly? quotationDate,
        CancellationToken ct = default)
    {
        var effectiveDate = quotationDate ?? DateOnly.FromDateTime(DateTime.UtcNow.AddHours(7));
        var nextNo = await documentNumberService.PreviewNextAsync(
            DocumentNumberService.TypeQuotation, effectiveDate, ct);

        var company = await companySettingService.GetAsync(ct);

        var customers = await db.Customers.AsNoTracking()
            .Where(c => c.IsActive)
            .OrderBy(c => c.Name)
            .Select(c => new QuotationCustomerOptionDto(
                c.Id, c.Code, c.Name, c.PicTitle, c.Address,
                c.DefaultPaymentTerm, c.DefaultTempoDays))
            .ToListAsync(ct);

        var products = await db.Products.AsNoTracking()
            .Where(p => p.IsActive)
            .OrderBy(p => p.Name)
            .Select(p => new QuotationProductOptionDto(
                p.Id, p.Code, p.Name, p.Unit, p.DefaultPrice, p.IsTaxable))
            .ToListAsync(ct);

        return new QuotationFormOptionsDto(nextNo, company.DefaultPpnRate, customers, products);
    }

    public async Task<QuotationDetailDto?> GetByIdAsync(long id, CancellationToken ct = default)
    {
        var entity = await db.Quotations.AsNoTracking()
            .Include(q => q.Items)
            .FirstOrDefaultAsync(q => q.Id == id, ct);

        return entity is null ? null : MapDetail(entity);
    }

    public async Task<QuotationPrintDto?> GetPrintDataAsync(long id, CancellationToken ct = default)
    {
        var detail = await GetByIdAsync(id, ct);
        if (detail is null) return null;

        var company = await companySettingService.GetAsync(ct);
        var banks = await db.BankAccounts.AsNoTracking()
            .Where(b => b.IsActive && b.ShowOnQuotation)
            .OrderBy(b => b.SortOrder)
            .ThenBy(b => b.Id)
            .Select(b => new BankAccountItemDto(
                b.Id, b.BankName, b.AccountNumber, b.AccountHolder,
                b.ShowOnQuotation, b.ShowOnInvoice, b.SortOrder, b.IsActive, b.UpdatedAt))
            .ToListAsync(ct);

        return new QuotationPrintDto(detail, company, banks);
    }

    public async Task<(QuotationDetailDto? Item, string? ErrorMessage)> CreateAsync(
        UpsertQuotationRequest req,
        long? userId,
        CancellationToken ct = default)
    {
        var customer = await db.Customers.AsNoTracking()
            .FirstOrDefaultAsync(c => c.Id == req.CustomerId && c.IsActive, ct);

        if (customer is null)
            return (null, "Customer tidak ditemukan atau sudah tidak aktif.");

        var productIds = req.Items.Select(i => i.ProductId).Distinct().ToList();
        var productMap = await db.Products.AsNoTracking()
            .Where(p => productIds.Contains(p.Id))
            .ToDictionaryAsync(p => p.Id, ct);

        if (productMap.Count != productIds.Count)
            return (null, "Salah satu produk BBM yang dipilih tidak valid.");

        if (req.ValidUntil.HasValue && req.ValidUntil.Value < req.QuotationDate)
            return (null, "Tanggal berlaku (Valid Until) tidak boleh lebih awal dari tanggal surat.");

        await using var tx = await db.Database.BeginTransactionAsync(ct);

        var quotationNo = await documentNumberService.GenerateAsync(
            DocumentNumberService.TypeQuotation, req.QuotationDate, ct);

        var entity = new Quotation
        {
            QuotationNo = quotationNo,
            QuotationDate = req.QuotationDate,
            ValidUntil = req.ValidUntil,
            CustomerId = customer.Id,
            CustomerNameSnapshot = customer.Name,
            RecipientTitleSnapshot = customer.PicTitle,
            CustomerAddressSnapshot = customer.Address,
            Subject = req.Subject.Trim(),
            RegionNote = req.RegionNote.Trim(),
            MinOrderLiter = req.MinOrderLiter,
            LeadTimeDays = req.LeadTimeDays,
            TermsNotes = string.IsNullOrWhiteSpace(req.TermsNotes) ? null : req.TermsNotes.Trim(),
            Status = "draft",
            CreatedBy = userId,
            Items = BuildItems(req.Items, productMap)
        };

        db.Quotations.Add(entity);
        await db.SaveChangesAsync(ct);
        await tx.CommitAsync(ct);

        return (MapDetail(entity), null);
    }

    public async Task<(QuotationDetailDto? Item, bool NotFound, string? ErrorMessage)> UpdateAsync(
        long id,
        UpsertQuotationRequest req,
        CancellationToken ct = default)
    {
        var entity = await db.Quotations
            .Include(q => q.Items)
            .FirstOrDefaultAsync(q => q.Id == id, ct);

        if (entity is null)
            return (null, true, null);

        if (entity.Status is not ("draft" or "sent"))
            return (null, false, $"Penawaran berstatus '{entity.Status.ToUpperInvariant()}' sudah terkunci untuk integritas audit.");

        var customer = await db.Customers.AsNoTracking()
            .FirstOrDefaultAsync(c => c.Id == req.CustomerId && c.IsActive, ct);

        if (customer is null)
            return (null, false, "Customer tidak ditemukan atau sudah tidak aktif.");

        var productIds = req.Items.Select(i => i.ProductId).Distinct().ToList();
        var productMap = await db.Products.AsNoTracking()
            .Where(p => productIds.Contains(p.Id))
            .ToDictionaryAsync(p => p.Id, ct);

        if (productMap.Count != productIds.Count)
            return (null, false, "Salah satu produk BBM yang dipilih tidak valid.");

        if (req.ValidUntil.HasValue && req.ValidUntil.Value < req.QuotationDate)
            return (null, false, "Tanggal berlaku (Valid Until) tidak boleh lebih awal dari tanggal surat.");

        entity.QuotationDate = req.QuotationDate;
        entity.ValidUntil = req.ValidUntil;
        entity.CustomerId = customer.Id;
        entity.CustomerNameSnapshot = customer.Name;
        entity.RecipientTitleSnapshot = customer.PicTitle;
        entity.CustomerAddressSnapshot = customer.Address;
        entity.Subject = req.Subject.Trim();
        entity.RegionNote = req.RegionNote.Trim();
        entity.MinOrderLiter = req.MinOrderLiter;
        entity.LeadTimeDays = req.LeadTimeDays;
        entity.TermsNotes = string.IsNullOrWhiteSpace(req.TermsNotes) ? null : req.TermsNotes.Trim();

        db.QuotationItems.RemoveRange(entity.Items);
        entity.Items = BuildItems(req.Items, productMap);

        await db.SaveChangesAsync(ct);
        return (MapDetail(entity), false, null);
    }

    public async Task<(QuotationDetailDto? Item, bool NotFound, string? ErrorMessage)> UpdateStatusAsync(
        long id,
        string rawStatus,
        CancellationToken ct = default)
    {
        var nextStatus = rawStatus.Trim().ToLowerInvariant();
        if (!ValidStatuses.Contains(nextStatus))
            return (null, false, $"Status '{rawStatus}' tidak valid.");

        var entity = await db.Quotations
            .Include(q => q.Items)
            .FirstOrDefaultAsync(q => q.Id == id, ct);

        if (entity is null)
            return (null, true, null);

        entity.Status = nextStatus;
        await db.SaveChangesAsync(ct);

        return (MapDetail(entity), false, null);
    }

    public async Task<(bool NotFound, string? ErrorMessage)> ArchiveAsync(
        long id,
        CancellationToken ct = default)
    {
        var entity = await db.Quotations.FirstOrDefaultAsync(q => q.Id == id, ct);
        if (entity is null)
            return (true, null);

        if (entity.Status is "approved" or "sent")
            return (false, "Penawaran yang sudah dikirim atau disetujui tidak dapat diarsipkan. Ubah status ke Expired/Rejected terlebih dahulu.");

        entity.DeletedAt = DateTime.UtcNow;
        await db.SaveChangesAsync(ct);
        return (false, null);
    }

    private static List<QuotationItem> BuildItems(
        IReadOnlyList<UpsertQuotationItemRequest> inputs,
        Dictionary<long, MasterData.Entities.Product> productMap)
    {
        return inputs.Select(item =>
        {
            var prod = productMap[item.ProductId];
            var term = item.PaymentTerm.Trim().ToUpperInvariant() == "TEMPO" ? "TEMPO" : "COD";
            var tempoDays = term == "TEMPO" ? (item.TempoDays > 0 ? item.TempoDays : 14) : 0;

            return new QuotationItem
            {
                ProductId = prod.Id,
                ItemNameSnapshot = prod.Name,
                PricePerLiter = Math.Round(item.PricePerLiter, 2, MidpointRounding.AwayFromZero),
                PpnRate = Math.Round(item.PpnRate, 2, MidpointRounding.AwayFromZero),
                IsTaxInclusive = item.IsTaxInclusive,
                PaymentTerm = term,
                TempoDays = tempoDays
            };
        }).ToList();
    }

    private static QuotationDetailDto MapDetail(Quotation q) => new(
        q.Id,
        q.QuotationNo,
        q.QuotationDate,
        q.ValidUntil,
        q.CustomerId,
        q.CustomerNameSnapshot,
        q.RecipientTitleSnapshot,
        q.CustomerAddressSnapshot,
        q.Subject,
        q.RegionNote,
        q.MinOrderLiter,
        q.LeadTimeDays,
        q.TermsNotes,
        q.Status,
        q.CreatedAt,
        q.UpdatedAt,
        q.Items.OrderBy(i => i.Id).Select(i => new QuotationItemDto(
            i.Id,
            i.ProductId,
            i.ItemNameSnapshot,
            i.PricePerLiter,
            i.PpnRate,
            i.IsTaxInclusive,
            i.PaymentTerm,
            i.TempoDays
        )).ToList()
    );
}

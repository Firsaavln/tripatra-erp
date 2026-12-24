using Microsoft.EntityFrameworkCore;
using TripatraErp.Api.Modules.MasterData.Dtos;
using TripatraErp.Api.Modules.MasterData.Entities;
using TripatraErp.Api.Shared.Common;
using TripatraErp.Api.Shared.Data;

namespace TripatraErp.Api.Modules.MasterData.Services;

public sealed class CustomerService(AppDbContext db)
{
    public async Task<CustomerListResponseDto> GetListAsync(
        string? search,
        string? term,
        string? status,
        int page,
        int pageSize,
        CancellationToken ct = default)
    {
        var safePage = Math.Max(1, page);
        var safePageSize = Math.Clamp(pageSize, 5, 50);

        // 1. KPI Summary Strip (tanpa filter pencarian agar angka global selalu terlihat)
        var summary = new CustomerSummaryDto(
            Total: await db.Customers.AsNoTracking().CountAsync(ct),
            Active: await db.Customers.AsNoTracking().CountAsync(x => x.IsActive, ct),
            Cod: await db.Customers.AsNoTracking().CountAsync(x => x.DefaultPaymentTerm == "COD", ct),
            Tempo: await db.Customers.AsNoTracking().CountAsync(x => x.DefaultPaymentTerm == "TEMPO", ct)
        );

        // 2. Query terfilter dengan ILike (native PostgreSQL)
        var query = db.Customers.AsNoTracking().AsQueryable();

        if (!string.IsNullOrWhiteSpace(search))
        {
            var pattern = $"%{search.Trim()}%";
            query = query.Where(c =>
                EF.Functions.ILike(c.Name, pattern) ||
                EF.Functions.ILike(c.Code, pattern) ||
                (c.Npwp != null && EF.Functions.ILike(c.Npwp, pattern)) ||
                (c.PicName != null && EF.Functions.ILike(c.PicName, pattern)));
        }

        if (term is "COD" or "TEMPO")
        {
            query = query.Where(c => c.DefaultPaymentTerm == term);
        }

        if (status == "active")
        {
            query = query.Where(c => c.IsActive);
        }
        else if (status == "inactive")
        {
            query = query.Where(c => !c.IsActive);
        }

        var totalCount = await query.CountAsync(ct);
        var totalPages = Math.Max(1, (int)Math.Ceiling(totalCount / (double)safePageSize));
        if (safePage > totalPages) safePage = totalPages;

        var rows = await query
            .OrderBy(c => c.Name)
            .Skip((safePage - 1) * safePageSize)
            .Take(safePageSize)
            .ToListAsync(ct);

        // 3. Hitung aktivitas dokumen hanya untuk customer di halaman ini
        var customerIds = rows.Select(r => r.Id).ToList();

        var sphMap = customerIds.Count == 0
            ? new Dictionary<long, int>()
            : await db.Quotations.AsNoTracking()
                .Where(q => customerIds.Contains(q.CustomerId))
                .GroupBy(q => q.CustomerId)
                .Select(g => new { g.Key, Count = g.Count() })
                .ToDictionaryAsync(x => x.Key, x => x.Count, ct);

        var doMap = customerIds.Count == 0
            ? new Dictionary<long, int>()
            : await db.DeliveryOrders.AsNoTracking()
                .Where(d => customerIds.Contains(d.CustomerId))
                .GroupBy(d => d.CustomerId)
                .Select(g => new { g.Key, Count = g.Count() })
                .ToDictionaryAsync(x => x.Key, x => x.Count, ct);

        var invMap = customerIds.Count == 0
            ? new Dictionary<long, int>()
            : await db.Invoices.AsNoTracking()
                .Where(i => customerIds.Contains(i.CustomerId))
                .GroupBy(i => i.CustomerId)
                .Select(g => new { g.Key, Count = g.Count() })
                .ToDictionaryAsync(x => x.Key, x => x.Count, ct);

        var items = rows.Select(c => new CustomerItemDto(
            c.Id,
            c.Code,
            c.Name,
            c.PicTitle,
            c.PicName,
            c.Address,
            c.Npwp,
            c.Phone,
            c.Email,
            c.DefaultPaymentTerm,
            c.DefaultTempoDays,
            c.IsActive,
            sphMap.GetValueOrDefault(c.Id, 0),
            doMap.GetValueOrDefault(c.Id, 0),
            invMap.GetValueOrDefault(c.Id, 0),
            c.UpdatedAt
        )).ToList();

        var paged = new PagedResultDto<CustomerItemDto>(items, safePage, safePageSize, totalCount, totalPages);
        return new CustomerListResponseDto(summary, paged);
    }

    public async Task<string> GenerateNextCodeAsync(CancellationToken ct = default)
    {
        var maxId = await db.Customers.IgnoreQueryFilters()
            .MaxAsync(c => (long?)c.Id, ct) ?? 0;

        return $"CUST-{(maxId + 1):D3}";
    }

    public async Task<(CustomerItemDto? Item, string? ConflictMessage)> CreateAsync(
        UpsertCustomerRequest req,
        CancellationToken ct = default)
    {
        var normalizedCode = req.Code.Trim().ToUpperInvariant();
        var exists = await db.Customers.IgnoreQueryFilters()
            .AnyAsync(c => c.Code == normalizedCode, ct);

        if (exists)
            return (null, $"Kode customer '{normalizedCode}' sudah terdaftar.");

        var (term, tempoDays) = NormalizeTerm(req.DefaultPaymentTerm, req.DefaultTempoDays);

        var entity = new Customer
        {
            Code = normalizedCode,
            Name = req.Name.Trim(),
            PicTitle = req.PicTitle.Trim(),
            PicName = CleanOptional(req.PicName),
            Address = req.Address.Trim(),
            Npwp = CleanOptional(req.Npwp),
            Phone = CleanOptional(req.Phone),
            Email = CleanOptional(req.Email)?.ToLowerInvariant(),
            DefaultPaymentTerm = term,
            DefaultTempoDays = tempoDays,
            IsActive = req.IsActive
        };

        db.Customers.Add(entity);
        await db.SaveChangesAsync(ct);

        return (MapToDto(entity), null);
    }

    public async Task<(CustomerItemDto? Item, bool NotFound, string? ConflictMessage)> UpdateAsync(
        long id,
        UpsertCustomerRequest req,
        CancellationToken ct = default)
    {
        var entity = await db.Customers.FirstOrDefaultAsync(c => c.Id == id, ct);
        if (entity is null)
            return (null, true, null);

        var normalizedCode = req.Code.Trim().ToUpperInvariant();
        var codeTaken = await db.Customers.IgnoreQueryFilters()
            .AnyAsync(c => c.Code == normalizedCode && c.Id != id, ct);

        if (codeTaken)
            return (null, false, $"Kode customer '{normalizedCode}' sudah digunakan customer lain.");

        var (term, tempoDays) = NormalizeTerm(req.DefaultPaymentTerm, req.DefaultTempoDays);

        entity.Code = normalizedCode;
        entity.Name = req.Name.Trim();
        entity.PicTitle = req.PicTitle.Trim();
        entity.PicName = CleanOptional(req.PicName);
        entity.Address = req.Address.Trim();
        entity.Npwp = CleanOptional(req.Npwp);
        entity.Phone = CleanOptional(req.Phone);
        entity.Email = CleanOptional(req.Email)?.ToLowerInvariant();
        entity.DefaultPaymentTerm = term;
        entity.DefaultTempoDays = tempoDays;
        entity.IsActive = req.IsActive;

        await db.SaveChangesAsync(ct);

        return (MapToDto(entity), false, null);
    }

    public async Task<bool> ArchiveAsync(long id, CancellationToken ct = default)
    {
        var entity = await db.Customers.FirstOrDefaultAsync(c => c.Id == id, ct);
        if (entity is null)
            return false;

        entity.DeletedAt = DateTime.UtcNow;
        entity.IsActive = false;
        await db.SaveChangesAsync(ct);
        return true;
    }

    private static (string Term, int TempoDays) NormalizeTerm(string rawTerm, int rawDays)
    {
        var term = rawTerm.Trim().ToUpperInvariant() == "TEMPO" ? "TEMPO" : "COD";
        var days = term == "TEMPO" ? (rawDays > 0 ? rawDays : 14) : 0;
        return (term, days);
    }

    private static string? CleanOptional(string? value)
        => string.IsNullOrWhiteSpace(value) ? null : value.Trim();

    private static CustomerItemDto MapToDto(Customer c) => new(
        c.Id, c.Code, c.Name, c.PicTitle, c.PicName, c.Address,
        c.Npwp, c.Phone, c.Email, c.DefaultPaymentTerm, c.DefaultTempoDays,
        c.IsActive, 0, 0, 0, c.UpdatedAt
    );
}

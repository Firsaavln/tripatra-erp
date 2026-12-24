using Microsoft.EntityFrameworkCore;
using TripatraErp.Api.Modules.MasterData.Dtos;
using TripatraErp.Api.Modules.MasterData.Entities;
using TripatraErp.Api.Shared.Data;

namespace TripatraErp.Api.Modules.MasterData.Services;

public sealed class BankAccountService(AppDbContext db)
{
    public async Task<BankAccountListResponseDto> GetListAsync(CancellationToken ct = default)
    {
        var rows = await db.BankAccounts.AsNoTracking()
            .OrderBy(b => b.SortOrder)
            .ThenBy(b => b.Id)
            .ToListAsync(ct);

        var summary = new BankAccountSummaryDto(
            Total: rows.Count,
            Active: rows.Count(b => b.IsActive),
            ShownOnQuotation: rows.Count(b => b.IsActive && b.ShowOnQuotation),
            ShownOnInvoice: rows.Count(b => b.IsActive && b.ShowOnInvoice)
        );

        var items = rows.Select(MapToDto).ToList();
        return new BankAccountListResponseDto(summary, items);
    }

    public async Task<BankAccountItemDto> CreateAsync(
        UpsertBankAccountRequest req,
        CancellationToken ct = default)
    {
        var entity = new BankAccount
        {
            BankName = req.BankName.Trim().ToUpperInvariant(),
            AccountNumber = req.AccountNumber.Trim(),
            AccountHolder = req.AccountHolder.Trim().ToUpperInvariant(),
            ShowOnQuotation = req.ShowOnQuotation,
            ShowOnInvoice = req.ShowOnInvoice,
            SortOrder = req.SortOrder,
            IsActive = req.IsActive
        };

        db.BankAccounts.Add(entity);
        await db.SaveChangesAsync(ct);

        return MapToDto(entity);
    }

    public async Task<BankAccountItemDto?> UpdateAsync(
        long id,
        UpsertBankAccountRequest req,
        CancellationToken ct = default)
    {
        var entity = await db.BankAccounts.FirstOrDefaultAsync(b => b.Id == id, ct);
        if (entity is null) return null;

        entity.BankName = req.BankName.Trim().ToUpperInvariant();
        entity.AccountNumber = req.AccountNumber.Trim();
        entity.AccountHolder = req.AccountHolder.Trim().ToUpperInvariant();
        entity.ShowOnQuotation = req.ShowOnQuotation;
        entity.ShowOnInvoice = req.ShowOnInvoice;
        entity.SortOrder = req.SortOrder;
        entity.IsActive = req.IsActive;

        await db.SaveChangesAsync(ct);
        return MapToDto(entity);
    }

    public async Task<bool> ArchiveAsync(long id, CancellationToken ct = default)
    {
        var entity = await db.BankAccounts.FirstOrDefaultAsync(b => b.Id == id, ct);
        if (entity is null) return false;

        entity.DeletedAt = DateTime.UtcNow;
        entity.IsActive = false;
        await db.SaveChangesAsync(ct);
        return true;
    }

    private static BankAccountItemDto MapToDto(BankAccount b) => new(
        b.Id, b.BankName, b.AccountNumber, b.AccountHolder,
        b.ShowOnQuotation, b.ShowOnInvoice, b.SortOrder, b.IsActive, b.UpdatedAt
    );
}

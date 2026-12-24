using Microsoft.EntityFrameworkCore;
using TripatraErp.Api.Modules.MasterData.Dtos;
using TripatraErp.Api.Modules.MasterData.Entities;
using TripatraErp.Api.Shared.Data;

namespace TripatraErp.Api.Modules.MasterData.Services;

public sealed class CompanySettingService(AppDbContext db)
{
    public async Task<CompanySettingDto> GetAsync(CancellationToken ct = default)
    {
        var entity = await db.CompanySettings.AsNoTracking().FirstOrDefaultAsync(ct);

        if (entity is null)
        {
            return new CompanySettingDto(
                0,
                "PT. TRIPATRA ENERGI SANJAYA",
                "POOL KONSUMEN & TRANSPORTIR",
                "JL. JERAMBAH GANTUNG, RT 003 RW 001, GABEK, PANGKALPINANG 33146",
                "Pangkalpinang",
                "43.671.347.3-304.000",
                "0812 7422 4689",
                "0823 7661 1998",
                "0813 6815 8859",
                "ULFIN SANJAYA, S.H.",
                "DIREKTUR",
                11.00m,
                DateTime.UtcNow
            );
        }

        return MapToDto(entity);
    }

    public async Task<CompanySettingDto> UpdateAsync(
        UpdateCompanySettingRequest req,
        CancellationToken ct = default)
    {
        var entity = await db.CompanySettings.FirstOrDefaultAsync(ct);
        var now = DateTime.UtcNow;

        if (entity is null)
        {
            entity = new CompanySetting { CreatedAt = now };
            db.CompanySettings.Add(entity);
        }

        entity.CompanyName = req.CompanyName.Trim().ToUpperInvariant();
        entity.Tagline = CleanOptional(req.Tagline)?.ToUpperInvariant();
        entity.Address = req.Address.Trim();
        entity.City = req.City.Trim();
        entity.Npwp = req.Npwp.Trim();
        entity.PhonePrimary = req.PhonePrimary.Trim();
        entity.PhoneSecondary = CleanOptional(req.PhoneSecondary);
        entity.ComplaintPhone = CleanOptional(req.ComplaintPhone);
        entity.DirectorName = req.DirectorName.Trim().ToUpperInvariant();
        entity.DirectorTitle = req.DirectorTitle.Trim().ToUpperInvariant();
        entity.DefaultPpnRate = Math.Round(req.DefaultPpnRate, 2, MidpointRounding.AwayFromZero);
        entity.UpdatedAt = now;

        await db.SaveChangesAsync(ct);
        return MapToDto(entity);
    }

    private static string? CleanOptional(string? value)
        => string.IsNullOrWhiteSpace(value) ? null : value.Trim();

    private static CompanySettingDto MapToDto(CompanySetting s) => new(
        s.Id, s.CompanyName, s.Tagline, s.Address, s.City, s.Npwp,
        s.PhonePrimary, s.PhoneSecondary, s.ComplaintPhone,
        s.DirectorName, s.DirectorTitle, s.DefaultPpnRate, s.UpdatedAt
    );
}

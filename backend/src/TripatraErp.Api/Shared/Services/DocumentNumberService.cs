using Microsoft.EntityFrameworkCore;
using TripatraErp.Api.Shared.Data;

namespace TripatraErp.Api.Shared.Services;

public sealed class DocumentNumberService(AppDbContext db)
{
    public const string TypeQuotation = "QUOTATION";
    public const string TypeDo = "DO";
    public const string TypeInvoice = "INVOICE";

    private static readonly string[] RomanMonths =
        ["", "I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI", "XII"];

    public async Task<string> GenerateAsync(string docType, DateOnly date, CancellationToken ct = default)
    {
        ValidateType(docType);

        var year = (short)date.Year;
        var month = (short)date.Month;

        if (db.Database.ProviderName?.Contains("Npgsql", StringComparison.OrdinalIgnoreCase) == true)
        {
            var rows = await db.Database.SqlQuery<int>($"""
                INSERT INTO core.document_sequences (doc_type, period_year, period_month, last_number, updated_at)
                VALUES ({docType}, {year}, {month}, 1, NOW())
                ON CONFLICT (doc_type, period_year, period_month)
                DO UPDATE SET last_number = core.document_sequences.last_number + 1, updated_at = NOW()
                RETURNING last_number AS "Value"
                """).ToListAsync(ct);

            return FormatNumber(docType, rows.Single(), date);
        }

        // Fallback non-PostgreSQL (khusus EF Core InMemory untuk automated QA test)
        var seq = await db.DocumentSequences.FirstOrDefaultAsync(
            s => s.DocType == docType && s.PeriodYear == year && s.PeriodMonth == month, ct);

        if (seq is null)
        {
            seq = new DocumentSequence
            {
                DocType = docType,
                PeriodYear = year,
                PeriodMonth = month,
                LastNumber = 1,
                UpdatedAt = DateTime.UtcNow
            };
            db.DocumentSequences.Add(seq);
        }
        else
        {
            seq.LastNumber += 1;
            seq.UpdatedAt = DateTime.UtcNow;
        }

        await db.SaveChangesAsync(ct);
        return FormatNumber(docType, seq.LastNumber, date);
    }

    public async Task<string> PreviewNextAsync(string docType, DateOnly date, CancellationToken ct = default)
    {
        ValidateType(docType);

        var last = await db.DocumentSequences
            .AsNoTracking()
            .Where(s => s.DocType == docType && s.PeriodYear == date.Year && s.PeriodMonth == date.Month)
            .Select(s => (int?)s.LastNumber)
            .FirstOrDefaultAsync(ct) ?? 0;

        return FormatNumber(docType, last + 1, date);
    }

    public static string FormatNumber(string docType, int number, DateOnly date)
    {
        ValidateType(docType);

        var padded = number.ToString().PadLeft(3, '0');
        var roman = RomanMonths[date.Month];

        return docType switch
        {
            TypeQuotation => $"{padded}/TES-SPH/{roman}/{date.Year}",
            TypeDo => $"{padded}/TES-DO/{roman}/{date.Year}",
            TypeInvoice => $"{padded}/INV/TES/{roman}/{date.Year}",
            _ => throw new ArgumentException($"Tipe dokumen tidak valid: {docType}", nameof(docType))
        };
    }

    private static void ValidateType(string docType)
    {
        if (docType is not (TypeQuotation or TypeDo or TypeInvoice))
            throw new ArgumentException($"Tipe dokumen tidak valid: {docType}", nameof(docType));
    }
}

using System.Globalization;
using Microsoft.EntityFrameworkCore;
using TripatraErp.Api.Modules.Reporting.Dtos;
using TripatraErp.Api.Shared.Data;

namespace TripatraErp.Api.Modules.Reporting.Services;

public sealed class DashboardService(AppDbContext db)
{
    private static readonly string[] ShortMonthsId =
        ["", "Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];

    public async Task<CompanyBrandingDto> GetBrandingAsync(CancellationToken ct = default)
    {
        var company = await db.CompanySettings.AsNoTracking().FirstOrDefaultAsync(ct);

        return company is null
            ? new CompanyBrandingDto(
                "PT. TRIPATRA ENERGI SANJAYA",
                "POOL KONSUMEN & TRANSPORTIR",
                "Pangkalpinang, Kepulauan Bangka Belitung",
                "Pangkalpinang",
                "43.671.347.3-304.000",
                11.00m)
            : new CompanyBrandingDto(
                company.CompanyName,
                company.Tagline,
                company.Address,
                company.City,
                company.Npwp,
                company.DefaultPpnRate);
    }

    public async Task<DashboardResponseDto> GetDashboardAsync(
        string? rawMonth,
        int rangeMonths,
        CancellationToken ct = default)
    {
        var validRange = rangeMonths is 6 or 12 ? rangeMonths : 6;
        var selectedMonth = ParseMonthOrDefault(rawMonth);
        var prevMonth = selectedMonth.AddMonths(-1);

        var monthStart = new DateOnly(selectedMonth.Year, selectedMonth.Month, 1);
        var monthEnd = monthStart.AddMonths(1).AddDays(-1);
        var prevStart = new DateOnly(prevMonth.Year, prevMonth.Month, 1);
        var prevEnd = prevStart.AddMonths(1).AddDays(-1);
        var today = DateOnly.FromDateTime(DateTime.UtcNow.AddHours(7)); // WIB

        // 1. KPI Volume DO & Delta
        var monthlyDoQuery = db.DeliveryOrders.AsNoTracking()
            .Where(x => x.SentDate >= monthStart && x.SentDate <= monthEnd && x.Status != "cancelled");

        var monthlyLiters = await monthlyDoQuery.SumAsync(x => (decimal?)x.QtyLiter, ct) ?? 0m;
        var monthlyDoCount = await monthlyDoQuery.CountAsync(ct);

        var prevLiters = await db.DeliveryOrders.AsNoTracking()
            .Where(x => x.SentDate >= prevStart && x.SentDate <= prevEnd && x.Status != "cancelled")
            .SumAsync(x => (decimal?)x.QtyLiter, ct) ?? 0m;

        // 2. KPI Omzet Invoice, PPN, Piutang & Collection Rate
        var monthlyInvQuery = db.Invoices.AsNoTracking()
            .Where(x => x.InvoiceDate >= monthStart && x.InvoiceDate <= monthEnd && x.PaymentStatus != "void");

        var monthlyDpp = await monthlyInvQuery.SumAsync(x => (decimal?)x.DppAmount, ct) ?? 0m;
        var monthlyPpn = await monthlyInvQuery.SumAsync(x => (decimal?)x.PpnAmount, ct) ?? 0m;
        var monthlyRevenue = await monthlyInvQuery.SumAsync(x => (decimal?)x.TotalAmount, ct) ?? 0m;
        var monthlyInvCount = await monthlyInvQuery.CountAsync(ct);

        var prevRevenue = await db.Invoices.AsNoTracking()
            .Where(x => x.InvoiceDate >= prevStart && x.InvoiceDate <= prevEnd && x.PaymentStatus != "void")
            .SumAsync(x => (decimal?)x.TotalAmount, ct) ?? 0m;

        var unpaidQuery = db.Invoices.AsNoTracking()
            .Where(x => x.PaymentStatus == "unpaid" || x.PaymentStatus == "partial");

        var unpaidReceivables = await unpaidQuery.SumAsync(x => (decimal?)(x.TotalAmount - x.PaidAmount), ct) ?? 0m;
        var unpaidCount = await unpaidQuery.CountAsync(ct);
        var overdueCount = await unpaidQuery.CountAsync(x => x.DueDate < today, ct);

        var activeInvQuery = db.Invoices.AsNoTracking()
            .Where(x => x.PaymentStatus != "void");

        var totalBilled = await activeInvQuery.SumAsync(x => (decimal?)x.TotalAmount, ct) ?? 0m;
        var totalCollected = await activeInvQuery.SumAsync(x => (decimal?)x.PaidAmount, ct) ?? 0m;
        var collectionRate = totalBilled > 0m
            ? Math.Round((totalCollected / totalBilled) * 100m, 1, MidpointRounding.AwayFromZero)
            : 0m;

        var kpi = new DashboardKpiDto(
            monthlyLiters,
            monthlyDoCount,
            CalcDelta(monthlyLiters, prevLiters),
            monthlyRevenue,
            monthlyDpp,
            monthlyPpn,
            monthlyInvCount,
            CalcDelta(monthlyRevenue, prevRevenue),
            unpaidReceivables,
            unpaidCount,
            overdueCount,
            collectionRate,
            totalCollected,
            totalBilled);

        // 3. Pipeline 4 Tahap
        var pipeline = new DashboardPipelineDto(
            await db.Quotations.AsNoTracking().CountAsync(x => x.Status == "draft" || x.Status == "sent" || x.Status == "approved", ct),
            await db.Quotations.AsNoTracking().CountAsync(x => x.Status == "draft" || x.Status == "sent", ct),
            await db.DeliveryOrders.AsNoTracking().CountAsync(x => x.Status != "cancelled", ct),
            await db.DeliveryOrders.AsNoTracking().CountAsync(x => x.Status == "dispatched", ct),
            await db.Invoices.AsNoTracking().CountAsync(x => x.PaymentStatus != "void", ct),
            unpaidCount,
            await db.Invoices.AsNoTracking().CountAsync(x => x.PaymentStatus == "paid", ct));

        // 4. Tren Grafik 6 / 12 Bulan
        var rangeStart = monthStart.AddMonths(-(validRange - 1));

        var doMonthly = await db.DeliveryOrders.AsNoTracking()
            .Where(x => x.SentDate >= rangeStart && x.SentDate <= monthEnd && x.Status != "cancelled")
            .GroupBy(x => new { x.SentDate.Year, x.SentDate.Month })
            .Select(g => new { g.Key.Year, g.Key.Month, Liters = g.Sum(x => x.QtyLiter) })
            .ToListAsync(ct);

        var invMonthly = await db.Invoices.AsNoTracking()
            .Where(x => x.InvoiceDate >= rangeStart && x.InvoiceDate <= monthEnd && x.PaymentStatus != "void")
            .GroupBy(x => new { x.InvoiceDate.Year, x.InvoiceDate.Month })
            .Select(g => new { g.Key.Year, g.Key.Month, Revenue = g.Sum(x => x.TotalAmount) })
            .ToListAsync(ct);

        var doMap = doMonthly.ToDictionary(x => $"{x.Year:D4}-{x.Month:D2}", x => x.Liters);
        var invMap = invMonthly.ToDictionary(x => $"{x.Year:D4}-{x.Month:D2}", x => x.Revenue);

        var trendSeries = new List<MonthlyTrendPointDto>(validRange);
        for (var i = validRange - 1; i >= 0; i--)
        {
            var cursor = monthStart.AddMonths(-i);
            var key = $"{cursor.Year:D4}-{cursor.Month:D2}";
            var liters = doMap.GetValueOrDefault(key, 0m);
            var rev = invMap.GetValueOrDefault(key, 0m);

            trendSeries.Add(new MonthlyTrendPointDto(
                key,
                $"{ShortMonthsId[cursor.Month]} {cursor.Year}",
                liters,
                Math.Round(rev / 1_000_000m, 2, MidpointRounding.AwayFromZero),
                rev));
        }

        // 5. Insight Bars
        var doByPay = await db.DeliveryOrders.AsNoTracking()
            .Where(x => x.Status != "cancelled")
            .GroupBy(x => x.PaymentType)
            .Select(g => new { Type = g.Key, Liters = g.Sum(x => x.QtyLiter) })
            .ToDictionaryAsync(x => x.Type, x => x.Liters, ct);

        var tunaiLiters = doByPay.GetValueOrDefault("TUNAI", 0m);
        var tempoLiters = doByPay.GetValueOrDefault("TEMPO", 0m);
        var allDoLiters = tunaiLiters + tempoLiters;

        var invByStatus = await db.Invoices.AsNoTracking()
            .Where(x => x.PaymentStatus != "void")
            .GroupBy(x => x.PaymentStatus)
            .Select(g => new { Status = g.Key, Count = g.Count() })
            .ToDictionaryAsync(x => x.Status, x => x.Count, ct);

        var invPaid = invByStatus.GetValueOrDefault("paid", 0);
        var invPartial = invByStatus.GetValueOrDefault("partial", 0);
        var invUnpaid = invByStatus.GetValueOrDefault("unpaid", 0);
        var invAll = invPaid + invPartial + invUnpaid;

        var quotByStatus = await db.Quotations.AsNoTracking()
            .GroupBy(x => x.Status)
            .Select(g => new { Status = g.Key, Count = g.Count() })
            .ToDictionaryAsync(x => x.Status, x => x.Count, ct);

        var quotApproved = quotByStatus.GetValueOrDefault("approved", 0);
        var quotPending = quotByStatus.GetValueOrDefault("draft", 0) + quotByStatus.GetValueOrDefault("sent", 0);
        var quotAll = quotByStatus.Values.Sum();

        var insights = new DashboardInsightsDto(
            Pct(tunaiLiters, allDoLiters),
            Pct(tempoLiters, allDoLiters),
            tunaiLiters,
            tempoLiters,
            invPaid,
            invPartial,
            invUnpaid,
            invAll,
            Pct(invPaid, invAll),
            Pct(invPartial, invAll),
            Pct(invUnpaid, invAll),
            quotApproved,
            quotPending,
            quotAll,
            Pct(quotApproved, quotAll),
            Pct(quotPending, quotAll));

        // 6. Top 5 Customer berdasarkan akumulasi liter DO
        var customerVolumes = await db.DeliveryOrders.AsNoTracking()
            .Where(x => x.Status != "cancelled")
            .GroupBy(x => x.CustomerId)
            .Select(g => new { CustomerId = g.Key, Liters = g.Sum(x => x.QtyLiter), DoCount = g.Count() })
            .ToDictionaryAsync(x => x.CustomerId, ct);

        var activeCustomers = await db.Customers.AsNoTracking()
            .Where(x => x.IsActive)
            .Select(x => new { x.Id, x.Code, x.Name, x.DefaultPaymentTerm })
            .ToListAsync(ct);

        var topCustomers = activeCustomers
            .Select(c =>
            {
                var vol = customerVolumes.GetValueOrDefault(c.Id);
                return new TopCustomerDto(c.Id, c.Code, c.Name, c.DefaultPaymentTerm, vol?.Liters ?? 0m, vol?.DoCount ?? 0);
            })
            .OrderByDescending(c => c.TotalLiter)
            .ThenBy(c => c.Name)
            .Take(5)
            .ToList();

        // 7. Riwayat Harga Solar Industri (tarik mentah dari SQL, lalu format tanggal di memori C#)
        var rawFuelHistory = await db.FuelPriceHistories.AsNoTracking()
            .OrderByDescending(x => x.EffectiveDate)
            .Take(12)
            .OrderBy(x => x.EffectiveDate)
            .Select(x => new { x.EffectiveDate, x.PriceInclTax, x.PpnRate })
            .ToListAsync(ct);

        var fuelHistory = rawFuelHistory
            .Select(x => new FuelPricePointDto(
                x.EffectiveDate,
                FormatShortDateId(x.EffectiveDate),
                x.PriceInclTax,
                x.PpnRate))
            .ToList();

        var defaultPrice = await db.Products.AsNoTracking()
            .Where(x => x.Code == "SOLAR-IND")
            .Select(x => (decimal?)x.DefaultPrice)
            .FirstOrDefaultAsync(ct) ?? 0m;

        var latestFuelPrice = fuelHistory.LastOrDefault()
            ?? new FuelPricePointDto(today, FormatShortDateId(today), defaultPrice, 11.00m);

        // 8. 5 DO Terbaru & 5 Invoice Terbaru
        var recentDos = await db.DeliveryOrders.AsNoTracking()
            .OrderByDescending(x => x.SentDate)
            .ThenByDescending(x => x.Id)
            .Take(5)
            .Select(x => new RecentDoDto(
                x.Id, x.DoNo, x.CustomerNameSnapshot, x.PlateNumberSnapshot,
                x.DriverNameSnapshot, x.QtyLiter, x.PaymentType, x.Status, x.SentDate))
            .ToListAsync(ct);

        var recentInvoices = await db.Invoices.AsNoTracking()
            .Where(x => x.PaymentStatus != "void")
            .OrderByDescending(x => x.InvoiceDate)
            .ThenByDescending(x => x.Id)
            .Take(5)
            .Select(x => new RecentInvoiceDto(
                x.Id, x.InvoiceNo, x.CustomerNameSnapshot, x.TotalAmount,
                x.PaidAmount, x.PaymentStatus, x.InvoiceDate, x.DueDate))
            .ToListAsync(ct);

        // 9. Master Snapshot & Company Branding
        var masterCounts = new MasterSnapshotDto(
            await db.Customers.AsNoTracking().CountAsync(x => x.IsActive, ct),
            await db.Vehicles.AsNoTracking().CountAsync(x => x.IsActive, ct),
            await db.Drivers.AsNoTracking().CountAsync(x => x.IsActive, ct),
            await db.BankAccounts.AsNoTracking().CountAsync(x => x.IsActive, ct));

        var company = await GetBrandingAsync(ct);

        return new DashboardResponseDto(
            $"{monthStart.Year:D4}-{monthStart.Month:D2}",
            validRange,
            company,
            kpi,
            pipeline,
            trendSeries,
            insights,
            topCustomers,
            latestFuelPrice,
            fuelHistory,
            recentDos,
            recentInvoices,
            masterCounts);
    }

    private static DateOnly ParseMonthOrDefault(string? rawMonth)
    {
        if (!string.IsNullOrWhiteSpace(rawMonth)
            && DateOnly.TryParseExact(rawMonth + "-01", "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out var parsed))
        {
            return parsed;
        }

        var now = DateTime.UtcNow.AddHours(7);
        return new DateOnly(now.Year, now.Month, 1);
    }

    private static string FormatShortDateId(DateOnly date)
        => $"{date.Day:D2} {ShortMonthsId[date.Month]} {date.Year % 100:D2}";

    private static DeltaDto CalcDelta(decimal current, decimal previous)
    {
        if (previous <= 0m)
        {
            return current > 0m
                ? new DeltaDto(100m, "up", "+100%")
                : new DeltaDto(0m, "flat", "0%");
        }

        var pct = Math.Round(((current - previous) / previous) * 100m, 1, MidpointRounding.AwayFromZero);
        var dir = pct > 0m ? "up" : pct < 0m ? "down" : "flat";
        var prefix = pct > 0m ? "+" : string.Empty;
        var formatted = pct.ToString("0.0", CultureInfo.InvariantCulture).Replace('.', ',');

        return new DeltaDto(pct, dir, $"{prefix}{formatted}%");
    }

    private static decimal Pct(decimal part, decimal total)
        => total <= 0m ? 0m : Math.Round((part / total) * 100m, 1, MidpointRounding.AwayFromZero);
}

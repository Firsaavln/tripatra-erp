namespace TripatraErp.Api.Modules.Reporting.Dtos;

public sealed record DeltaDto(
    decimal Percent,
    string Direction, // up | down | flat
    string Label
);

public sealed record DashboardKpiDto(
    decimal MonthlyLiters,
    int MonthlyDoCount,
    DeltaDto LitersDelta,
    decimal MonthlyRevenue,
    decimal MonthlyDpp,
    decimal MonthlyPpn,
    int MonthlyInvoiceCount,
    DeltaDto RevenueDelta,
    decimal UnpaidReceivables,
    int UnpaidInvoiceCount,
    int OverdueInvoiceCount,
    decimal CollectionRate,
    decimal TotalCollected,
    decimal TotalBilled
);

public sealed record DashboardPipelineDto(
    int QuotationsTotal,
    int QuotationsPending,
    int DoTotal,
    int DoInTransit,
    int InvoicesTotal,
    int InvoicesUnpaid,
    int InvoicesPaid
);

public sealed record MonthlyTrendPointDto(
    string MonthKey,      // "2026-12"
    string Label,         // "Des 2026"
    decimal Liters,
    decimal RevenueJuta,  // dalam Juta Rupiah agar sumbu grafik bersih
    decimal RevenueExact
);

public sealed record DashboardInsightsDto(
    decimal DoTunaiPct,
    decimal DoTempoPct,
    decimal DoTunaiLiters,
    decimal DoTempoLiters,
    int InvPaidCount,
    int InvPartialCount,
    int InvUnpaidCount,
    int InvAllCount,
    decimal InvPaidPct,
    decimal InvPartialPct,
    decimal InvUnpaidPct,
    int QuotApprovedCount,
    int QuotPendingCount,
    int QuotAllCount,
    decimal QuotApprovedPct,
    decimal QuotPendingPct
);

public sealed record TopCustomerDto(
    long Id,
    string Code,
    string Name,
    string DefaultPaymentTerm,
    decimal TotalLiter,
    int DoCount
);

public sealed record FuelPricePointDto(
    DateOnly EffectiveDate,
    string Label,
    decimal PriceInclTax,
    decimal PpnRate
);

public sealed record RecentDoDto(
    long Id,
    string DoNo,
    string CustomerName,
    string PlateNumber,
    string DriverName,
    decimal QtyLiter,
    string PaymentType,
    string Status,
    DateOnly SentDate
);

public sealed record RecentInvoiceDto(
    long Id,
    string InvoiceNo,
    string CustomerName,
    decimal TotalAmount,
    decimal PaidAmount,
    string PaymentStatus,
    DateOnly InvoiceDate,
    DateOnly DueDate
);

public sealed record MasterSnapshotDto(
    int Customers,
    int Vehicles,
    int Drivers,
    int BankAccounts
);

public sealed record CompanyBrandingDto(
    string CompanyName,
    string? Tagline,
    string Address,
    string City,
    string Npwp,
    decimal DefaultPpnRate
);

public sealed record DashboardResponseDto(
    string SelectedMonth,
    int RangeMonths,
    CompanyBrandingDto Company,
    DashboardKpiDto Kpi,
    DashboardPipelineDto Pipeline,
    IReadOnlyList<MonthlyTrendPointDto> TrendSeries,
    DashboardInsightsDto Insights,
    IReadOnlyList<TopCustomerDto> TopCustomers,
    FuelPricePointDto LatestFuelPrice,
    IReadOnlyList<FuelPricePointDto> FuelPriceSeries,
    IReadOnlyList<RecentDoDto> RecentDos,
    IReadOnlyList<RecentInvoiceDto> RecentInvoices,
    MasterSnapshotDto MasterCounts
);

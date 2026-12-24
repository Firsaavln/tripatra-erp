namespace TripatraErp.Api.Modules.Reporting.Dtos;

public sealed record InvoiceReportSummaryDto(
    int TotalInvoices,
    decimal TotalLiters,
    decimal TotalDpp,
    decimal TotalPpn,
    decimal TotalAmount,
    decimal TotalPaid,
    decimal TotalOutstanding
);

public sealed record InvoiceReportRowDto(
    long Id,
    string InvoiceNo,
    DateOnly InvoiceDate,
    DateOnly DueDate,
    string? PoNo,
    string CustomerName,
    string? CustomerNpwp,
    decimal TotalLiters,
    string TaxMode,
    decimal PpnRate,
    decimal DppAmount,
    decimal PpnAmount,
    decimal TotalAmount,
    decimal PaidAmount,
    decimal RemainingAmount,
    string PaymentStatus,
    bool IsOverdue,
    int DaysOverdue
);

public sealed record InvoiceReportResponseDto(
    DateOnly From,
    DateOnly To,
    InvoiceReportSummaryDto Summary,
    IReadOnlyList<InvoiceReportRowDto> Rows
);

public sealed record CashflowBankBreakdownDto(
    long? BankAccountId,
    string BankLabel,
    int TransactionCount,
    decimal TotalAmount
);

public sealed record CashflowReportSummaryDto(
    int TotalTransactions,
    decimal TotalCashIn,
    int UniqueInvoicesPaid,
    IReadOnlyList<CashflowBankBreakdownDto> ByBank
);

public sealed record CashflowReportRowDto(
    long PaymentId,
    DateOnly PaymentDate,
    string InvoiceNo,
    string CustomerName,
    string BankLabel,
    string? ReferenceNo,
    decimal Amount,
    string? Notes
);

public sealed record CashflowReportResponseDto(
    DateOnly From,
    DateOnly To,
    CashflowReportSummaryDto Summary,
    IReadOnlyList<CashflowReportRowDto> Rows
);

public sealed record DeliveryOrderReportSummaryDto(
    int TotalDos,
    decimal TotalLiters,
    int TunaiCount,
    decimal TunaiLiters,
    int TempoCount,
    decimal TempoLiters,
    int DeliveredCount,
    int DispatchedCount,
    int UnbilledDeliveredCount
);

public sealed record DeliveryOrderReportRowDto(
    long Id,
    string DoNo,
    string PoNo,
    DateOnly SentDate,
    DateOnly? ReceivedDate,
    string? ReceiverName,
    string CustomerName,
    string FuelType,
    string PlateNumber,
    string DriverName,
    decimal QtyLiter,
    string? TankHeight,
    string? TopSeal,
    string? BottomSeal,
    string PaymentType,
    string Status,
    bool IsBilled
);

public sealed record DeliveryOrderReportResponseDto(
    DateOnly From,
    DateOnly To,
    DeliveryOrderReportSummaryDto Summary,
    IReadOnlyList<DeliveryOrderReportRowDto> Rows
);

public sealed record ArAgingSummaryDto(
    int TotalInvoices,
    decimal TotalOutstanding,
    decimal CurrentAmount,
    decimal Bucket1To30,
    decimal Bucket31To60,
    decimal BucketOver60
);

public sealed record ArAgingRowDto(
    long InvoiceId,
    string InvoiceNo,
    string CustomerName,
    DateOnly InvoiceDate,
    DateOnly DueDate,
    decimal TotalAmount,
    decimal PaidAmount,
    decimal RemainingAmount,
    int DaysOverdue,
    string AgingBucket,
    string PaymentStatus
);

public sealed record ArAgingReportResponseDto(
    DateOnly AsOfDate,
    ArAgingSummaryDto Summary,
    IReadOnlyList<ArAgingRowDto> Rows
);

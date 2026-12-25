using System.ComponentModel.DataAnnotations;
using TripatraErp.Api.Modules.MasterData.Dtos;
using TripatraErp.Api.Shared.Common;

namespace TripatraErp.Api.Modules.Billing.Dtos;

public sealed record InvoiceSummaryDto(
    int TotalInvoices,
    int UnpaidOrPartialCount,
    int OverdueCount,
    decimal TotalBilledAmount,
    decimal TotalPaidAmount,
    decimal TotalOutstandingAmount
);

public sealed record InvoiceItemDto(
    long Id,
    long? DeliveryOrderId,
    string? DeliveryOrderNo,
    long ProductId,
    string DescriptionSnapshot,
    decimal QtyLiter,
    decimal UnitPriceDpp,
    decimal InputPricePreview,
    decimal LineDppAmount
);

public sealed record InvoicePaymentDto(
    long Id,
    long InvoiceId,
    long? BankAccountId,
    string? BankName,
    string? BankAccountNumber,
    DateOnly PaymentDate,
    decimal Amount,
    string? ReferenceNo,
    string? Notes,
    DateTime CreatedAt
);

public sealed record InvoiceListItemDto(
    long Id,
    string InvoiceNo,
    string? PoNo,
    long? QuotationId,
    long CustomerId,
    string CustomerNameSnapshot,
    DateOnly InvoiceDate,
    DateOnly DueDate,
    string TaxMode,
    decimal PpnRate,
    decimal DppAmount,
    decimal PpnAmount,
    decimal TotalAmount,
    decimal PaidAmount,
    decimal RemainingAmount,
    string PaymentStatus,
    bool IsOverdue,
    int DaysOverdue,
    int ItemCount,
    decimal TotalLiters,
    DateTime UpdatedAt
);

public sealed record InvoiceDetailDto(
    long Id,
    string InvoiceNo,
    string? PoNo,
    long? QuotationId,
    string? QuotationNo,
    long CustomerId,
    string CustomerNameSnapshot,
    string CustomerAddressSnapshot,
    string? CustomerNpwpSnapshot,
    DateOnly InvoiceDate,
    DateOnly DueDate,
    string PaymentMethod,
    string TaxMode,
    decimal PpnRate,
    decimal DppAmount,
    decimal PpnAmount,
    decimal TotalAmount,
    decimal PaidAmount,
    decimal RemainingAmount,
    string AmountInWords,
    string PaymentStatus,
    bool IsOverdue,
    int DaysOverdue,
    string? Notes,
    DateTime CreatedAt,
    DateTime UpdatedAt,
    IReadOnlyList<InvoiceItemDto> Items,
    IReadOnlyList<InvoicePaymentDto> Payments
);

public sealed record InvoiceListResponseDto(
    InvoiceSummaryDto Summary,
    PagedResultDto<InvoiceListItemDto> Data
);

public sealed record InvoiceCustomerOptionDto(
    long Id,
    string Code,
    string Name,
    string Address,
    string? Npwp,
    string DefaultPaymentTerm,
    int DefaultTempoDays
);

public sealed record InvoiceProductOptionDto(
    long Id,
    string Code,
    string Name,
    string Unit,
    decimal DefaultPrice,
    bool IsTaxable
);

public sealed record UnbilledDeliveryOrderOptionDto(
    long Id,
    string DoNo,
    string PoNo,
    DateOnly SentDate,
    long CustomerId,
    long? QuotationId,
    long ProductId,
    string FuelTypeSnapshot,
    string PlateNumberSnapshot,
    decimal QtyLiter,
    decimal SuggestedUnitPrice,
    string PaymentType,
    string Status
);

public sealed record InvoiceFormOptionsDto(
    string NextInvoiceNoPreview,
    decimal DefaultPpnRate,
    IReadOnlyList<InvoiceCustomerOptionDto> Customers,
    IReadOnlyList<InvoiceProductOptionDto> Products,
    IReadOnlyList<UnbilledDeliveryOrderOptionDto> UnbilledDeliveryOrders,
    IReadOnlyList<BankAccountItemDto> BankAccounts
);

public sealed record InvoicePrintDto(
    InvoiceDetailDto Invoice,
    CompanySettingDto Company,
    IReadOnlyList<BankAccountItemDto> BankAccounts
);

public sealed record UpsertInvoiceItemRequest(
    long? DeliveryOrderId,
    [Range(1, long.MaxValue)] long ProductId,
    [Required, MaxLength(250)] string DescriptionSnapshot,
    [Range(0.01, 10_000_000)] decimal QtyLiter,
    [Range(0.01, 999_999_999)] decimal InputPrice
);

public sealed record UpsertInvoiceRequest(
    [Required] DateOnly InvoiceDate,
    [Required] DateOnly DueDate,
    [Range(1, long.MaxValue)] long CustomerId,
    long? QuotationId,
    [MaxLength(80)] string? PoNo,
    [Required, MaxLength(120)] string PaymentMethod,
    [Required] string TaxMode,
    [Range(0, 100)] decimal PpnRate,
    [MaxLength(1000)] string? Notes,
    [Required, MinLength(1)] IReadOnlyList<UpsertInvoiceItemRequest> Items
);

public sealed record CreateInvoicePaymentRequest(
    long? BankAccountId,
    [Required] DateOnly PaymentDate,
    [Range(0.01, 999_999_999_999)] decimal Amount,
    [MaxLength(100)] string? ReferenceNo,
    [MaxLength(500)] string? Notes
);

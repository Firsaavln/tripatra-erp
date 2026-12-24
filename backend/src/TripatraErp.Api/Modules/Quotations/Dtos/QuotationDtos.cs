using System.ComponentModel.DataAnnotations;
using TripatraErp.Api.Modules.MasterData.Dtos;
using TripatraErp.Api.Shared.Common;

namespace TripatraErp.Api.Modules.Quotations.Dtos;

public sealed record QuotationSummaryDto(
    int Total,
    int Draft,
    int Sent,
    int Approved,
    int Closed
);

public sealed record QuotationItemDto(
    long Id,
    long ProductId,
    string ItemNameSnapshot,
    decimal PricePerLiter,
    decimal PpnRate,
    bool IsTaxInclusive,
    string PaymentTerm,
    int TempoDays
);

public sealed record QuotationListItemDto(
    long Id,
    string QuotationNo,
    DateOnly QuotationDate,
    DateOnly? ValidUntil,
    long CustomerId,
    string CustomerNameSnapshot,
    string RecipientTitleSnapshot,
    string Subject,
    string RegionNote,
    int MinOrderLiter,
    int LeadTimeDays,
    string Status,
    int ItemCount,
    decimal PrimaryPricePerLiter,
    string PrimaryItemName,
    DateTime UpdatedAt
);

public sealed record QuotationDetailDto(
    long Id,
    string QuotationNo,
    DateOnly QuotationDate,
    DateOnly? ValidUntil,
    long CustomerId,
    string CustomerNameSnapshot,
    string RecipientTitleSnapshot,
    string? CustomerAddressSnapshot,
    string Subject,
    string RegionNote,
    int MinOrderLiter,
    int LeadTimeDays,
    string? TermsNotes,
    string Status,
    DateTime CreatedAt,
    DateTime UpdatedAt,
    IReadOnlyList<QuotationItemDto> Items
);

public sealed record QuotationListResponseDto(
    QuotationSummaryDto Summary,
    PagedResultDto<QuotationListItemDto> Data
);

public sealed record QuotationCustomerOptionDto(
    long Id,
    string Code,
    string Name,
    string PicTitle,
    string Address,
    string DefaultPaymentTerm,
    int DefaultTempoDays
);

public sealed record QuotationProductOptionDto(
    long Id,
    string Code,
    string Name,
    string Unit,
    decimal DefaultPrice,
    bool IsTaxable
);

public sealed record QuotationFormOptionsDto(
    string NextQuotationNoPreview,
    decimal DefaultPpnRate,
    IReadOnlyList<QuotationCustomerOptionDto> Customers,
    IReadOnlyList<QuotationProductOptionDto> Products
);

public sealed record QuotationPrintDto(
    QuotationDetailDto Quotation,
    CompanySettingDto Company,
    IReadOnlyList<BankAccountItemDto> BankAccounts
);

public sealed record UpsertQuotationItemRequest(
    [Range(1, long.MaxValue)] long ProductId,
    [Range(1, 999_999_999)] decimal PricePerLiter,
    [Range(0, 100)] decimal PpnRate,
    bool IsTaxInclusive,
    [Required] string PaymentTerm,
    [Range(0, 365)] int TempoDays
);

public sealed record UpsertQuotationRequest(
    [Required] DateOnly QuotationDate,
    DateOnly? ValidUntil,
    [Range(1, long.MaxValue)] long CustomerId,
    [Required, MaxLength(200)] string Subject,
    [Required, MaxLength(120)] string RegionNote,
    [Range(100, 1_000_000)] int MinOrderLiter,
    [Range(0, 60)] int LeadTimeDays,
    [MaxLength(2000)] string? TermsNotes,
    [Required, MinLength(1)] IReadOnlyList<UpsertQuotationItemRequest> Items
);

public sealed record UpdateQuotationStatusRequest(
    [Required] string Status
);

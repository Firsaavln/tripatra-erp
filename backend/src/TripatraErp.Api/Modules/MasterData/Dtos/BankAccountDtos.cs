using System.ComponentModel.DataAnnotations;

namespace TripatraErp.Api.Modules.MasterData.Dtos;

public sealed record BankAccountSummaryDto(
    int Total,
    int Active,
    int ShownOnQuotation,
    int ShownOnInvoice
);

public sealed record BankAccountItemDto(
    long Id,
    string BankName,
    string AccountNumber,
    string AccountHolder,
    bool ShowOnQuotation,
    bool ShowOnInvoice,
    int SortOrder,
    bool IsActive,
    DateTime UpdatedAt
);

public sealed record BankAccountListResponseDto(
    BankAccountSummaryDto Summary,
    IReadOnlyList<BankAccountItemDto> Items
);

public sealed record UpsertBankAccountRequest(
    [Required, MaxLength(50)] string BankName,
    [Required, MaxLength(50)] string AccountNumber,
    [Required, MaxLength(120)] string AccountHolder,
    bool ShowOnQuotation,
    bool ShowOnInvoice,
    [Range(0, 999)] int SortOrder,
    bool IsActive
);

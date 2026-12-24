using System.ComponentModel.DataAnnotations;
using TripatraErp.Api.Shared.Common;

namespace TripatraErp.Api.Modules.MasterData.Dtos;

public sealed record CustomerSummaryDto(
    int Total,
    int Active,
    int Cod,
    int Tempo
);

public sealed record CustomerItemDto(
    long Id,
    string Code,
    string Name,
    string PicTitle,
    string? PicName,
    string Address,
    string? Npwp,
    string? Phone,
    string? Email,
    string DefaultPaymentTerm,
    int DefaultTempoDays,
    bool IsActive,
    int QuotationsCount,
    int DeliveryOrdersCount,
    int InvoicesCount,
    DateTime UpdatedAt
);

public sealed record CustomerListResponseDto(
    CustomerSummaryDto Summary,
    PagedResultDto<CustomerItemDto> Data
);

public sealed record NextCodeResponseDto(string Code);

public sealed record UpsertCustomerRequest(
    [Required, MaxLength(30)] string Code,
    [Required, MaxLength(150)] string Name,
    [Required, MaxLength(80)] string PicTitle,
    [MaxLength(120)] string? PicName,
    [Required, MaxLength(1000)] string Address,
    [MaxLength(40)] string? Npwp,
    [MaxLength(50)] string? Phone,
    [EmailAddress, MaxLength(120)] string? Email,
    [Required] string DefaultPaymentTerm,
    [Range(0, 365)] int DefaultTempoDays,
    bool IsActive
);

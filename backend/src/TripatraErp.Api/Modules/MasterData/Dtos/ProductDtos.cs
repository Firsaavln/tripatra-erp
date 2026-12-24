using System.ComponentModel.DataAnnotations;

namespace TripatraErp.Api.Modules.MasterData.Dtos;

public sealed record ProductSummaryDto(
    int TotalProducts,
    int ActiveProducts,
    decimal LatestSolarPrice,
    DateOnly? LatestEffectiveDate,
    int TotalPriceRevisions
);

public sealed record ProductItemDto(
    long Id,
    string Code,
    string Name,
    string Unit,
    decimal DefaultPrice,
    bool IsTaxable,
    bool IsActive,
    int PriceHistoryCount,
    DateTime UpdatedAt
);

public sealed record FuelPriceHistoryItemDto(
    long Id,
    long ProductId,
    string ProductCode,
    string ProductName,
    DateOnly EffectiveDate,
    decimal PriceInclTax,
    decimal PpnRate,
    decimal EstimatedDpp,
    string? Notes,
    DateTime CreatedAt
);

public sealed record ProductOverviewResponseDto(
    ProductSummaryDto Summary,
    IReadOnlyList<ProductItemDto> Products,
    IReadOnlyList<FuelPriceHistoryItemDto> PriceHistories
);

public sealed record UpsertProductRequest(
    [Required, MaxLength(30)] string Code,
    [Required, MaxLength(120)] string Name,
    [Required, MaxLength(20)] string Unit,
    [Range(0, 999_999_999)] decimal DefaultPrice,
    bool IsTaxable,
    bool IsActive
);

public sealed record CreateFuelPriceRequest(
    [Range(1, long.MaxValue)] long ProductId,
    [Required] DateOnly EffectiveDate,
    [Range(1, 999_999_999)] decimal PriceInclTax,
    [Range(0, 100)] decimal PpnRate,
    [MaxLength(500)] string? Notes
);

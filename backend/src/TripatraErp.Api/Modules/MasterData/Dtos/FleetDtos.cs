using System.ComponentModel.DataAnnotations;

namespace TripatraErp.Api.Modules.MasterData.Dtos;

public sealed record FleetSummaryDto(
    int TotalVehicles,
    int ActiveVehicles,
    decimal TotalCapacityLiter,
    int TotalDrivers,
    int ActiveDrivers
);

public sealed record VehicleItemDto(
    long Id,
    string PlateNumber,
    string VehicleType,
    decimal CapacityLiter,
    bool IsActive,
    int DeliveryOrdersCount,
    DateTime UpdatedAt
);

public sealed record DriverItemDto(
    long Id,
    string Name,
    string? Phone,
    string? LicenseNumber,
    bool IsActive,
    int DeliveryOrdersCount,
    DateTime UpdatedAt
);

public sealed record FleetOverviewResponseDto(
    FleetSummaryDto Summary,
    IReadOnlyList<VehicleItemDto> Vehicles,
    IReadOnlyList<DriverItemDto> Drivers
);

public sealed record UpsertVehicleRequest(
    [Required, MaxLength(30)] string PlateNumber,
    [Required, MaxLength(60)] string VehicleType,
    [Range(1, 500_000)] decimal CapacityLiter,
    bool IsActive
);

public sealed record UpsertDriverRequest(
    [Required, MaxLength(120)] string Name,
    [MaxLength(40)] string? Phone,
    [MaxLength(60)] string? LicenseNumber,
    bool IsActive
);

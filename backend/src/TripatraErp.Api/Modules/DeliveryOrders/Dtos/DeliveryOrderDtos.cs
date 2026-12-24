using System.ComponentModel.DataAnnotations;
using TripatraErp.Api.Modules.MasterData.Dtos;
using TripatraErp.Api.Shared.Common;

namespace TripatraErp.Api.Modules.DeliveryOrders.Dtos;

public sealed record DeliveryOrderSummaryDto(
    int Total,
    int Dispatched,
    int Delivered,
    decimal TotalLitersActive,
    decimal TunaiLiters,
    decimal TempoLiters
);

public sealed record DeliveryOrderItemDto(
    long Id,
    string DoNo,
    string PoNo,
    DateOnly SentDate,
    DateOnly? ReceivedDate,
    string? ReceiverName,
    long? QuotationId,
    string? QuotationNo,
    long CustomerId,
    string CustomerNameSnapshot,
    string CustomerAddressSnapshot,
    string? CustomerNpwpSnapshot,
    long ProductId,
    string FuelTypeSnapshot,
    long VehicleId,
    string VehicleTypeSnapshot,
    string PlateNumberSnapshot,
    long DriverId,
    string DriverNameSnapshot,
    decimal QtyLiter,
    string? TankHeight,
    string? TopSeal,
    string? BottomSeal,
    string PaymentType,
    string Status,
    string? Notes,
    DateTime UpdatedAt
);

public sealed record DeliveryOrderListResponseDto(
    DeliveryOrderSummaryDto Summary,
    PagedResultDto<DeliveryOrderItemDto> Data
);

public sealed record DoQuotationOptionDto(
    long Id,
    string QuotationNo,
    long CustomerId,
    string CustomerName,
    long PrimaryProductId,
    string PrimaryPaymentTerm,
    DateOnly QuotationDate
);

public sealed record DoCustomerOptionDto(
    long Id,
    string Code,
    string Name,
    string Address,
    string? Npwp,
    string DefaultPaymentTerm
);

public sealed record DoProductOptionDto(
    long Id,
    string Code,
    string Name,
    string Unit
);

public sealed record DoVehicleOptionDto(
    long Id,
    string PlateNumber,
    string VehicleType,
    decimal CapacityLiter
);

public sealed record DoDriverOptionDto(
    long Id,
    string Name,
    string? Phone
);

public sealed record DeliveryOrderFormOptionsDto(
    string NextDoNoPreview,
    IReadOnlyList<DoQuotationOptionDto> ApprovedQuotations,
    IReadOnlyList<DoCustomerOptionDto> Customers,
    IReadOnlyList<DoProductOptionDto> Products,
    IReadOnlyList<DoVehicleOptionDto> Vehicles,
    IReadOnlyList<DoDriverOptionDto> Drivers
);

public sealed record DeliveryOrderPrintDto(
    DeliveryOrderItemDto DeliveryOrder,
    CompanySettingDto Company
);

public sealed record UpsertDeliveryOrderRequest(
    [Required] DateOnly SentDate,
    [MaxLength(80)] string? PoNo,
    long? QuotationId,
    [Range(1, long.MaxValue)] long CustomerId,
    [MaxLength(1000)] string? CustomerAddress,
    [Range(1, long.MaxValue)] long ProductId,
    [Range(1, long.MaxValue)] long VehicleId,
    [Range(1, long.MaxValue)] long DriverId,
    [Range(1, 500_000)] decimal QtyLiter,
    [MaxLength(40)] string? TankHeight,
    [MaxLength(60)] string? TopSeal,
    [MaxLength(60)] string? BottomSeal,
    [Required] string PaymentType,
    [MaxLength(1000)] string? Notes
);

public sealed record UpdateDeliveryOrderStatusRequest(
    [Required] string Status,
    DateOnly? ReceivedDate,
    [MaxLength(120)] string? ReceiverName
);

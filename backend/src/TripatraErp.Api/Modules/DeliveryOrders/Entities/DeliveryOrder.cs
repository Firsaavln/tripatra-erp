using TripatraErp.Api.Modules.MasterData.Entities;
using TripatraErp.Api.Modules.Quotations.Entities;
using TripatraErp.Api.Shared.Data;

namespace TripatraErp.Api.Modules.DeliveryOrders.Entities;

public sealed class DeliveryOrder : AuditableEntity
{
    public long Id { get; set; }
    public string DoNo { get; set; } = string.Empty;
    public string PoNo { get; set; } = string.Empty;
    public long? QuotationId { get; set; }
    public Quotation? Quotation { get; set; }
    public long CustomerId { get; set; }
    public Customer Customer { get; set; } = null!;
    public long VehicleId { get; set; }
    public Vehicle Vehicle { get; set; } = null!;
    public long DriverId { get; set; }
    public Driver Driver { get; set; } = null!;
    public long ProductId { get; set; }
    public Product Product { get; set; } = null!;

    public string CustomerNameSnapshot { get; set; } = string.Empty;
    public string CustomerAddressSnapshot { get; set; } = string.Empty;
    public string? CustomerNpwpSnapshot { get; set; }
    public string VehicleTypeSnapshot { get; set; } = "TRUK TANGKI";
    public string PlateNumberSnapshot { get; set; } = string.Empty;
    public string DriverNameSnapshot { get; set; } = string.Empty;
    public string FuelTypeSnapshot { get; set; } = string.Empty;

    public decimal QtyLiter { get; set; }
    public string? TankHeight { get; set; }
    public string? TopSeal { get; set; }
    public string? BottomSeal { get; set; }
    public DateOnly SentDate { get; set; }
    public DateOnly? ReceivedDate { get; set; }
    public string? ReceiverName { get; set; }
    public string PaymentType { get; set; } = "TUNAI"; // TUNAI (Putih) | TEMPO (Merah)
    public string Status { get; set; } = "dispatched"; // draft | dispatched | delivered | cancelled
    public string? Notes { get; set; }
    public long? CreatedBy { get; set; }
}

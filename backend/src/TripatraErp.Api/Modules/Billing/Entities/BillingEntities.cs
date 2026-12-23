using TripatraErp.Api.Modules.DeliveryOrders.Entities;
using TripatraErp.Api.Modules.MasterData.Entities;
using TripatraErp.Api.Modules.Quotations.Entities;
using TripatraErp.Api.Shared.Data;

namespace TripatraErp.Api.Modules.Billing.Entities;

public sealed class Invoice : AuditableEntity
{
    public long Id { get; set; }
    public string InvoiceNo { get; set; } = string.Empty;
    public string? PoNo { get; set; }
    public long? QuotationId { get; set; }
    public Quotation? Quotation { get; set; }
    public long CustomerId { get; set; }
    public Customer Customer { get; set; } = null!;

    public string CustomerNameSnapshot { get; set; } = string.Empty;
    public string CustomerAddressSnapshot { get; set; } = string.Empty;
    public string? CustomerNpwpSnapshot { get; set; }

    public DateOnly InvoiceDate { get; set; }
    public DateOnly DueDate { get; set; }
    public string PaymentMethod { get; set; } = "Cash On Delivery / Transfer Via Bank";
    public string TaxMode { get; set; } = "inclusive"; // inclusive | exclusive
    public decimal PpnRate { get; set; } = 11.00m;

    public decimal DppAmount { get; set; }
    public decimal PpnAmount { get; set; }
    public decimal TotalAmount { get; set; }
    public decimal PaidAmount { get; set; }
    public string AmountInWords { get; set; } = string.Empty;
    public string PaymentStatus { get; set; } = "unpaid"; // unpaid | partial | paid | void
    public string? Notes { get; set; }
    public long? CreatedBy { get; set; }

    public ICollection<InvoiceItem> Items { get; set; } = [];
    public ICollection<InvoicePayment> Payments { get; set; } = [];
}

public sealed class InvoiceItem
{
    public long Id { get; set; }
    public long InvoiceId { get; set; }
    public Invoice Invoice { get; set; } = null!;
    public long? DeliveryOrderId { get; set; }
    public DeliveryOrder? DeliveryOrder { get; set; }
    public long ProductId { get; set; }
    public Product Product { get; set; } = null!;
    public string DescriptionSnapshot { get; set; } = string.Empty;
    public decimal QtyLiter { get; set; }
    public decimal UnitPrice { get; set; }
    public decimal LineDppAmount { get; set; }
}

public sealed class InvoicePayment
{
    public long Id { get; set; }
    public long InvoiceId { get; set; }
    public Invoice Invoice { get; set; } = null!;
    public long? BankAccountId { get; set; }
    public BankAccount? BankAccount { get; set; }
    public DateOnly PaymentDate { get; set; }
    public decimal Amount { get; set; }
    public string? ReferenceNo { get; set; }
    public string? Notes { get; set; }
    public long? CreatedBy { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}

using TripatraErp.Api.Modules.MasterData.Entities;
using TripatraErp.Api.Shared.Data;

namespace TripatraErp.Api.Modules.Quotations.Entities;

public sealed class Quotation : AuditableEntity
{
    public long Id { get; set; }
    public string QuotationNo { get; set; } = string.Empty;
    public DateOnly QuotationDate { get; set; }
    public DateOnly? ValidUntil { get; set; }
    public long CustomerId { get; set; }
    public Customer Customer { get; set; } = null!;
    public string CustomerNameSnapshot { get; set; } = string.Empty;
    public string RecipientTitleSnapshot { get; set; } = "Pimpinan";
    public string? CustomerAddressSnapshot { get; set; }
    public string Subject { get; set; } = "Penawaran Harga BBM Solar Industri";
    public string RegionNote { get; set; } = "wilayah Bangka";
    public int MinOrderLiter { get; set; } = 5000;
    public int LeadTimeDays { get; set; } = 2;
    public string? TermsNotes { get; set; }
    public string Status { get; set; } = "draft"; // draft | sent | approved | rejected | expired
    public long? CreatedBy { get; set; }

    public ICollection<QuotationItem> Items { get; set; } = [];
}

public sealed class QuotationItem
{
    public long Id { get; set; }
    public long QuotationId { get; set; }
    public Quotation Quotation { get; set; } = null!;
    public long ProductId { get; set; }
    public Product Product { get; set; } = null!;
    public string ItemNameSnapshot { get; set; } = string.Empty;
    public decimal PricePerLiter { get; set; }
    public decimal PpnRate { get; set; } = 11.00m;
    public bool IsTaxInclusive { get; set; } = true;
    public string PaymentTerm { get; set; } = "COD";
    public int TempoDays { get; set; }
}

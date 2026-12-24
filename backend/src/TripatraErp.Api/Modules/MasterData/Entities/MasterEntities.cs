using TripatraErp.Api.Shared.Data;

namespace TripatraErp.Api.Modules.MasterData.Entities;

public sealed class CompanySetting
{
    public long Id { get; set; }
    public string CompanyName { get; set; } = string.Empty;
    public string? Tagline { get; set; }
    public string Address { get; set; } = string.Empty;
    public string City { get; set; } = string.Empty;
    public string Npwp { get; set; } = string.Empty;
    public string PhonePrimary { get; set; } = string.Empty;
    public string? PhoneSecondary { get; set; }
    public string? ComplaintPhone { get; set; }
    public string DirectorName { get; set; } = string.Empty;
    public string DirectorTitle { get; set; } = "DIREKTUR";
    public decimal DefaultPpnRate { get; set; } = 11.00m;
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;
}

public sealed class BankAccount : AuditableEntity
{
    public long Id { get; set; }
    public string BankName { get; set; } = string.Empty;
    public string AccountNumber { get; set; } = string.Empty;
    public string AccountHolder { get; set; } = string.Empty;
    public bool ShowOnQuotation { get; set; } = true;
    public bool ShowOnInvoice { get; set; } = true;
    public int SortOrder { get; set; }
    public bool IsActive { get; set; } = true;
}

public sealed class Product : AuditableEntity
{
    public long Id { get; set; }
    public string Code { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public string Unit { get; set; } = "LITER";
    public decimal DefaultPrice { get; set; }
    public bool IsTaxable { get; set; } = true;
    public bool IsActive { get; set; } = true;

    public ICollection<FuelPriceHistory> PriceHistories { get; set; } = [];
}

public sealed class FuelPriceHistory
{
    public long Id { get; set; }
    public long ProductId { get; set; }
    public Product Product { get; set; } = null!;
    public DateOnly EffectiveDate { get; set; }
    public decimal PriceInclTax { get; set; }
    public decimal PpnRate { get; set; } = 11.00m;
    public string? Notes { get; set; }
    public long? CreatedBy { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}

public sealed class Customer : AuditableEntity
{
    public long Id { get; set; }
    public string Code { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public string PicTitle { get; set; } = "Pimpinan";
    public string? PicName { get; set; }
    public string Address { get; set; } = string.Empty;
    public string? Npwp { get; set; }
    public string? Phone { get; set; }
    public string? Email { get; set; }
    public string DefaultPaymentTerm { get; set; } = "COD"; // COD | TEMPO
    public int DefaultTempoDays { get; set; }
    public bool IsActive { get; set; } = true;
}

public sealed class Vehicle : AuditableEntity
{
    public long Id { get; set; }
    public string PlateNumber { get; set; } = string.Empty;
    public string VehicleType { get; set; } = "TRUK TANGKI";
    public decimal CapacityLiter { get; set; } = 5000.00m;
    public bool IsActive { get; set; } = true;
}

public sealed class Driver : AuditableEntity
{
    public long Id { get; set; }
    public string Name { get; set; } = string.Empty;
    public string? Phone { get; set; }
    public string? LicenseNumber { get; set; }
    public bool IsActive { get; set; } = true;
}

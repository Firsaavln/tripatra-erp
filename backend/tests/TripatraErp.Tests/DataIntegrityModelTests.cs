using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata;
using TripatraErp.Api.Modules.Auth.Entities;
using TripatraErp.Api.Modules.Billing.Entities;
using TripatraErp.Api.Modules.DeliveryOrders.Entities;
using TripatraErp.Api.Modules.MasterData.Entities;
using TripatraErp.Api.Modules.Quotations.Entities;
using TripatraErp.Api.Shared.Data;

namespace TripatraErp.Tests;

public sealed class DataIntegrityModelTests
{
    private static IModel BuildModel()
    {
        var options = new DbContextOptionsBuilder<AppDbContext>()
            .UseNpgsql("Host=localhost;Database=tripatra_erp_model_validation")
            .UseSnakeCaseNamingConvention()
            .Options;

        using var db = new AppDbContext(options);
        return db.Model;
    }

    private static void AssertUniqueIndex(IModel model, Type entityType, params string[] propertyNames)
    {
        var et = model.FindEntityType(entityType);
        Assert.NotNull(et);

        var hasUnique = et!.GetIndexes().Any(idx =>
            idx.IsUnique &&
            idx.Properties.Select(p => p.Name).SequenceEqual(propertyNames));

        Assert.True(
            hasUnique,
            $"Entitas {entityType.Name} wajib memiliki Unique Index pada ({string.Join(", ", propertyNames)}).");
    }

    private static void AssertForeignKeyDeleteBehavior(
        IModel model,
        Type entityType,
        string fkPropertyName,
        DeleteBehavior expected)
    {
        var et = model.FindEntityType(entityType);
        Assert.NotNull(et);

        var fk = et!.GetForeignKeys()
            .FirstOrDefault(f => f.Properties.Any(p => p.Name == fkPropertyName));

        Assert.NotNull(fk);
        Assert.Equal(expected, fk!.DeleteBehavior);
    }

    private static void AssertDecimalPrecision(
        IModel model,
        Type entityType,
        string propertyName,
        int expectedPrecision,
        int expectedScale)
    {
        var prop = model.FindEntityType(entityType)?.FindProperty(propertyName);
        Assert.NotNull(prop);
        Assert.Equal(expectedPrecision, prop!.GetPrecision());
        Assert.Equal(expectedScale, prop.GetScale());
    }

    [Fact]
    public void CriticalDocumentNumbersAndMasterCodes_MustHaveUniqueIndexes()
    {
        var model = BuildModel();

        AssertUniqueIndex(model, typeof(User), nameof(User.Email));
        AssertUniqueIndex(model, typeof(DocumentSequence),
            nameof(DocumentSequence.DocType),
            nameof(DocumentSequence.PeriodYear),
            nameof(DocumentSequence.PeriodMonth));
        AssertUniqueIndex(model, typeof(Customer), nameof(Customer.Code));
        AssertUniqueIndex(model, typeof(Product), nameof(Product.Code));
        AssertUniqueIndex(model, typeof(FuelPriceHistory),
            nameof(FuelPriceHistory.ProductId),
            nameof(FuelPriceHistory.EffectiveDate));
        AssertUniqueIndex(model, typeof(Vehicle), nameof(Vehicle.PlateNumber));
        AssertUniqueIndex(model, typeof(Quotation), nameof(Quotation.QuotationNo));
        AssertUniqueIndex(model, typeof(DeliveryOrder), nameof(DeliveryOrder.DoNo));
        AssertUniqueIndex(model, typeof(Invoice), nameof(Invoice.InvoiceNo));
        AssertUniqueIndex(model, typeof(Role), nameof(Role.Code));
        AssertUniqueIndex(model, typeof(Permission), nameof(Permission.Code));
    }

    [Fact]
    public void FinancialAndOperationalForeignKeys_MustUseRestrictDeleteBehavior()
    {
        var model = BuildModel();

        // Mencegah penghapusan master/DO/invoice menghapus histori akuntansi secara cascade
        AssertForeignKeyDeleteBehavior(model, typeof(Invoice), nameof(Invoice.CustomerId), DeleteBehavior.Restrict);
        AssertForeignKeyDeleteBehavior(model, typeof(InvoiceItem), nameof(InvoiceItem.DeliveryOrderId), DeleteBehavior.Restrict);
        AssertForeignKeyDeleteBehavior(model, typeof(InvoiceItem), nameof(InvoiceItem.ProductId), DeleteBehavior.Restrict);
        AssertForeignKeyDeleteBehavior(model, typeof(InvoicePayment), nameof(InvoicePayment.InvoiceId), DeleteBehavior.Restrict);

        AssertForeignKeyDeleteBehavior(model, typeof(DeliveryOrder), nameof(DeliveryOrder.CustomerId), DeleteBehavior.Restrict);
        AssertForeignKeyDeleteBehavior(model, typeof(DeliveryOrder), nameof(DeliveryOrder.VehicleId), DeleteBehavior.Restrict);
        AssertForeignKeyDeleteBehavior(model, typeof(DeliveryOrder), nameof(DeliveryOrder.DriverId), DeleteBehavior.Restrict);
        AssertForeignKeyDeleteBehavior(model, typeof(DeliveryOrder), nameof(DeliveryOrder.ProductId), DeleteBehavior.Restrict);

        AssertForeignKeyDeleteBehavior(model, typeof(Quotation), nameof(Quotation.CustomerId), DeleteBehavior.Restrict);
    }

    [Fact]
    public void HistoricalDocumentLineItemQueryFilters_MustNotFilterByProductSoftDelete()
    {
        var model = BuildModel();

#pragma warning disable CS0618
        var invoiceItemFilter = model.FindEntityType(typeof(InvoiceItem))?.GetQueryFilter()?.ToString();
        var quotationItemFilter = model.FindEntityType(typeof(QuotationItem))?.GetQueryFilter()?.ToString();
#pragma warning restore CS0618

        Assert.NotNull(invoiceItemFilter);
        Assert.Contains("DeletedAt", invoiceItemFilter);
        Assert.DoesNotContain("Product", invoiceItemFilter);

        Assert.NotNull(quotationItemFilter);
        Assert.Contains("DeletedAt", quotationItemFilter);
        Assert.DoesNotContain("Product", quotationItemFilter);
    }

    [Fact]
    public void MonetaryAndVolumeColumns_MustMaintainExactDecimalPrecision()
    {
        var model = BuildModel();

        AssertDecimalPrecision(model, typeof(Invoice), nameof(Invoice.PpnRate), 5, 2);
        AssertDecimalPrecision(model, typeof(Invoice), nameof(Invoice.DppAmount), 18, 2);
        AssertDecimalPrecision(model, typeof(Invoice), nameof(Invoice.PpnAmount), 18, 2);
        AssertDecimalPrecision(model, typeof(Invoice), nameof(Invoice.TotalAmount), 18, 2);
        AssertDecimalPrecision(model, typeof(Invoice), nameof(Invoice.PaidAmount), 18, 2);

        AssertDecimalPrecision(model, typeof(InvoiceItem), nameof(InvoiceItem.QtyLiter), 12, 2);
        AssertDecimalPrecision(model, typeof(InvoiceItem), nameof(InvoiceItem.UnitPrice), 18, 4);
        AssertDecimalPrecision(model, typeof(InvoiceItem), nameof(InvoiceItem.LineDppAmount), 18, 2);

        AssertDecimalPrecision(model, typeof(InvoicePayment), nameof(InvoicePayment.Amount), 18, 2);
        AssertDecimalPrecision(model, typeof(DeliveryOrder), nameof(DeliveryOrder.QtyLiter), 12, 2);
    }

    [Fact]
    public void AuditLog_MustBeIndexedForInvestigationQueries()
    {
        var model = BuildModel();
        var et = model.FindEntityType(typeof(AuditLog));
        Assert.NotNull(et);

        var indexes = et!.GetIndexes()
            .Select(i => string.Join(",", i.Properties.Select(p => p.Name)))
            .ToHashSet();

        Assert.Contains(nameof(AuditLog.CreatedAt), indexes);
        Assert.Contains($"{nameof(AuditLog.Module)},{nameof(AuditLog.Action)}", indexes);
        Assert.Contains(nameof(AuditLog.ActorUserId), indexes);
    }
}

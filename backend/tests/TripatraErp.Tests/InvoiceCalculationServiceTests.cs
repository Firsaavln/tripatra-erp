using TripatraErp.Api.Modules.Billing.Services;
using TripatraErp.Api.Shared.Services;

namespace TripatraErp.Tests;

public sealed class InvoiceCalculationServiceTests
{
    private readonly InvoiceCalculationService _sut = new(new TerbilangService());

    [Fact]
    public void Calculate_InclusiveTax11Percent_MatchesExactDppAndPpn()
    {
        var items = new[]
        {
            new InvoiceLineInput(10_000m, 21_000m, ProductId: 1, DeliveryOrderId: 1, "SOLAR INDUSTRI")
        };

        var result = _sut.Calculate(items, taxMode: "inclusive", ppnRate: 11.00m);

        Assert.Equal(189_189_189m, result.DppAmount);
        Assert.Equal(20_810_811m, result.PpnAmount);
        Assert.Equal(210_000_000m, result.TotalAmount);
        Assert.Equal("dua ratus sepuluh juta rupiah", result.AmountInWords);
    }

    [Fact]
    public void Calculate_ExclusiveTax11Percent_AddsPpnOnTopOfDpp()
    {
        var items = new[]
        {
            new InvoiceLineInput(5_000m, 20_000m, ProductId: 1, DeliveryOrderId: null, "SOLAR INDUSTRI")
        };

        var result = _sut.Calculate(items, taxMode: "exclusive", ppnRate: 11.00m);

        Assert.Equal(100_000_000m, result.DppAmount);
        Assert.Equal(11_000_000m, result.PpnAmount);
        Assert.Equal(111_000_000m, result.TotalAmount);
        Assert.Equal("seratus sebelas juta rupiah", result.AmountInWords);
    }

    [Fact]
    public void Calculate_InvalidTaxMode_ThrowsArgumentException()
    {
        var items = new[]
        {
            new InvoiceLineInput(5_000m, 20_000m, ProductId: 1, DeliveryOrderId: null, "SOLAR INDUSTRI")
        };

        Assert.Throws<ArgumentException>(() => _sut.Calculate(items, taxMode: "unknown"));
    }

    [Theory]
    [InlineData(DocumentNumberService.TypeQuotation, 1, 2026, 12, "001/TES-SPH/XII/2026")]
    [InlineData(DocumentNumberService.TypeDo, 58, 2026, 12, "058/TES-DO/XII/2026")]
    [InlineData(DocumentNumberService.TypeInvoice, 29, 2026, 12, "029/INV/TES/XII/2026")]
    public void FormatNumber_ReturnsExpectedTripatraDocumentPattern(
        string docType, int seq, int year, int month, string expected)
    {
        var actual = DocumentNumberService.FormatNumber(docType, seq, new DateOnly(year, month, 15));
        Assert.Equal(expected, actual);
    }
}

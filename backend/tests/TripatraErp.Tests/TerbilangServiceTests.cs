using TripatraErp.Api.Shared.Services;

namespace TripatraErp.Tests;

public sealed class TerbilangServiceTests
{
    private readonly TerbilangService _sut = new();

    [Theory]
    [InlineData(0, "nol rupiah")]
    [InlineData(100, "seratus rupiah")]
    [InlineData(1_000, "seribu rupiah")]
    [InlineData(11_500, "sebelas ribu lima ratus rupiah")]
    [InlineData(210_000_000, "dua ratus sepuluh juta rupiah")]
    [InlineData(1_250_000_000, "satu miliar dua ratus lima puluh juta rupiah")]
    public void FormatRupiah_ReturnsExpectedIndonesianWords(decimal input, string expected)
    {
        var actual = _sut.FormatRupiah(input);
        Assert.Equal(expected, actual);
    }

    [Fact]
    public void FormatRupiah_WithCents_IncludesSen()
    {
        var actual = _sut.FormatRupiah(1500.50m);
        Assert.Equal("seribu lima ratus rupiah lima puluh sen", actual);
    }
}

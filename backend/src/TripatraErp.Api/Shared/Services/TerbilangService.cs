namespace TripatraErp.Api.Shared.Services;

public sealed class TerbilangService
{
    private static readonly string[] Words =
    [
        "", "satu", "dua", "tiga", "empat", "lima",
        "enam", "tujuh", "delapan", "sembilan", "sepuluh", "sebelas"
    ];

    public string FormatRupiah(decimal amount)
    {
        var rounded = Math.Round(amount, 2, MidpointRounding.AwayFromZero);
        if (rounded == 0m) return "nol rupiah";

        var prefix = rounded < 0m ? "minus " : string.Empty;
        var abs = Math.Abs(rounded);

        var integerPart = (long)Math.Floor(abs);
        var decimalPart = (int)Math.Round((abs - integerPart) * 100m, 0, MidpointRounding.AwayFromZero);

        var text = $"{ConvertInteger(integerPart).Trim()} rupiah";
        if (decimalPart > 0)
        {
            text += $" {ConvertInteger(decimalPart).Trim()} sen";
        }

        return string.Join(' ', (prefix + text).Split(' ', StringSplitOptions.RemoveEmptyEntries));
    }

    private static string ConvertInteger(long number) => number switch
    {
        < 12 => Words[number],
        < 20 => $"{ConvertInteger(number - 10)} belas",
        < 100 => $"{ConvertInteger(number / 10)} puluh {ConvertInteger(number % 10)}",
        < 200 => $"seratus {ConvertInteger(number - 100)}",
        < 1_000 => $"{ConvertInteger(number / 100)} ratus {ConvertInteger(number % 100)}",
        < 2_000 => $"seribu {ConvertInteger(number - 1_000)}",
        < 1_000_000 => $"{ConvertInteger(number / 1_000)} ribu {ConvertInteger(number % 1_000)}",
        < 1_000_000_000 => $"{ConvertInteger(number / 1_000_000)} juta {ConvertInteger(number % 1_000_000)}",
        < 1_000_000_000_000 => $"{ConvertInteger(number / 1_000_000_000)} miliar {ConvertInteger(number % 1_000_000_000)}",
        _ => $"{ConvertInteger(number / 1_000_000_000_000)} triliun {ConvertInteger(number % 1_000_000_000_000)}"
    };
}

using TripatraErp.Api.Shared.Services;

namespace TripatraErp.Api.Modules.Billing.Services;

public sealed record InvoiceLineInput(
    decimal QtyLiter,
    decimal InputPrice,
    long ProductId,
    long? DeliveryOrderId,
    string DescriptionSnapshot
);

public sealed record InvoiceLineResult(
    long ProductId,
    long? DeliveryOrderId,
    string DescriptionSnapshot,
    decimal QtyLiter,
    decimal UnitPriceDpp,
    decimal LineDppAmount
);

public sealed record InvoiceCalculationResult(
    IReadOnlyList<InvoiceLineResult> Items,
    decimal DppAmount,
    decimal PpnAmount,
    decimal TotalAmount,
    string AmountInWords
);

public sealed class InvoiceCalculationService(TerbilangService terbilang)
{
    public InvoiceCalculationResult Calculate(
        IReadOnlyList<InvoiceLineInput> items,
        string taxMode = "inclusive",
        decimal ppnRate = 11.00m)
    {
        if (items.Count == 0)
            throw new ArgumentException("Minimal harus ada 1 item pada invoice.", nameof(items));

        if (taxMode is not ("inclusive" or "exclusive"))
            throw new ArgumentException($"Mode pajak tidak valid: {taxMode}", nameof(taxMode));

        if (ppnRate < 0m)
            throw new ArgumentException("Tarif PPN tidak boleh negatif.", nameof(ppnRate));

        var divisor = 1m + (ppnRate / 100m);
        var results = new List<InvoiceLineResult>(items.Count);
        decimal sumGrossTotal = 0m;
        decimal sumDppAmount = 0m;

        foreach (var item in items)
        {
            if (item.QtyLiter <= 0m || item.InputPrice < 0m)
                throw new ArgumentException("Kuantitas liter harus lebih besar dari 0 dan harga tidak boleh negatif.");

            var qty = Math.Round(item.QtyLiter, 2, MidpointRounding.AwayFromZero);
            decimal unitDpp;
            decimal lineDpp;

            if (taxMode == "inclusive")
            {
                var lineGross = Math.Round(qty * item.InputPrice, 2, MidpointRounding.AwayFromZero);
                unitDpp = Math.Round(item.InputPrice / divisor, 4, MidpointRounding.AwayFromZero);
                lineDpp = Math.Round(lineGross / divisor, 0, MidpointRounding.AwayFromZero);
                sumGrossTotal += lineGross;
            }
            else
            {
                unitDpp = Math.Round(item.InputPrice, 4, MidpointRounding.AwayFromZero);
                lineDpp = Math.Round(qty * item.InputPrice, 2, MidpointRounding.AwayFromZero);
            }

            sumDppAmount += lineDpp;

            results.Add(new InvoiceLineResult(
                item.ProductId,
                item.DeliveryOrderId,
                item.DescriptionSnapshot,
                qty,
                unitDpp,
                lineDpp
            ));
        }

        decimal dppAmount;
        decimal ppnAmount;
        decimal totalAmount;

        if (taxMode == "inclusive")
        {
            totalAmount = Math.Round(sumGrossTotal, 2, MidpointRounding.AwayFromZero);
            dppAmount = Math.Round(totalAmount / divisor, 0, MidpointRounding.AwayFromZero);
            ppnAmount = Math.Round(totalAmount - dppAmount, 2, MidpointRounding.AwayFromZero);
        }
        else
        {
            dppAmount = Math.Round(sumDppAmount, 2, MidpointRounding.AwayFromZero);
            ppnAmount = Math.Round(dppAmount * (ppnRate / 100m), 2, MidpointRounding.AwayFromZero);
            totalAmount = Math.Round(dppAmount + ppnAmount, 2, MidpointRounding.AwayFromZero);
        }

        return new InvoiceCalculationResult(
            results,
            dppAmount,
            ppnAmount,
            totalAmount,
            terbilang.FormatRupiah(totalAmount)
        );
    }
}

namespace TripatraErp.Api.Shared.Data;

public sealed class DocumentSequence
{
    public long Id { get; set; }
    public string DocType { get; set; } = string.Empty; // QUOTATION | DO | INVOICE
    public short PeriodYear { get; set; }
    public short PeriodMonth { get; set; }
    public int LastNumber { get; set; }
    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;
}

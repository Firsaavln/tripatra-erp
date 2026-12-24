using ClosedXML.Excel;
using Microsoft.EntityFrameworkCore;
using TripatraErp.Api.Modules.MasterData.Services;
using TripatraErp.Api.Modules.Reporting.Dtos;
using TripatraErp.Api.Shared.Data;

namespace TripatraErp.Api.Modules.Reporting.Services;

public sealed class ReportService(
    AppDbContext db,
    CompanySettingService companySettingService)
{
    private static readonly XLColor NavyHeader = XLColor.FromHtml("#0F172A");
    private static readonly XLColor AccentBlue = XLColor.FromHtml("#1D4ED8");
    private static readonly XLColor SoftSlateBg = XLColor.FromHtml("#F8FAFC");
    private static readonly XLColor TotalRowBg = XLColor.FromHtml("#E2E8F0");
    private static readonly XLColor BorderColor = XLColor.FromHtml("#CBD5E1");
    private static readonly XLColor RoseText = XLColor.FromHtml("#BE123C");
    private static readonly XLColor EmeraldText = XLColor.FromHtml("#047857");

    private static DateTime NowWib() => DateTime.UtcNow.AddHours(7);
    private static DateOnly TodayWib() => DateOnly.FromDateTime(NowWib());

    public async Task<InvoiceReportResponseDto> GetInvoiceReportAsync(
        DateOnly? from,
        DateOnly? to,
        string? status,
        CancellationToken ct = default)
    {
        var today = TodayWib();
        var startDate = from ?? new DateOnly(today.Year, 1, 1);
        var endDate = to ?? today;
        if (endDate < startDate) (startDate, endDate) = (endDate, startDate);

        var query = db.Invoices.AsNoTracking()
            .Include(i => i.Items)
            .Where(i => i.InvoiceDate >= startDate && i.InvoiceDate <= endDate);

        if (!string.IsNullOrWhiteSpace(status))
        {
            var s = status.Trim().ToLowerInvariant();
            if (s == "overdue")
            {
                query = query.Where(i =>
                    (i.PaymentStatus == "unpaid" || i.PaymentStatus == "partial") &&
                    i.DueDate < today);
            }
            else if (s is "unpaid" or "partial" or "paid" or "void")
            {
                query = query.Where(i => i.PaymentStatus == s);
            }
        }
        else
        {
            query = query.Where(i => i.PaymentStatus != "void");
        }

        var entities = await query
            .OrderByDescending(i => i.InvoiceDate)
            .ThenByDescending(i => i.Id)
            .ToListAsync(ct);

        var rows = entities.Select(i =>
        {
            var remaining = i.PaymentStatus == "void" ? 0m : Math.Max(0m, i.TotalAmount - i.PaidAmount);
            var isOverdue = i.PaymentStatus is ("unpaid" or "partial") && i.DueDate < today;
            var daysOverdue = isOverdue ? today.DayNumber - i.DueDate.DayNumber : 0;

            return new InvoiceReportRowDto(
                i.Id,
                i.InvoiceNo,
                i.InvoiceDate,
                i.DueDate,
                i.PoNo,
                i.CustomerNameSnapshot,
                i.CustomerNpwpSnapshot,
                i.Items.Sum(x => x.QtyLiter),
                i.TaxMode,
                i.PpnRate,
                i.DppAmount,
                i.PpnAmount,
                i.TotalAmount,
                i.PaidAmount,
                remaining,
                i.PaymentStatus,
                isOverdue,
                daysOverdue
            );
        }).ToList();

        var activeRows = rows.Where(r => r.PaymentStatus != "void").ToList();
        var summary = new InvoiceReportSummaryDto(
            TotalInvoices: activeRows.Count,
            TotalLiters: activeRows.Sum(r => r.TotalLiters),
            TotalDpp: activeRows.Sum(r => r.DppAmount),
            TotalPpn: activeRows.Sum(r => r.PpnAmount),
            TotalAmount: activeRows.Sum(r => r.TotalAmount),
            TotalPaid: activeRows.Sum(r => r.PaidAmount),
            TotalOutstanding: activeRows.Sum(r => r.RemainingAmount)
        );

        return new InvoiceReportResponseDto(startDate, endDate, summary, rows);
    }

    public async Task<CashflowReportResponseDto> GetCashflowReportAsync(
        DateOnly? from,
        DateOnly? to,
        long? bankAccountId,
        CancellationToken ct = default)
    {
        var today = TodayWib();
        var startDate = from ?? new DateOnly(today.Year, 1, 1);
        var endDate = to ?? today;
        if (endDate < startDate) (startDate, endDate) = (endDate, startDate);

        var query = db.InvoicePayments.AsNoTracking()
            .Include(p => p.Invoice)
            .Include(p => p.BankAccount)
            .Where(p =>
                p.Invoice.PaymentStatus != "void" &&
                p.PaymentDate >= startDate &&
                p.PaymentDate <= endDate);

        if (bankAccountId.HasValue)
        {
            query = bankAccountId.Value == 0
                ? query.Where(p => p.BankAccountId == null)
                : query.Where(p => p.BankAccountId == bankAccountId.Value);
        }

        var entities = await query
            .OrderByDescending(p => p.PaymentDate)
            .ThenByDescending(p => p.Id)
            .ToListAsync(ct);

        var rows = entities.Select(p =>
        {
            var bankLabel = p.BankAccount is not null
                ? $"{p.BankAccount.BankName} — {p.BankAccount.AccountNumber}"
                : "Tunai / Kas Langsung";

            return new CashflowReportRowDto(
                p.Id,
                p.PaymentDate,
                p.Invoice.InvoiceNo,
                p.Invoice.CustomerNameSnapshot,
                bankLabel,
                p.ReferenceNo,
                p.Amount,
                p.Notes
            );
        }).ToList();

        var byBank = entities
            .GroupBy(p => new
            {
                p.BankAccountId,
                Label = p.BankAccount is not null
                    ? $"{p.BankAccount.BankName} ({p.BankAccount.AccountNumber})"
                    : "Tunai / Kas Langsung"
            })
            .Select(g => new CashflowBankBreakdownDto(
                g.Key.BankAccountId,
                g.Key.Label,
                g.Count(),
                g.Sum(x => x.Amount)
            ))
            .OrderByDescending(x => x.TotalAmount)
            .ToList();

        var summary = new CashflowReportSummaryDto(
            TotalTransactions: rows.Count,
            TotalCashIn: rows.Sum(r => r.Amount),
            UniqueInvoicesPaid: entities.Select(e => e.InvoiceId).Distinct().Count(),
            ByBank: byBank
        );

        return new CashflowReportResponseDto(startDate, endDate, summary, rows);
    }

    public async Task<DeliveryOrderReportResponseDto> GetDeliveryOrderReportAsync(
        DateOnly? from,
        DateOnly? to,
        string? paymentType,
        string? status,
        CancellationToken ct = default)
    {
        var today = TodayWib();
        var startDate = from ?? new DateOnly(today.Year, 1, 1);
        var endDate = to ?? today;
        if (endDate < startDate) (startDate, endDate) = (endDate, startDate);

        var query = db.DeliveryOrders.AsNoTracking()
            .Where(d => d.SentDate >= startDate && d.SentDate <= endDate);

        if (paymentType is "TUNAI" or "TEMPO")
            query = query.Where(d => d.PaymentType == paymentType);

        if (!string.IsNullOrWhiteSpace(status))
        {
            var s = status.Trim().ToLowerInvariant();
            if (s is "draft" or "dispatched" or "delivered" or "cancelled")
                query = query.Where(d => d.Status == s);
        }
        else
        {
            query = query.Where(d => d.Status != "cancelled");
        }

        var entities = await query
            .OrderByDescending(d => d.SentDate)
            .ThenByDescending(d => d.Id)
            .ToListAsync(ct);

        var doIds = entities.Select(d => d.Id).ToList();
        var billedDoIds = doIds.Count == 0
            ? new HashSet<long>()
            : (await db.InvoiceItems.AsNoTracking()
                .Where(ii =>
                    ii.DeliveryOrderId.HasValue &&
                    doIds.Contains(ii.DeliveryOrderId.Value) &&
                    ii.Invoice.PaymentStatus != "void")
                .Select(ii => ii.DeliveryOrderId!.Value)
                .Distinct()
                .ToListAsync(ct)).ToHashSet();

        var rows = entities.Select(d => new DeliveryOrderReportRowDto(
            d.Id,
            d.DoNo,
            d.PoNo,
            d.SentDate,
            d.ReceivedDate,
            d.ReceiverName,
            d.CustomerNameSnapshot,
            d.FuelTypeSnapshot,
            d.PlateNumberSnapshot,
            d.DriverNameSnapshot,
            d.QtyLiter,
            d.TankHeight,
            d.TopSeal,
            d.BottomSeal,
            d.PaymentType,
            d.Status,
            billedDoIds.Contains(d.Id)
        )).ToList();

        var activeRows = rows.Where(r => r.Status != "cancelled").ToList();
        var tunaiRows = activeRows.Where(r => r.PaymentType == "TUNAI").ToList();
        var tempoRows = activeRows.Where(r => r.PaymentType == "TEMPO").ToList();

        var summary = new DeliveryOrderReportSummaryDto(
            TotalDos: activeRows.Count,
            TotalLiters: activeRows.Sum(r => r.QtyLiter),
            TunaiCount: tunaiRows.Count,
            TunaiLiters: tunaiRows.Sum(r => r.QtyLiter),
            TempoCount: tempoRows.Count,
            TempoLiters: tempoRows.Sum(r => r.QtyLiter),
            DeliveredCount: activeRows.Count(r => r.Status == "delivered"),
            DispatchedCount: activeRows.Count(r => r.Status == "dispatched"),
            UnbilledDeliveredCount: activeRows.Count(r => r.Status == "delivered" && !r.IsBilled)
        );

        return new DeliveryOrderReportResponseDto(startDate, endDate, summary, rows);
    }

    public async Task<ArAgingReportResponseDto> GetArAgingReportAsync(
        DateOnly? asOfDate,
        CancellationToken ct = default)
    {
        var refDate = asOfDate ?? TodayWib();

        var openInvoices = await db.Invoices.AsNoTracking()
            .Where(i => i.PaymentStatus == "unpaid" || i.PaymentStatus == "partial")
            .OrderBy(i => i.DueDate)
            .ThenBy(i => i.Id)
            .ToListAsync(ct);

        var rows = openInvoices
            .Select(i =>
            {
                var remaining = Math.Max(0m, i.TotalAmount - i.PaidAmount);
                var daysOverdue = Math.Max(0, refDate.DayNumber - i.DueDate.DayNumber);
                var bucket = daysOverdue switch
                {
                    0 => "CURRENT",
                    <= 30 => "1-30",
                    <= 60 => "31-60",
                    _ => ">60"
                };

                return new ArAgingRowDto(
                    i.Id,
                    i.InvoiceNo,
                    i.CustomerNameSnapshot,
                    i.InvoiceDate,
                    i.DueDate,
                    i.TotalAmount,
                    i.PaidAmount,
                    remaining,
                    daysOverdue,
                    bucket,
                    i.PaymentStatus
                );
            })
            .Where(r => r.RemainingAmount > 0m)
            .ToList();

        var summary = new ArAgingSummaryDto(
            TotalInvoices: rows.Count,
            TotalOutstanding: rows.Sum(r => r.RemainingAmount),
            CurrentAmount: rows.Where(r => r.AgingBucket == "CURRENT").Sum(r => r.RemainingAmount),
            Bucket1To30: rows.Where(r => r.AgingBucket == "1-30").Sum(r => r.RemainingAmount),
            Bucket31To60: rows.Where(r => r.AgingBucket == "31-60").Sum(r => r.RemainingAmount),
            BucketOver60: rows.Where(r => r.AgingBucket == ">60").Sum(r => r.RemainingAmount)
        );

        return new ArAgingReportResponseDto(refDate, summary, rows);
    }

    // ==================== EXPORT EXCEL CLOSEDXML ====================

    public async Task<(byte[] Bytes, string FileName)> ExportInvoiceReportExcelAsync(
        DateOnly? from,
        DateOnly? to,
        string? status,
        string exportedBy,
        CancellationToken ct = default)
    {
        var report = await GetInvoiceReportAsync(from, to, status, ct);
        var company = await companySettingService.GetAsync(ct);

        using var wb = new XLWorkbook();
        var ws = wb.Worksheets.Add("Rekap Invoice & PPN");
        InitSheet(ws);

        const int totalCols = 14;
        WriteReportHeader(
            ws, totalCols, company.CompanyName,
            "LAPORAN REKAPITULASI INVOICE & PAJAK PPN 11%",
            $"Periode: {report.From:dd/MM/yyyy} s/d {report.To:dd/MM/yyyy}  |  NPWP: {company.Npwp}  |  Dicetak oleh: {exportedBy} ({NowWib():dd/MM/yyyy HH:mm} WIB)"
        );

        const int headerRow = 5;
        string[] headers =
        [
            "No", "No. Invoice", "Tgl Invoice", "Jatuh Tempo", "No. PO",
            "Customer", "NPWP Customer", "Volume (L)", "DPP (Rp)", "PPN (Rp)",
            "Total Tagihan (Rp)", "Terbayar (Rp)", "Sisa Piutang (Rp)", "Status"
        ];
        double[] widths = [6, 24, 13, 13, 18, 30, 22, 14, 18, 16, 19, 18, 19, 16];
        WriteTableHeaders(ws, headerRow, headers, widths);

        var r = headerRow + 1;
        for (var i = 0; i < report.Rows.Count; i++)
        {
            var row = report.Rows[i];
            ws.Cell(r, 1).Value = i + 1;
            ws.Cell(r, 2).Value = row.InvoiceNo;
            ws.Cell(r, 3).Value = row.InvoiceDate.ToDateTime(TimeOnly.MinValue);
            ws.Cell(r, 4).Value = row.DueDate.ToDateTime(TimeOnly.MinValue);
            ws.Cell(r, 5).Value = row.PoNo ?? "-";
            ws.Cell(r, 6).Value = row.CustomerName;
            ws.Cell(r, 7).Value = row.CustomerNpwp ?? "-";
            ws.Cell(r, 8).Value = row.TotalLiters;
            ws.Cell(r, 9).Value = row.DppAmount;
            ws.Cell(r, 10).Value = row.PpnAmount;
            ws.Cell(r, 11).Value = row.TotalAmount;
            ws.Cell(r, 12).Value = row.PaidAmount;
            ws.Cell(r, 13).Value = row.RemainingAmount;
            ws.Cell(r, 14).Value = row.IsOverdue
                ? $"OVERDUE ({row.DaysOverdue} hr)"
                : row.PaymentStatus.ToUpperInvariant();

            ws.Cell(r, 1).Style.Alignment.Horizontal = XLAlignmentHorizontalValues.Center;
            ws.Cell(r, 3).Style.NumberFormat.Format = "dd/mm/yyyy";
            ws.Cell(r, 4).Style.NumberFormat.Format = "dd/mm/yyyy";
            ws.Cell(r, 8).Style.NumberFormat.Format = "#,##0 \"L\"";
            for (var c = 9; c <= 13; c++)
                ws.Cell(r, c).Style.NumberFormat.Format = "\"Rp \"#,##0";

            ws.Cell(r, 14).Style.Alignment.Horizontal = XLAlignmentHorizontalValues.Center;
            ws.Cell(r, 14).Style.Font.Bold = true;
            if (row.PaymentStatus == "paid") ws.Cell(r, 14).Style.Font.FontColor = EmeraldText;
            else if (row.IsOverdue) ws.Cell(r, 14).Style.Font.FontColor = RoseText;

            StyleDataRow(ws, r, totalCols, i % 2 == 1);
            r++;
        }

        ws.Range(r, 1, r, 7).Merge().Value = $"TOTAL ({report.Summary.TotalInvoices} Invoice Aktif)";
        ws.Cell(r, 8).Value = report.Summary.TotalLiters;
        ws.Cell(r, 9).Value = report.Summary.TotalDpp;
        ws.Cell(r, 10).Value = report.Summary.TotalPpn;
        ws.Cell(r, 11).Value = report.Summary.TotalAmount;
        ws.Cell(r, 12).Value = report.Summary.TotalPaid;
        ws.Cell(r, 13).Value = report.Summary.TotalOutstanding;
        ws.Cell(r, 14).Value = "";
        ws.Cell(r, 8).Style.NumberFormat.Format = "#,##0 \"L\"";
        for (var c = 9; c <= 13; c++)
            ws.Cell(r, c).Style.NumberFormat.Format = "\"Rp \"#,##0";
        StyleTotalRow(ws, r, totalCols);

        ws.SheetView.FreezeRows(headerRow);
        return (SaveToBytes(wb), $"Laporan-Invoice-PPN_{report.From:yyyyMMdd}-{report.To:yyyyMMdd}.xlsx");
    }

    public async Task<(byte[] Bytes, string FileName)> ExportCashflowReportExcelAsync(
        DateOnly? from,
        DateOnly? to,
        long? bankAccountId,
        string exportedBy,
        CancellationToken ct = default)
    {
        var report = await GetCashflowReportAsync(from, to, bankAccountId, ct);
        var company = await companySettingService.GetAsync(ct);

        using var wb = new XLWorkbook();

        // Sheet 1: Rincian Kas Masuk
        var ws = wb.Worksheets.Add("Arus Kas Masuk");
        InitSheet(ws);

        const int totalCols = 8;
        WriteReportHeader(
            ws, totalCols, company.CompanyName,
            "LAPORAN ARUS KAS MASUK & REKONSILIASI BANK",
            $"Periode Bayar: {report.From:dd/MM/yyyy} s/d {report.To:dd/MM/yyyy}  |  Dicetak oleh: {exportedBy} ({NowWib():dd/MM/yyyy HH:mm} WIB)"
        );

        const int headerRow = 5;
        string[] headers = ["No", "Tgl Bayar", "No. Invoice", "Customer", "Rekening Penerima", "No. Referensi", "Nominal Masuk (Rp)", "Catatan"];
        double[] widths = [6, 13, 24, 30, 30, 22, 20, 30];
        WriteTableHeaders(ws, headerRow, headers, widths);

        var r = headerRow + 1;
        for (var i = 0; i < report.Rows.Count; i++)
        {
            var row = report.Rows[i];
            ws.Cell(r, 1).Value = i + 1;
            ws.Cell(r, 2).Value = row.PaymentDate.ToDateTime(TimeOnly.MinValue);
            ws.Cell(r, 3).Value = row.InvoiceNo;
            ws.Cell(r, 4).Value = row.CustomerName;
            ws.Cell(r, 5).Value = row.BankLabel;
            ws.Cell(r, 6).Value = row.ReferenceNo ?? "-";
            ws.Cell(r, 7).Value = row.Amount;
            ws.Cell(r, 8).Value = row.Notes ?? "-";

            ws.Cell(r, 1).Style.Alignment.Horizontal = XLAlignmentHorizontalValues.Center;
            ws.Cell(r, 2).Style.NumberFormat.Format = "dd/mm/yyyy";
            ws.Cell(r, 7).Style.NumberFormat.Format = "\"Rp \"#,##0";
            ws.Cell(r, 7).Style.Font.FontColor = EmeraldText;
            ws.Cell(r, 7).Style.Font.Bold = true;

            StyleDataRow(ws, r, totalCols, i % 2 == 1);
            r++;
        }

        ws.Range(r, 1, r, 6).Merge().Value = $"TOTAL KAS MASUK ({report.Summary.TotalTransactions} Transaksi)";
        ws.Cell(r, 7).Value = report.Summary.TotalCashIn;
        ws.Cell(r, 7).Style.NumberFormat.Format = "\"Rp \"#,##0";
        ws.Cell(r, 8).Value = "";
        StyleTotalRow(ws, r, totalCols);
        ws.SheetView.FreezeRows(headerRow);

        // Sheet 2: Ringkasan Per Rekening Bank (siap cocokkan rekening koran)
        var wsBank = wb.Worksheets.Add("Ringkasan Per Bank");
        InitSheet(wsBank);
        WriteReportHeader(
            wsBank, 4, company.CompanyName,
            "RINGKASAN PENERIMAAN PER REKENING BANK",
            $"Periode: {report.From:dd/MM/yyyy} s/d {report.To:dd/MM/yyyy}"
        );
        WriteTableHeaders(wsBank, 5, ["No", "Rekening Bank / Kas", "Jumlah Transaksi", "Total Diterima (Rp)"], [6, 38, 18, 22]);
        var br = 6;
        for (var i = 0; i < report.Summary.ByBank.Count; i++)
        {
            var b = report.Summary.ByBank[i];
            wsBank.Cell(br, 1).Value = i + 1;
            wsBank.Cell(br, 2).Value = b.BankLabel;
            wsBank.Cell(br, 3).Value = b.TransactionCount;
            wsBank.Cell(br, 4).Value = b.TotalAmount;
            wsBank.Cell(br, 1).Style.Alignment.Horizontal = XLAlignmentHorizontalValues.Center;
            wsBank.Cell(br, 3).Style.Alignment.Horizontal = XLAlignmentHorizontalValues.Center;
            wsBank.Cell(br, 4).Style.NumberFormat.Format = "\"Rp \"#,##0";
            StyleDataRow(wsBank, br, 4, i % 2 == 1);
            br++;
        }
        wsBank.Range(br, 1, br, 2).Merge().Value = "TOTAL KESELURUHAN";
        wsBank.Cell(br, 3).Value = report.Summary.TotalTransactions;
        wsBank.Cell(br, 4).Value = report.Summary.TotalCashIn;
        wsBank.Cell(br, 3).Style.Alignment.Horizontal = XLAlignmentHorizontalValues.Center;
        wsBank.Cell(br, 4).Style.NumberFormat.Format = "\"Rp \"#,##0";
        StyleTotalRow(wsBank, br, 4);

        return (SaveToBytes(wb), $"Laporan-Kas-Bank_{report.From:yyyyMMdd}-{report.To:yyyyMMdd}.xlsx");
    }

    public async Task<(byte[] Bytes, string FileName)> ExportDeliveryOrderReportExcelAsync(
        DateOnly? from,
        DateOnly? to,
        string? paymentType,
        string? status,
        string exportedBy,
        CancellationToken ct = default)
    {
        var report = await GetDeliveryOrderReportAsync(from, to, paymentType, status, ct);
        var company = await companySettingService.GetAsync(ct);

        using var wb = new XLWorkbook();
        var ws = wb.Worksheets.Add("Rekap Delivery Order");
        InitSheet(ws);

        const int totalCols = 15;
        WriteReportHeader(
            ws, totalCols, company.CompanyName,
            "LAPORAN REKAPITULASI DELIVERY ORDER (SURAT JALAN BBM)",
            $"Periode Kirim: {report.From:dd/MM/yyyy} s/d {report.To:dd/MM/yyyy}  |  Putih Tunai: {report.Summary.TunaiLiters:N0} L  |  Merah Tempo: {report.Summary.TempoLiters:N0} L  |  Dicetak: {exportedBy}"
        );

        const int headerRow = 5;
        string[] headers =
        [
            "No", "No. DO", "Tgl Kirim", "No. PO", "Customer", "Jenis BBM",
            "Volume (L)", "No. Polisi", "Pengemudi", "Tinggi Tera",
            "Segel Atas / Bawah", "Lembar", "Status", "Penagihan", "Tgl Terima / Penerima"
        ];
        double[] widths = [6, 24, 13, 18, 28, 22, 14, 14, 18, 12, 24, 14, 13, 14, 24];
        WriteTableHeaders(ws, headerRow, headers, widths);

        var r = headerRow + 1;
        for (var i = 0; i < report.Rows.Count; i++)
        {
            var row = report.Rows[i];
            var seals = string.Join(" / ", new[] { row.TopSeal, row.BottomSeal }.Where(s => !string.IsNullOrWhiteSpace(s)));
            var receipt = row.ReceivedDate.HasValue
                ? $"{row.ReceivedDate:dd/MM/yyyy}" + (string.IsNullOrWhiteSpace(row.ReceiverName) ? "" : $" ({row.ReceiverName})")
                : "-";

            ws.Cell(r, 1).Value = i + 1;
            ws.Cell(r, 2).Value = row.DoNo;
            ws.Cell(r, 3).Value = row.SentDate.ToDateTime(TimeOnly.MinValue);
            ws.Cell(r, 4).Value = string.IsNullOrWhiteSpace(row.PoNo) ? "-" : row.PoNo;
            ws.Cell(r, 5).Value = row.CustomerName;
            ws.Cell(r, 6).Value = row.FuelType;
            ws.Cell(r, 7).Value = row.QtyLiter;
            ws.Cell(r, 8).Value = row.PlateNumber;
            ws.Cell(r, 9).Value = row.DriverName;
            ws.Cell(r, 10).Value = row.TankHeight ?? "-";
            ws.Cell(r, 11).Value = string.IsNullOrWhiteSpace(seals) ? "-" : seals;
            ws.Cell(r, 12).Value = row.PaymentType == "TEMPO" ? "MERAH (TEMPO)" : "PUTIH (TUNAI)";
            ws.Cell(r, 13).Value = row.Status.ToUpperInvariant();
            ws.Cell(r, 14).Value = row.IsBilled ? "SUDAH DITAGIH" : "BELUM DITAGIH";
            ws.Cell(r, 15).Value = receipt;

            ws.Cell(r, 1).Style.Alignment.Horizontal = XLAlignmentHorizontalValues.Center;
            ws.Cell(r, 3).Style.NumberFormat.Format = "dd/mm/yyyy";
            ws.Cell(r, 7).Style.NumberFormat.Format = "#,##0 \"L\"";
            ws.Cell(r, 12).Style.Alignment.Horizontal = XLAlignmentHorizontalValues.Center;
            ws.Cell(r, 12).Style.Font.Bold = true;
            if (row.PaymentType == "TEMPO") ws.Cell(r, 12).Style.Font.FontColor = RoseText;

            ws.Cell(r, 13).Style.Alignment.Horizontal = XLAlignmentHorizontalValues.Center;
            ws.Cell(r, 14).Style.Alignment.Horizontal = XLAlignmentHorizontalValues.Center;
            if (row.IsBilled) ws.Cell(r, 14).Style.Font.FontColor = EmeraldText;
            else if (row.Status == "delivered") ws.Cell(r, 14).Style.Font.FontColor = RoseText;

            StyleDataRow(ws, r, totalCols, i % 2 == 1);
            r++;
        }

        ws.Range(r, 1, r, 6).Merge().Value = $"TOTAL ({report.Summary.TotalDos} DO Aktif)";
        ws.Cell(r, 7).Value = report.Summary.TotalLiters;
        ws.Cell(r, 7).Style.NumberFormat.Format = "#,##0 \"L\"";
        ws.Range(r, 8, r, totalCols).Merge().Value =
            $"Diterima: {report.Summary.DeliveredCount} DO  |  Dalam Perjalanan: {report.Summary.DispatchedCount} DO  |  Belum Ditagih: {report.Summary.UnbilledDeliveredCount} DO";
        StyleTotalRow(ws, r, totalCols);

        ws.SheetView.FreezeRows(headerRow);
        return (SaveToBytes(wb), $"Laporan-Delivery-Order_{report.From:yyyyMMdd}-{report.To:yyyyMMdd}.xlsx");
    }

    public async Task<(byte[] Bytes, string FileName)> ExportArAgingReportExcelAsync(
        DateOnly? asOfDate,
        string exportedBy,
        CancellationToken ct = default)
    {
        var report = await GetArAgingReportAsync(asOfDate, ct);
        var company = await companySettingService.GetAsync(ct);

        using var wb = new XLWorkbook();
        var ws = wb.Worksheets.Add("Umur Piutang (AR Aging)");
        InitSheet(ws);

        const int totalCols = 11;
        WriteReportHeader(
            ws, totalCols, company.CompanyName,
            "LAPORAN ANALISA UMUR PIUTANG USAHA (AR AGING)",
            $"Per Tanggal Acuan: {report.AsOfDate:dd/MM/yyyy}  |  Total Piutang Aktif: Rp {report.Summary.TotalOutstanding:N0}  |  Dicetak oleh: {exportedBy} ({NowWib():dd/MM/yyyy HH:mm} WIB)"
        );

        const int headerRow = 5;
        string[] headers =
        [
            "No", "No. Invoice", "Customer", "Tgl Invoice", "Jatuh Tempo",
            "Total Tagihan (Rp)", "Terbayar (Rp)", "Belum Jatuh Tempo",
            "Lewat 1-30 Hari", "Lewat 31-60 Hari", "Lewat > 60 Hari"
        ];
        double[] widths = [6, 24, 30, 13, 13, 19, 18, 19, 18, 18, 18];
        WriteTableHeaders(ws, headerRow, headers, widths);

        var r = headerRow + 1;
        for (var i = 0; i < report.Rows.Count; i++)
        {
            var row = report.Rows[i];
            ws.Cell(r, 1).Value = i + 1;
            ws.Cell(r, 2).Value = row.InvoiceNo;
            ws.Cell(r, 3).Value = row.CustomerName;
            ws.Cell(r, 4).Value = row.InvoiceDate.ToDateTime(TimeOnly.MinValue);
            ws.Cell(r, 5).Value = row.DueDate.ToDateTime(TimeOnly.MinValue);
            ws.Cell(r, 6).Value = row.TotalAmount;
            ws.Cell(r, 7).Value = row.PaidAmount;
            ws.Cell(r, 8).Value = row.AgingBucket == "CURRENT" ? row.RemainingAmount : 0m;
            ws.Cell(r, 9).Value = row.AgingBucket == "1-30" ? row.RemainingAmount : 0m;
            ws.Cell(r, 10).Value = row.AgingBucket == "31-60" ? row.RemainingAmount : 0m;
            ws.Cell(r, 11).Value = row.AgingBucket == ">60" ? row.RemainingAmount : 0m;

            ws.Cell(r, 1).Style.Alignment.Horizontal = XLAlignmentHorizontalValues.Center;
            ws.Cell(r, 4).Style.NumberFormat.Format = "dd/mm/yyyy";
            ws.Cell(r, 5).Style.NumberFormat.Format = "dd/mm/yyyy";
            for (var c = 6; c <= 11; c++)
                ws.Cell(r, c).Style.NumberFormat.Format = "\"Rp \"#,##0";

            if (row.AgingBucket is "31-60" or ">60")
                ws.Cell(r, row.AgingBucket == "31-60" ? 10 : 11).Style.Font.FontColor = RoseText;

            StyleDataRow(ws, r, totalCols, i % 2 == 1);
            r++;
        }

        ws.Range(r, 1, r, 5).Merge().Value = $"TOTAL PIUTANG ({report.Summary.TotalInvoices} Faktur)";
        ws.Cell(r, 6).Value = report.Rows.Sum(x => x.TotalAmount);
        ws.Cell(r, 7).Value = report.Rows.Sum(x => x.PaidAmount);
        ws.Cell(r, 8).Value = report.Summary.CurrentAmount;
        ws.Cell(r, 9).Value = report.Summary.Bucket1To30;
        ws.Cell(r, 10).Value = report.Summary.Bucket31To60;
        ws.Cell(r, 11).Value = report.Summary.BucketOver60;
        for (var c = 6; c <= 11; c++)
            ws.Cell(r, c).Style.NumberFormat.Format = "\"Rp \"#,##0";
        StyleTotalRow(ws, r, totalCols);

        ws.SheetView.FreezeRows(headerRow);
        return (SaveToBytes(wb), $"Laporan-Umur-Piutang_{report.AsOfDate:yyyyMMdd}.xlsx");
    }

    private static void InitSheet(IXLWorksheet ws)
    {
        ws.Style.Font.FontName = "Calibri";
        ws.Style.Font.FontSize = 10;
    }

    private static void WriteReportHeader(
        IXLWorksheet ws,
        int totalCols,
        string companyName,
        string title,
        string subtitle)
    {
        var r1 = ws.Range(1, 1, 1, totalCols).Merge();
        r1.Value = companyName.ToUpperInvariant();
        r1.Style.Font.Bold = true;
        r1.Style.Font.FontSize = 14;
        r1.Style.Font.FontColor = NavyHeader;

        var r2 = ws.Range(2, 1, 2, totalCols).Merge();
        r2.Value = title;
        r2.Style.Font.Bold = true;
        r2.Style.Font.FontSize = 11;
        r2.Style.Font.FontColor = AccentBlue;

        var r3 = ws.Range(3, 1, 3, totalCols).Merge();
        r3.Value = subtitle;
        r3.Style.Font.Italic = true;
        r3.Style.Font.FontSize = 9.5;
        r3.Style.Font.FontColor = XLColor.FromHtml("#475569");

        ws.Row(1).Height = 22;
        ws.Row(2).Height = 18;
        ws.Row(3).Height = 16;
        ws.Row(4).Height = 8;
    }

    private static void WriteTableHeaders(
        IXLWorksheet ws,
        int headerRow,
        string[] headers,
        double[] widths)
    {
        for (var i = 0; i < headers.Length; i++)
        {
            ws.Cell(headerRow, i + 1).Value = headers[i];
            ws.Column(i + 1).Width = widths[i];
        }

        var range = ws.Range(headerRow, 1, headerRow, headers.Length);
        range.Style.Fill.BackgroundColor = NavyHeader;
        range.Style.Font.FontColor = XLColor.White;
        range.Style.Font.Bold = true;
        range.Style.Alignment.Horizontal = XLAlignmentHorizontalValues.Center;
        range.Style.Alignment.Vertical = XLAlignmentVerticalValues.Center;
        range.Style.Alignment.WrapText = true;
        ws.Row(headerRow).Height = 26;
    }

    private static void StyleDataRow(IXLWorksheet ws, int row, int totalCols, bool striped)
    {
        var range = ws.Range(row, 1, row, totalCols);
        if (striped) range.Style.Fill.BackgroundColor = SoftSlateBg;
        range.Style.Alignment.Vertical = XLAlignmentVerticalValues.Center;
        range.Style.Border.OutsideBorder = XLBorderStyleValues.Thin;
        range.Style.Border.InsideBorder = XLBorderStyleValues.Thin;
        range.Style.Border.OutsideBorderColor = BorderColor;
        range.Style.Border.InsideBorderColor = BorderColor;
        ws.Row(row).Height = 20;
    }

    private static void StyleTotalRow(IXLWorksheet ws, int row, int totalCols)
    {
        var range = ws.Range(row, 1, row, totalCols);
        range.Style.Fill.BackgroundColor = TotalRowBg;
        range.Style.Font.Bold = true;
        range.Style.Font.FontColor = NavyHeader;
        range.Style.Alignment.Vertical = XLAlignmentVerticalValues.Center;
        range.Style.Border.TopBorder = XLBorderStyleValues.Medium;
        range.Style.Border.BottomBorder = XLBorderStyleValues.Double;
        range.Style.Border.OutsideBorderColor = NavyHeader;
        range.Style.Border.InsideBorder = XLBorderStyleValues.Thin;
        range.Style.Border.InsideBorderColor = BorderColor;
        ws.Row(row).Height = 24;
    }

    private static byte[] SaveToBytes(XLWorkbook wb)
    {
        using var ms = new MemoryStream();
        wb.SaveAs(ms);
        return ms.ToArray();
    }
}

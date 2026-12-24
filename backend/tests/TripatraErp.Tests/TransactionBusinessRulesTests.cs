using Microsoft.EntityFrameworkCore;
using TripatraErp.Api.Modules.Billing.Dtos;
using TripatraErp.Api.Modules.Billing.Services;
using TripatraErp.Api.Modules.DeliveryOrders.Dtos;
using TripatraErp.Api.Modules.DeliveryOrders.Services;
using TripatraErp.Api.Modules.MasterData.Entities;
using TripatraErp.Api.Modules.MasterData.Services;
using TripatraErp.Api.Modules.Quotations.Dtos;
using TripatraErp.Api.Modules.Quotations.Services;
using TripatraErp.Api.Shared.Data;
using TripatraErp.Api.Shared.Services;

namespace TripatraErp.Tests;

public sealed class TransactionBusinessRulesTests
{
    private sealed record TestHarness(
        AppDbContext Db,
        InvoiceService Invoices,
        DeliveryOrderService DeliveryOrders,
        QuotationService Quotations,
        long CustomerAId,
        long CustomerBId,
        long ProductId,
        long VehicleId,
        long DriverId,
        long BankId
    ) : IDisposable
    {
        public void Dispose() => Db.Dispose();
    }

    private static async Task<TestHarness> CreateHarnessAsync()
    {
        var options = new DbContextOptionsBuilder<AppDbContext>()
            .UseInMemoryDatabase($"tripatra_qa_{Guid.NewGuid():N}")
            .Options;

        var db = new AppDbContext(options);

        var customerA = new Customer
        {
            Code = "CUST-001",
            Name = "PT. MITRA TAMBANG A",
            Address = "Jl. Raya Pangkalpinang No. 1",
            Npwp = "01.234.567.8-304.000",
            PicTitle = "DIREKTUR",
            DefaultPaymentTerm = "TEMPO",
            DefaultTempoDays = 14,
            IsActive = true
        };
        var customerB = new Customer
        {
            Code = "CUST-002",
            Name = "PT. MITRA PERKEBUNAN B",
            Address = "Jl. Raya Sungailiat No. 2",
            Npwp = "02.345.678.9-304.000",
            PicTitle = "PURCHASING",
            DefaultPaymentTerm = "COD",
            DefaultTempoDays = 0,
            IsActive = true
        };
        var product = new Product
        {
            Code = "SOLAR-IND",
            Name = "Solar Industri (HSD)",
            Unit = "Liter",
            DefaultPrice = 15_500m,
            IsTaxable = true,
            IsActive = true
        };
        var vehicle = new Vehicle
        {
            PlateNumber = "BN 8801 PA",
            VehicleType = "Truk Tangki 10 KL",
            CapacityLiter = 10_000m,
            IsActive = true
        };
        var driver = new Driver
        {
            Name = "BUDI SANTOSO",
            Phone = "081234567890",
            IsActive = true
        };
        var bank = new BankAccount
        {
            BankName = "BCA",
            AccountNumber = "1234567890",
            AccountHolder = "PT. TRIPATRA ENERGI SANJAYA",
            ShowOnQuotation = true,
            ShowOnInvoice = true,
            SortOrder = 1,
            IsActive = true
        };

        db.Customers.AddRange(customerA, customerB);
        db.Products.Add(product);
        db.Vehicles.Add(vehicle);
        db.Drivers.Add(driver);
        db.BankAccounts.Add(bank);
        await db.SaveChangesAsync();

        var docNumbers = new DocumentNumberService(db);
        var terbilang = new TerbilangService();
        var calcService = new InvoiceCalculationService(terbilang);
        var companyService = new CompanySettingService(db);

        return new TestHarness(
            Db: db,
            Invoices: new InvoiceService(db, docNumbers, calcService, companyService),
            DeliveryOrders: new DeliveryOrderService(db, docNumbers, companyService),
            Quotations: new QuotationService(db, docNumbers, companyService),
            CustomerAId: customerA.Id,
            CustomerBId: customerB.Id,
            ProductId: product.Id,
            VehicleId: vehicle.Id,
            DriverId: driver.Id,
            BankId: bank.Id
        );
    }

    private static UpsertDeliveryOrderRequest BuildDoRequest(
        TestHarness h,
        long customerId,
        DateOnly? sentDate = null,
        long? quotationId = null,
        decimal qtyLiter = 5_000m) => new(
        SentDate: sentDate ?? new DateOnly(2026, 12, 10),
        PoNo: "PO-2026-001",
        QuotationId: quotationId,
        CustomerId: customerId,
        CustomerAddress: null,
        ProductId: h.ProductId,
        VehicleId: h.VehicleId,
        DriverId: h.DriverId,
        QtyLiter: qtyLiter,
        TankHeight: "150 cm",
        TopSeal: "S-1001",
        BottomSeal: "S-1002",
        PaymentType: "TEMPO",
        Notes: null
    );

    private static UpsertInvoiceRequest BuildInvoiceRequest(
        TestHarness h,
        long customerId,
        long? doId,
        DateOnly? invoiceDate = null,
        DateOnly? dueDate = null,
        decimal qtyLiter = 5_000m,
        decimal inputPrice = 15_500m,
        long? quotationId = null) => new(
        InvoiceDate: invoiceDate ?? new DateOnly(2026, 12, 12),
        DueDate: dueDate ?? new DateOnly(2026, 12, 26),
        CustomerId: customerId,
        QuotationId: quotationId,
        PoNo: "PO-2026-001",
        PaymentMethod: "Transfer Bank",
        TaxMode: "inclusive",
        PpnRate: 11m,
        Notes: null,
        Items:
        [
            new UpsertInvoiceItemRequest(
                DeliveryOrderId: doId,
                ProductId: h.ProductId,
                DescriptionSnapshot: "Solar Industri (HSD)",
                QtyLiter: qtyLiter,
                InputPrice: inputPrice)
        ]
    );

    [Fact]
    public async Task CreateInvoice_ShouldPreventDoubleBilling_AndAllowRebillingAfterVoid()
    {
        using var h = await CreateHarnessAsync();

        var (doItem, doErr) = await h.DeliveryOrders.CreateAsync(BuildDoRequest(h, h.CustomerAId), userId: 1);
        Assert.Null(doErr);
        Assert.NotNull(doItem);

        // Invoice pertama berhasil menagih DO
        var (inv1, inv1Err) = await h.Invoices.CreateAsync(
            BuildInvoiceRequest(h, h.CustomerAId, doItem!.Id), userId: 1);
        Assert.Null(inv1Err);
        Assert.NotNull(inv1);
        Assert.Equal("001/INV/TES/XII/2026", inv1!.InvoiceNo);

        // Invoice kedua menagih DO yang sama wajib DITOLAK (anti double-billing)
        var (inv2, inv2Err) = await h.Invoices.CreateAsync(
            BuildInvoiceRequest(h, h.CustomerAId, doItem.Id), userId: 1);
        Assert.Null(inv2);
        Assert.NotNull(inv2Err);
        Assert.Contains("sudah pernah ditagihkan", inv2Err, StringComparison.OrdinalIgnoreCase);

        // Setelah Invoice pertama di-VOID, DO otomatis bebas dan boleh ditagih ulang
        var (voided, notFound, voidErr) = await h.Invoices.VoidAsync(inv1.Id);
        Assert.False(notFound);
        Assert.Null(voidErr);
        Assert.Equal("void", voided!.PaymentStatus);

        var (inv3, inv3Err) = await h.Invoices.CreateAsync(
            BuildInvoiceRequest(h, h.CustomerAId, doItem.Id), userId: 1);
        Assert.Null(inv3Err);
        Assert.NotNull(inv3);
        Assert.Equal("002/INV/TES/XII/2026", inv3!.InvoiceNo);
    }

    [Fact]
    public async Task CreateInvoice_ShouldRejectCrossCustomerDo_CancelledDo_DraftDo_AndDuplicateDo()
    {
        using var h = await CreateHarnessAsync();

        var (doCustB, _) = await h.DeliveryOrders.CreateAsync(BuildDoRequest(h, h.CustomerBId), userId: 1);
        var (doCustA, _) = await h.DeliveryOrders.CreateAsync(BuildDoRequest(h, h.CustomerAId), userId: 1);

        // 1. DO milik Customer B tidak boleh ditagih ke Customer A
        var (_, crossErr) = await h.Invoices.CreateAsync(
            BuildInvoiceRequest(h, h.CustomerAId, doCustB!.Id), userId: 1);
        Assert.NotNull(crossErr);
        Assert.Contains("milik customer lain", crossErr, StringComparison.OrdinalIgnoreCase);

        // 2. DO duplikat di dalam 1 request Invoice yang sama wajib ditolak
        var dupReq = BuildInvoiceRequest(h, h.CustomerAId, doCustA!.Id) with
        {
            Items =
            [
                new UpsertInvoiceItemRequest(doCustA.Id, h.ProductId, "Solar 1", 2_500m, 15_500m),
                new UpsertInvoiceItemRequest(doCustA.Id, h.ProductId, "Solar 2", 2_500m, 15_500m)
            ]
        };
        var (_, dupErr) = await h.Invoices.CreateAsync(dupReq, userId: 1);
        Assert.NotNull(dupErr);
        Assert.Contains("duplikat", dupErr, StringComparison.OrdinalIgnoreCase);

        // 3. DO berstatus draft tidak boleh ditagih
        await h.DeliveryOrders.UpdateStatusAsync(doCustA.Id, new UpdateDeliveryOrderStatusRequest("draft", null, null));
        var (_, draftErr) = await h.Invoices.CreateAsync(
            BuildInvoiceRequest(h, h.CustomerAId, doCustA.Id), userId: 1);
        Assert.NotNull(draftErr);
        Assert.Contains("DRAFT", draftErr, StringComparison.OrdinalIgnoreCase);

        // 4. DO berstatus cancelled tidak boleh ditagih
        await h.DeliveryOrders.UpdateStatusAsync(doCustA.Id, new UpdateDeliveryOrderStatusRequest("cancelled", null, null));
        var (_, cancelErr) = await h.Invoices.CreateAsync(
            BuildInvoiceRequest(h, h.CustomerAId, doCustA.Id), userId: 1);
        Assert.NotNull(cancelErr);
        Assert.Contains("CANCELLED", cancelErr, StringComparison.OrdinalIgnoreCase);
    }

    [Fact]
    public async Task CreateInvoice_ShouldRejectInvalidDatesZeroQtyOrZeroPrice()
    {
        using var h = await CreateHarnessAsync();

        var (_, dueErr) = await h.Invoices.CreateAsync(
            BuildInvoiceRequest(h, h.CustomerAId, null,
                invoiceDate: new DateOnly(2026, 12, 20),
                dueDate: new DateOnly(2026, 12, 10)),
            userId: 1);
        Assert.NotNull(dueErr);
        Assert.Contains("jatuh tempo", dueErr, StringComparison.OrdinalIgnoreCase);

        var (_, qtyErr) = await h.Invoices.CreateAsync(
            BuildInvoiceRequest(h, h.CustomerAId, null, qtyLiter: 0m), userId: 1);
        Assert.NotNull(qtyErr);

        var (_, priceErr) = await h.Invoices.CreateAsync(
            BuildInvoiceRequest(h, h.CustomerAId, null, inputPrice: 0m), userId: 1);
        Assert.NotNull(priceErr);
    }

    [Fact]
    public async Task InvoicePayments_ShouldEnforceAntiOverpayment_Locking_AndVoidBeforeArchive()
    {
        using var h = await CreateHarnessAsync();

        // Total tagihan = 1.000 L x Rp 15.500 (inclusive) = Rp 15.500.000
        var (inv, err) = await h.Invoices.CreateAsync(
            BuildInvoiceRequest(h, h.CustomerAId, null, qtyLiter: 1_000m, inputPrice: 15_500m), userId: 1);
        Assert.Null(err);
        Assert.Equal(15_500_000m, inv!.TotalAmount);

        // Invoice unpaid tidak boleh langsung diarsipkan (wajib VOID)
        var (_, archiveUnpaidErr) = await h.Invoices.ArchiveAsync(inv.Id);
        Assert.NotNull(archiveUnpaidErr);
        Assert.Contains("VOID", archiveUnpaidErr, StringComparison.OrdinalIgnoreCase);

        // Cicilan tahap 1 (Rp 5.000.000) -> status partial
        var (afterPay1, _, pay1Err) = await h.Invoices.AddPaymentAsync(
            inv.Id,
            new CreateInvoicePaymentRequest(h.BankId, new DateOnly(2026, 12, 15), 5_000_000m, "TRF-01", "DP"),
            userId: 1);
        Assert.Null(pay1Err);
        Assert.Equal("partial", afterPay1!.PaymentStatus);
        Assert.Equal(10_500_000m, afterPay1.RemainingAmount);

        // Overpayment (Rp 10.500.001 > sisa Rp 10.500.000) wajib ditolak
        var (_, _, overpayErr) = await h.Invoices.AddPaymentAsync(
            inv.Id,
            new CreateInvoicePaymentRequest(h.BankId, new DateOnly(2026, 12, 16), 10_500_001m, "TRF-02", null),
            userId: 1);
        Assert.NotNull(overpayErr);
        Assert.Contains("melebihi sisa tagihan", overpayErr, StringComparison.OrdinalIgnoreCase);

        // Invoice yang sudah punya pembayaran terkunci dari edit & VOID
        var (_, _, editLockedErr) = await h.Invoices.UpdateAsync(
            inv.Id, BuildInvoiceRequest(h, h.CustomerAId, null, qtyLiter: 2_000m));
        Assert.NotNull(editLockedErr);

        var (_, _, voidLockedErr) = await h.Invoices.VoidAsync(inv.Id);
        Assert.NotNull(voidLockedErr);
        Assert.Contains("hapus riwayat pembayaran", voidLockedErr, StringComparison.OrdinalIgnoreCase);

        // Pelunasan tepat sisa -> status paid, pembayaran tambahan ditolak
        var (afterPay2, _, pay2Err) = await h.Invoices.AddPaymentAsync(
            inv.Id,
            new CreateInvoicePaymentRequest(h.BankId, new DateOnly(2026, 12, 18), 10_500_000m, "TRF-03", "Lunas"),
            userId: 1);
        Assert.Null(pay2Err);
        Assert.Equal("paid", afterPay2!.PaymentStatus);
        Assert.Equal(0m, afterPay2.RemainingAmount);

        var (_, _, extraPayErr) = await h.Invoices.AddPaymentAsync(
            inv.Id,
            new CreateInvoicePaymentRequest(h.BankId, new DateOnly(2026, 12, 19), 1m, "TRF-04", null),
            userId: 1);
        Assert.NotNull(extraPayErr);
        Assert.Contains("LUNAS", extraPayErr, StringComparison.OrdinalIgnoreCase);

        // Hapus kedua pembayaran -> kembali unpaid -> baru boleh VOID -> baru boleh Archive
        foreach (var p in afterPay2.Payments)
        {
            var (_, _, delErr) = await h.Invoices.DeletePaymentAsync(inv.Id, p.Id);
            Assert.Null(delErr);
        }

        var (afterVoid, _, voidOkErr) = await h.Invoices.VoidAsync(inv.Id);
        Assert.Null(voidOkErr);
        Assert.Equal("void", afterVoid!.PaymentStatus);

        var (archiveNotFound, archiveOkErr) = await h.Invoices.ArchiveAsync(inv.Id);
        Assert.False(archiveNotFound);
        Assert.Null(archiveOkErr);
    }

    [Fact]
    public async Task DeliveryOrder_WhenLinkedToActiveInvoice_ShouldBlockEditCancelRevertArchive_ButAllowConfirmDelivered()
    {
        using var h = await CreateHarnessAsync();

        var sentDate = new DateOnly(2026, 12, 10);
        var (doItem, _) = await h.DeliveryOrders.CreateAsync(
            BuildDoRequest(h, h.CustomerAId, sentDate: sentDate), userId: 1);
        Assert.Equal("dispatched", doItem!.Status);

        var (inv, invErr) = await h.Invoices.CreateAsync(
            BuildInvoiceRequest(h, h.CustomerAId, doItem.Id), userId: 1);
        Assert.Null(invErr);

        // 1. Edit DO tertagih wajib ditolak
        var (_, _, editErr) = await h.DeliveryOrders.UpdateAsync(
            doItem.Id, BuildDoRequest(h, h.CustomerAId, qtyLiter: 9_000m));
        Assert.NotNull(editErr);
        Assert.Contains("sudah tertagih", editErr, StringComparison.OrdinalIgnoreCase);

        // 2. Cancel DO tertagih wajib ditolak
        var (_, _, cancelErr) = await h.DeliveryOrders.UpdateStatusAsync(
            doItem.Id, new UpdateDeliveryOrderStatusRequest("cancelled", null, null));
        Assert.NotNull(cancelErr);
        Assert.Contains("sudah tertagih", cancelErr, StringComparison.OrdinalIgnoreCase);

        // 3. Revert ke draft wajib ditolak
        var (_, _, draftErr) = await h.DeliveryOrders.UpdateStatusAsync(
            doItem.Id, new UpdateDeliveryOrderStatusRequest("draft", null, null));
        Assert.NotNull(draftErr);

        // 4. Arsip DO tertagih wajib ditolak
        var (_, archiveErr) = await h.DeliveryOrders.ArchiveAsync(doItem.Id);
        Assert.NotNull(archiveErr);

        // 5. Konfirmasi terima dengan tanggal sebelum tanggal kirim wajib ditolak
        var (_, _, badDateErr) = await h.DeliveryOrders.UpdateStatusAsync(
            doItem.Id, new UpdateDeliveryOrderStatusRequest("delivered", sentDate.AddDays(-1), "HENDRA"));
        Assert.NotNull(badDateErr);
        Assert.Contains("lebih awal", badDateErr, StringComparison.OrdinalIgnoreCase);

        // 6. Konfirmasi terima (dispatched -> delivered) dengan tanggal valid DIIZINKAN
        var (delivered, _, deliverErr) = await h.DeliveryOrders.UpdateStatusAsync(
            doItem.Id, new UpdateDeliveryOrderStatusRequest("delivered", sentDate.AddDays(1), "hendra"));
        Assert.Null(deliverErr);
        Assert.Equal("delivered", delivered!.Status);
        Assert.Equal("HENDRA", delivered.ReceiverName);

        // 7. Setelah delivered, tidak bisa diturunkan lagi ke dispatched selama masih tertagih
        var (_, _, revertDeliveredErr) = await h.DeliveryOrders.UpdateStatusAsync(
            doItem.Id, new UpdateDeliveryOrderStatusRequest("dispatched", null, null));
        Assert.NotNull(revertDeliveredErr);

        // 8. Setelah Invoice di-VOID, DO kembali tidak terikat invoice (tetapi status delivered tetap tidak bisa diarsipkan)
        await h.Invoices.VoidAsync(inv!.Id);
        var (_, archiveDeliveredErr) = await h.DeliveryOrders.ArchiveAsync(doItem.Id);
        Assert.NotNull(archiveDeliveredErr);
        Assert.Contains("Delivered", archiveDeliveredErr, StringComparison.OrdinalIgnoreCase);
    }

    [Fact]
    public async Task Quotation_WhenApprovedAndReferencedByDo_ShouldLockStatusAndArchive_AndRejectExpiredUse()
    {
        using var h = await CreateHarnessAsync();

        var qReq = new UpsertQuotationRequest(
            QuotationDate: new DateOnly(2026, 12, 1),
            ValidUntil: new DateOnly(2026, 12, 31),
            CustomerId: h.CustomerAId,
            Subject: "Penawaran Harga Solar Industri Periode Desember",
            RegionNote: "Bangka Belitung",
            MinOrderLiter: 5_000,
            LeadTimeDays: 1,
            TermsNotes: null,
            Items:
            [
                new UpsertQuotationItemRequest(h.ProductId, 15_500m, 11m, true, "TEMPO", 14)
            ]
        );

        var (sph, sphErr) = await h.Quotations.CreateAsync(qReq, userId: 1);
        Assert.Null(sphErr);
        Assert.Equal("001/TES-SPH/XII/2026", sph!.QuotationNo);

        // Setujui SPH lalu pakai di DO milik Customer A
        await h.Quotations.UpdateStatusAsync(sph.Id, "approved");

        // Customer B tidak boleh memakai SPH milik Customer A
        var (_, wrongCustDoErr) = await h.DeliveryOrders.CreateAsync(
            BuildDoRequest(h, h.CustomerBId, quotationId: sph.Id), userId: 1);
        Assert.NotNull(wrongCustDoErr);
        Assert.Contains("bukan milik customer ini", wrongCustDoErr, StringComparison.OrdinalIgnoreCase);

        // Customer A berhasil membuat DO dari SPH
        var (_, validDoErr) = await h.DeliveryOrders.CreateAsync(
            BuildDoRequest(h, h.CustomerAId, quotationId: sph.Id), userId: 1);
        Assert.Null(validDoErr);

        // SPH yang sudah terpakai DO aktif tidak boleh di-revert ke draft/rejected atau diarsipkan
        var (_, _, revertErr) = await h.Quotations.UpdateStatusAsync(sph.Id, "draft");
        Assert.NotNull(revertErr);
        Assert.Contains("terkunci", revertErr, StringComparison.OrdinalIgnoreCase);

        var (_, archiveErr) = await h.Quotations.ArchiveAsync(sph.Id);
        Assert.NotNull(archiveErr);

        // SPH berstatus expired tidak boleh dijadikan referensi DO baru
        var (sph2, _) = await h.Quotations.CreateAsync(qReq, userId: 1);
        await h.Quotations.UpdateStatusAsync(sph2!.Id, "expired");
        var (_, expiredDoErr) = await h.DeliveryOrders.CreateAsync(
            BuildDoRequest(h, h.CustomerAId, quotationId: sph2.Id), userId: 1);
        Assert.NotNull(expiredDoErr);
        Assert.Contains("EXPIRED", expiredDoErr, StringComparison.OrdinalIgnoreCase);
    }

    [Fact]
    public async Task DocumentNumberService_ShouldIncrementPerMonth_AndResetOnNewMonth()
    {
        using var h = await CreateHarnessAsync();
        var docNumbers = new DocumentNumberService(h.Db);

        var dec1 = await docNumbers.GenerateAsync(DocumentNumberService.TypeInvoice, new DateOnly(2026, 12, 1));
        var dec2 = await docNumbers.GenerateAsync(DocumentNumberService.TypeInvoice, new DateOnly(2026, 12, 24));
        var jan1 = await docNumbers.GenerateAsync(DocumentNumberService.TypeInvoice, new DateOnly(2027, 1, 2));

        Assert.Equal("001/INV/TES/XII/2026", dec1);
        Assert.Equal("002/INV/TES/XII/2026", dec2);
        Assert.Equal("001/INV/TES/I/2027", jan1);
    }
}

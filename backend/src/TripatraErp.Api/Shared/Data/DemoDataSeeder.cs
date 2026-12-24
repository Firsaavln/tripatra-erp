using Microsoft.EntityFrameworkCore;
using TripatraErp.Api.Modules.Auth.Entities;
using TripatraErp.Api.Modules.Billing.Entities;
using TripatraErp.Api.Modules.Billing.Services;
using TripatraErp.Api.Modules.DeliveryOrders.Entities;
using TripatraErp.Api.Modules.MasterData.Entities;
using TripatraErp.Api.Modules.Quotations.Entities;
using TripatraErp.Api.Shared.Services;

namespace TripatraErp.Api.Shared.Data;

public static class DemoDataSeeder
{
    public static async Task SeedAsync(
        AppDbContext db,
        DocumentNumberService docNumbers,
        InvoiceCalculationService invoiceCalc,
        CancellationToken ct = default)
    {
        await DbSeeder.SeedAsync(db, ct);

        // Idempoten: cegah duplikasi jika data dummy 2025 sudah pernah di-seed
        var alreadySeeded = await db.Invoices.AsNoTracking()
            .AnyAsync(i => i.InvoiceDate < new DateOnly(2026, 1, 1), ct);
        if (alreadySeeded)
        {
            Console.WriteLine("[DemoDataSeeder] Data dummy 2 tahun (2025-2026) sudah ada di database. Dilewati.");
            return;
        }

        var rng = new Random(20261224); // Deterministik agar hasil konsisten
        var anchorToday = new DateOnly(2026, 12, 24);

        Console.WriteLine("[DemoDataSeeder] Mulai membuat data dummy 24 bulan (Jan 2025 - Des 2026)...");

        // 1. Tambah User Multi-Role (Password semua akun demo: Password123!)
        var demoUsers = new (string Name, string Email, string Role, bool IsActive)[]
        {
            ("Rina Kusuma", "admin.ops@tripatra.co.id", "admin", true),
            ("Dewi Lestari", "finance@tripatra.co.id", "finance", true),
            ("Hendra Wijaya", "ops@tripatra.co.id", "operasional", true),
            ("Ulfin Sanjaya (Direksi)", "direksi@tripatra.co.id", "viewer", true),
            ("Fajar Pratama (Eks-Staf)", "fajar.resign@tripatra.co.id", "operasional", false)
        };

        var defaultHash = BCrypt.Net.BCrypt.HashPassword("Password123!", workFactor: 11);
        foreach (var u in demoUsers)
        {
            if (!await db.Users.AnyAsync(x => x.Email == u.Email, ct))
            {
                db.Users.Add(new User
                {
                    Name = u.Name,
                    Email = u.Email,
                    PasswordHash = defaultHash,
                    Role = u.Role,
                    IsActive = u.IsActive,
                    TokenVersion = u.IsActive ? 1 : 2,
                    CreatedAt = DateTime.UtcNow.AddMonths(-24),
                    UpdatedAt = DateTime.UtcNow
                });
            }
        }
        await db.SaveChangesAsync(ct);

        var adminUser = await db.Users.AsNoTracking().FirstAsync(u => u.Role == "superadmin", ct);
        var financeUser = await db.Users.AsNoTracking().FirstOrDefaultAsync(u => u.Role == "finance", ct) ?? adminUser;
        var opsUser = await db.Users.AsNoTracking().FirstOrDefaultAsync(u => u.Role == "operasional" && u.IsActive, ct) ?? adminUser;

        // 2. Lengkapi Master Produk & Riwayat Harga BBM 24 Bulan
        var extraProducts = new Product[]
        {
            new() { Code = "MFO-180", Name = "MARINE FUEL OIL (MFO 180)", Unit = "LITER", DefaultPrice = 19850m, IsTaxable = true, IsActive = true },
            new() { Code = "DEX-IND", Name = "PERTAMINA DEX INDUSTRI", Unit = "LITER", DefaultPrice = 24900m, IsTaxable = true, IsActive = true }
        };
        foreach (var prod in extraProducts)
        {
            if (!await db.Products.IgnoreQueryFilters().AnyAsync(p => p.Code == prod.Code, ct))
                db.Products.Add(prod);
        }
        await db.SaveChangesAsync(ct);

        var products = await db.Products.Where(p => p.IsActive).OrderBy(p => p.Id).ToListAsync(ct);
        var solarProduct = products.First(p => p.Code == "SOLAR-IND");

        // Riwayat fluktuasi harga BBM Solar Industri 24 bulan (Rp 19.600 -> Rp 23.200)
        var existingHistDates = (await db.FuelPriceHistories.AsNoTracking()
            .Where(h => h.ProductId == solarProduct.Id)
            .Select(h => h.EffectiveDate)
            .ToListAsync(ct)).ToHashSet();

        var monthlySolarPrices = new Dictionary<(int Year, int Month), decimal>();
        for (var mIdx = 0; mIdx < 24; mIdx++)
        {
            var monthDate = new DateOnly(2025, 1, 1).AddMonths(mIdx);
            var trend = 19600m + (mIdx * 150m) + ((mIdx % 4 == 2) ? 250m : -100m);
            var price = Math.Round(trend / 50m, 0) * 50m;
            if (monthDate.Year == 2026 && monthDate.Month == 12) price = 23200m;
            monthlySolarPrices[(monthDate.Year, monthDate.Month)] = price;

            var effDate = new DateOnly(monthDate.Year, monthDate.Month, 1);
            if (!existingHistDates.Contains(effDate))
            {
                db.FuelPriceHistories.Add(new FuelPriceHistory
                {
                    ProductId = solarProduct.Id,
                    EffectiveDate = effDate,
                    PriceInclTax = price,
                    PpnRate = 11.00m,
                    Notes = $"Penyesuaian harga indeks BBM industri periode {effDate:MMMM yyyy}",
                    CreatedBy = adminUser.Id,
                    CreatedAt = DateTime.SpecifyKind(effDate.ToDateTime(new TimeOnly(2, 0)), DateTimeKind.Utc)
                });
            }
        }
        await db.SaveChangesAsync(ct);

        // 3. Lengkapi Master Customer B2B (Total 10 Customer lintas sektor)
        var extraCustomers = new Customer[]
        {
            new() { Code = "CUST-004", Name = "PT. TIMAH KARYA MANDIRI", PicTitle = "Manajer Procurement", PicName = "Ir. Agus Salim", Address = "JL. JEND. SUDIRMAN NO. 45, SUNGAI LIAT, BANGKA", Npwp = "01.342.881.2-304.000", Phone = "0812-7100-2211", Email = "procurement@timahkarya.co.id", DefaultPaymentTerm = "TEMPO", DefaultTempoDays = 30, IsActive = true },
            new() { Code = "CUST-005", Name = "PT. SAWIT NUSANTARA SEJAHTERA", PicTitle = "Direktur Operasional", PicName = "Bambang Hartono", Address = "DESA PUDING BESAR, KAB. BANGKA, KEP. BANGKA BELITUNG", Npwp = "02.884.119.5-304.000", Phone = "0813-6620-9910", Email = "ap@sawitnusantara.co.id", DefaultPaymentTerm = "TEMPO", DefaultTempoDays = 14, IsActive = true },
            new() { Code = "CUST-006", Name = "CV. BAHARI LOGISTIK PRIMA", PicTitle = "Pimpinan", PicName = "Capt. Ridwan", Address = "KAWASAN PELABUHAN PANGKALBALAM, PANGKALPINANG", Npwp = "31.552.701.8-304.000", Phone = "0811-7188-404", Email = "ops@baharilogistik.id", DefaultPaymentTerm = "COD", DefaultTempoDays = 0, IsActive = true },
            new() { Code = "CUST-007", Name = "PT. KONSTRUKSI JAYA BANGKA", PicTitle = "Project Manager", PicName = "Dedi Kurniawan", Address = "JL. SOEKARNO HATTA KM 6, PANGKALPINANG", Npwp = "03.719.442.1-304.000", Phone = "0821-7900-5512", Email = "finance@konstruksibangka.co.id", DefaultPaymentTerm = "TEMPO", DefaultTempoDays = 30, IsActive = true },
            new() { Code = "CUST-008", Name = "PT. SINAR MINERAL PERKASA", PicTitle = "Kepala Site", PicName = "Yusuf Mahendra", Address = "KEC. KOBA, KAB. BANGKA TENGAH", Npwp = "01.998.210.4-304.000", Phone = "0812-7881-3302", Email = "site.koba@sinarmineral.co.id", DefaultPaymentTerm = "TEMPO", DefaultTempoDays = 45, IsActive = true },
            new() { Code = "CUST-009", Name = "CV. MANDIRI BETON READYMIIX", PicTitle = "Pimpinan", PicName = "Hendra Gunawan", Address = "JL. RAYA AIR ITAM NO. 18, PANGKALPINANG", Npwp = "74.221.609.3-304.000", Phone = "0852-6811-7721", Email = "admin@mandiribeton.co.id", DefaultPaymentTerm = "COD", DefaultTempoDays = 0, IsActive = true },
            new() { Code = "CUST-010", Name = "PT. PELAYARAN SAMUDRA TIMUR", PicTitle = "Fleet Manager", PicName = "Robby Tan", Address = "JL. PELABUHAN MUNTOK NO. 12, BANGKA BARAT", Npwp = "02.410.908.7-304.000", Phone = "0811-7209-8801", Email = "bunker@samudratimur.co.id", DefaultPaymentTerm = "TEMPO", DefaultTempoDays = 14, IsActive = true }
        };
        foreach (var cust in extraCustomers)
        {
            if (!await db.Customers.IgnoreQueryFilters().AnyAsync(c => c.Code == cust.Code, ct))
                db.Customers.Add(cust);
        }

        // 4. Lengkapi Armada & Supir
        var extraVehicles = new Vehicle[]
        {
            new() { PlateNumber = "BN 8810 PV", VehicleType = "TRUK TANGKI", CapacityLiter = 8000m, IsActive = true },
            new() { PlateNumber = "BN 9024 QA", VehicleType = "TRUK TANGKI", CapacityLiter = 10000m, IsActive = true },
            new() { PlateNumber = "BN 9155 QB", VehicleType = "TRUK TANGKI", CapacityLiter = 16000m, IsActive = true },
            new() { PlateNumber = "BN 8540 PW", VehicleType = "TRUK TANGKI", CapacityLiter = 5000m, IsActive = true },
            new() { PlateNumber = "BN 9301 QC", VehicleType = "TRUK TANGKI", CapacityLiter = 8000m, IsActive = true }
        };
        foreach (var v in extraVehicles)
        {
            if (!await db.Vehicles.IgnoreQueryFilters().AnyAsync(x => x.PlateNumber == v.PlateNumber, ct))
                db.Vehicles.Add(v);
        }

        var extraDrivers = new Driver[]
        {
            new() { Name = "SLAMET RIYADI", Phone = "0812-7301-1102", LicenseNumber = "SIM-B2-88012", IsActive = true },
            new() { Name = "RAHMAT HIDAYAT", Phone = "0813-6722-4410", LicenseNumber = "SIM-B2-88045", IsActive = true },
            new() { Name = "JOKO SUSILO", Phone = "0821-7811-9023", LicenseNumber = "SIM-B2-88109", IsActive = true },
            new() { Name = "DEDI MANSYUR", Phone = "0852-6900-3188", LicenseNumber = "SIM-B2-88177", IsActive = true },
            new() { Name = "AGUS PRIYANTO", Phone = "0812-7410-6620", LicenseNumber = "SIM-B2-88204", IsActive = true }
        };
        foreach (var d in extraDrivers)
        {
            if (!await db.Drivers.IgnoreQueryFilters().AnyAsync(x => x.Name == d.Name, ct))
                db.Drivers.Add(d);
        }
        await db.SaveChangesAsync(ct);

        var customers = await db.Customers.Where(c => c.IsActive).OrderBy(c => c.Id).ToListAsync(ct);
        var vehicles = await db.Vehicles.Where(v => v.IsActive).OrderBy(v => v.Id).ToListAsync(ct);
        var drivers = await db.Drivers.Where(d => d.IsActive).OrderBy(d => d.Id).ToListAsync(ct);
        var bankAccounts = await db.BankAccounts.Where(b => b.IsActive).OrderBy(b => b.SortOrder).ToListAsync(ct);

        // 5. Generate Transaksi Berantai 24 Bulan (Jan 2025 s/d Des 2026)
        string[] receivers = ["Pak Toni (Gudang)", "Bpk. Arifin (Site)", "Ibu Maya (Logistik)", "Pak Wahyu (Security)", "Bpk. Heri (Workshop)"];
        var totalSph = 0;
        var totalDo = 0;
        var totalInv = 0;
        var totalPay = 0;

        for (var mIdx = 0; mIdx < 24; mIdx++)
        {
            var monthStart = new DateOnly(2025, 1, 1).AddMonths(mIdx);
            var maxDay = monthStart.Year == 2026 && monthStart.Month == 12
                ? 23
                : DateTime.DaysInMonth(monthStart.Year, monthStart.Month);

            var baseSolarPrice = monthlySolarPrices[(monthStart.Year, monthStart.Month)];

            // 3 s/d 4 Penawaran (SPH) per bulan
            var sphCount = 3 + (mIdx % 2);
            var approvedQuotationsThisMonth = new List<Quotation>();

            for (var qIdx = 0; qIdx < sphCount; qIdx++)
            {
                var cust = customers[(mIdx * 3 + qIdx) % customers.Count];
                var qDate = new DateOnly(monthStart.Year, monthStart.Month, Math.Min(maxDay, 2 + qIdx * 5));
                var qNo = await docNumbers.GenerateAsync(DocumentNumberService.TypeQuotation, qDate, ct);

                var qStatus = qIdx < 2
                    ? "approved"
                    : (mIdx >= 22 ? (qIdx == 2 ? "sent" : "draft") : (qIdx % 2 == 0 ? "expired" : "rejected"));

                var prod = products[(mIdx + qIdx) % products.Count];
                var unitPrice = prod.Code switch
                {
                    "MFO-180" => baseSolarPrice - 3200m,
                    "DEX-IND" => baseSolarPrice + 1700m,
                    _ => baseSolarPrice
                };

                var quotation = new Quotation
                {
                    QuotationNo = qNo,
                    QuotationDate = qDate,
                    ValidUntil = qDate.AddDays(14),
                    CustomerId = cust.Id,
                    CustomerNameSnapshot = cust.Name,
                    RecipientTitleSnapshot = cust.PicTitle,
                    CustomerAddressSnapshot = cust.Address,
                    Subject = $"Penawaran Harga BBM {prod.Name} Periode {qDate:MMMM yyyy}",
                    RegionNote = "wilayah Bangka & sekitarnya",
                    MinOrderLiter = 5000,
                    LeadTimeDays = 2,
                    TermsNotes = "Harga sudah termasuk PPN 11% dan ongkos angkut sampai lokasi tangki tujuan.",
                    Status = qStatus,
                    CreatedBy = financeUser.Id,
                    Items =
                    [
                        new QuotationItem
                        {
                            ProductId = prod.Id,
                            ItemNameSnapshot = prod.Name,
                            PricePerLiter = unitPrice,
                            PpnRate = 11.00m,
                            IsTaxInclusive = true,
                            PaymentTerm = cust.DefaultPaymentTerm,
                            TempoDays = cust.DefaultTempoDays
                        }
                    ]
                };

                db.Quotations.Add(quotation);
                await db.SaveChangesAsync(ct);
                totalSph++;

                if (qStatus == "approved")
                    approvedQuotationsThisMonth.Add(quotation);
            }

            // 5 s/d 7 Delivery Order (DO) per bulan (pertumbuhan volume alami dari 2025 -> 2026)
            var doCount = monthStart.Year == 2025 ? 5 + (mIdx % 2) : 6 + (mIdx % 3);
            var monthDos = new List<(DeliveryOrder Do, decimal UnitPrice)>();

            for (var dIdx = 0; dIdx < doCount; dIdx++)
            {
                var linkedQuot = dIdx < approvedQuotationsThisMonth.Count
                    ? approvedQuotationsThisMonth[dIdx]
                    : null;

                var cust = linkedQuot is not null
                    ? customers.First(c => c.Id == linkedQuot.CustomerId)
                    : customers[(mIdx * 5 + dIdx + 2) % customers.Count];

                var prod = linkedQuot is not null
                    ? products.First(p => p.Id == linkedQuot.Items.First().ProductId)
                    : products[(mIdx + dIdx) % 2]; // Mayoritas Solar Industri & HSD B50

                var vehicle = vehicles[(mIdx + dIdx) % vehicles.Count];
                var driver = drivers[(mIdx * 2 + dIdx) % drivers.Count];

                var day = Math.Min(maxDay, 3 + (dIdx * 3) + rng.Next(0, 2));
                var sentDate = new DateOnly(monthStart.Year, monthStart.Month, day);
                var doNo = await docNumbers.GenerateAsync(DocumentNumberService.TypeDo, sentDate, ct);

                var qty = vehicle.CapacityLiter >= 10000m
                    ? (dIdx % 2 == 0 ? 10000m : 8000m)
                    : (vehicle.CapacityLiter >= 8000m ? 8000m : 5000m);

                var paymentType = cust.DefaultPaymentTerm == "TEMPO" ? "TEMPO" : "TUNAI";

                // 2 DO terakhir di Desember 2026 sengaja masih dispatched / delivered belum ditagih untuk demo Multi-DO
                var isLateDec2026 = monthStart.Year == 2026 && monthStart.Month == 12;
                var doStatus = isLateDec2026 && dIdx == doCount - 1
                    ? "dispatched"
                    : (!isLateDec2026 && mIdx % 7 == 0 && dIdx == doCount - 1 ? "cancelled" : "delivered");

                var unitPrice = linkedQuot is not null
                    ? linkedQuot.Items.First().PricePerLiter
                    : (prod.Code == "MFO-180" ? baseSolarPrice - 3200m : baseSolarPrice);

                var deliveryOrder = new DeliveryOrder
                {
                    DoNo = doNo,
                    PoNo = $"PO-{cust.Code.Replace("CUST-", "")}-{sentDate:yyMM}{(dIdx + 1):D2}",
                    QuotationId = linkedQuot?.Id,
                    CustomerId = cust.Id,
                    VehicleId = vehicle.Id,
                    DriverId = driver.Id,
                    ProductId = prod.Id,
                    CustomerNameSnapshot = cust.Name,
                    CustomerAddressSnapshot = cust.Address,
                    CustomerNpwpSnapshot = cust.Npwp,
                    VehicleTypeSnapshot = vehicle.VehicleType,
                    PlateNumberSnapshot = vehicle.PlateNumber,
                    DriverNameSnapshot = driver.Name,
                    FuelTypeSnapshot = prod.Name,
                    QtyLiter = qty,
                    TankHeight = $"{152 + rng.Next(0, 18)} cm",
                    TopSeal = $"TES-T{sentDate:yyMM}{dIdx + 1:D2}{rng.Next(10, 99)}",
                    BottomSeal = $"TES-B{sentDate:yyMM}{dIdx + 1:D2}{rng.Next(10, 99)}",
                    SentDate = sentDate,
                    ReceivedDate = doStatus == "delivered" ? sentDate : null,
                    ReceiverName = doStatus == "delivered" ? receivers[(mIdx + dIdx) % receivers.Length] : null,
                    PaymentType = paymentType,
                    Status = doStatus,
                    Notes = paymentType == "TEMPO"
                        ? $"Pengiriman BBM Tempo {cust.DefaultTempoDays} hari sesuai PO."
                        : "Pengiriman BBM Tunai / COD — bukti transfer diverifikasi.",
                    CreatedBy = opsUser.Id
                };

                db.DeliveryOrders.Add(deliveryOrder);
                await db.SaveChangesAsync(ct);
                totalDo++;

                // Sisakan 2 DO delivered di Desember 2026 belum ditagih supaya panel "Tarik Multi-DO" terisi
                var leaveUnbilledForDemo = isLateDec2026 && dIdx >= doCount - 3;
                if (doStatus == "delivered" && !leaveUnbilledForDemo)
                {
                    monthDos.Add((deliveryOrder, unitPrice));
                }
            }

            // Kelompokkan DO delivered bulan ini menjadi Invoice (termasuk Multi-DO untuk customer yang sama)
            var groupedByCustomer = monthDos.GroupBy(x => x.Do.CustomerId).ToList();
            for (var gIdx = 0; gIdx < groupedByCustomer.Count; gIdx++)
            {
                var group = groupedByCustomer[gIdx].ToList();
                var firstDo = group[0].Do;
                var cust = customers.First(c => c.Id == firstDo.CustomerId);

                var invDate = group.Max(x => x.Do.SentDate);
                var tempoDays = cust.DefaultPaymentTerm == "TEMPO" ? Math.Max(14, cust.DefaultTempoDays) : 0;
                var dueDate = invDate.AddDays(tempoDays);
                var invNo = await docNumbers.GenerateAsync(DocumentNumberService.TypeInvoice, invDate, ct);

                var lineInputs = group.Select(x => new InvoiceLineInput(
                    x.Do.QtyLiter,
                    x.UnitPrice,
                    x.Do.ProductId,
                    x.Do.Id,
                    $"{x.Do.FuelTypeSnapshot} — DO {x.Do.DoNo} ({x.Do.PlateNumberSnapshot})"
                )).ToList();

                var calc = invoiceCalc.Calculate(lineInputs, "inclusive", 11.00m);

                var invoice = new Invoice
                {
                    InvoiceNo = invNo,
                    PoNo = firstDo.PoNo,
                    QuotationId = firstDo.QuotationId,
                    CustomerId = cust.Id,
                    CustomerNameSnapshot = cust.Name,
                    CustomerAddressSnapshot = cust.Address,
                    CustomerNpwpSnapshot = cust.Npwp,
                    InvoiceDate = invDate,
                    DueDate = dueDate,
                    PaymentMethod = tempoDays > 0
                        ? $"Tempo {tempoDays} Hari / Transfer Via Bank"
                        : "Cash On Delivery / Transfer Via Bank",
                    TaxMode = "inclusive",
                    PpnRate = 11.00m,
                    DppAmount = calc.DppAmount,
                    PpnAmount = calc.PpnAmount,
                    TotalAmount = calc.TotalAmount,
                    PaidAmount = 0m,
                    AmountInWords = calc.AmountInWords,
                    PaymentStatus = "unpaid",
                    Notes = "Harap mencantumkan nomor invoice pada berita transfer pembayaran.",
                    CreatedBy = financeUser.Id,
                    Items = calc.Items.Select(item => new InvoiceItem
                    {
                        DeliveryOrderId = item.DeliveryOrderId,
                        ProductId = item.ProductId,
                        DescriptionSnapshot = item.DescriptionSnapshot,
                        QtyLiter = item.QtyLiter,
                        UnitPrice = item.UnitPriceDpp,
                        LineDppAmount = item.LineDppAmount
                    }).ToList()
                };

                // Tentukan skenario pelunasan realistis agar AR Aging 4 bucket (Current, 1-30, 31-60, >60) terisi semua
                var shouldVoid = mIdx == 15 && gIdx == 0; // 1 contoh invoice VOID di 2026
                var keepOpenOver60 = mIdx == 20 && gIdx == 0; // Sep 2026 -> >60 hari overdue
                var keepOpen31To60 = mIdx == 21 && gIdx <= 1; // Okt 2026 -> 31-60 hari overdue
                var keepOpen1To30 = mIdx == 22 && gIdx <= 2;  // Nov 2026 -> 1-30 hari overdue
                var keepOpenDec = mIdx == 23 && gIdx <= 2;    // Des 2026 -> Current & Partial

                if (shouldVoid)
                {
                    invoice.PaymentStatus = "void";
                    invoice.Notes = "VOID: Koreksi alamat faktur pajak customer.";
                }
                else if (keepOpenOver60 || keepOpen31To60 || keepOpen1To30 || keepOpenDec)
                {
                    // Sebagian diberi cicilan 40%-60% agar status PARTIAL & cap BELUM LUNAS + SISA terlihat jelas
                    var makePartial = gIdx % 2 == 1;
                    if (makePartial)
                    {
                        var partialAmount = Math.Round((invoice.TotalAmount * 0.45m) / 1000m, 0) * 1000m;
                        var bank = bankAccounts[(mIdx + gIdx) % bankAccounts.Count];
                        var payDate = invDate.AddDays(5);
                        if (payDate > anchorToday) payDate = anchorToday;

                        invoice.Payments.Add(new InvoicePayment
                        {
                            BankAccountId = bank.Id,
                            PaymentDate = payDate,
                            Amount = partialAmount,
                            ReferenceNo = $"TRF-{payDate:yyyyMMdd}-{bank.BankName[..3].ToUpper()}{rng.Next(100, 999)}",
                            Notes = "Pembayaran tahap 1 (cicilan)",
                            CreatedBy = financeUser.Id,
                            CreatedAt = DateTime.SpecifyKind(payDate.ToDateTime(new TimeOnly(4, 30)), DateTimeKind.Utc)
                        });
                        invoice.PaidAmount = partialAmount;
                        invoice.PaymentStatus = "partial";
                        totalPay++;
                    }
                    else
                    {
                        invoice.PaymentStatus = "unpaid";
                    }
                }
                else
                {
                    // LUNAS: 75% bayar penuh 1x, 25% cicil 2x untuk variasi laporan arus kas bank
                    var splitTwo = (mIdx + gIdx) % 4 == 0;
                    var bank1 = bankAccounts[(mIdx + gIdx) % bankAccounts.Count];

                    if (splitTwo)
                    {
                        var part1 = Math.Round((invoice.TotalAmount * 0.5m) / 1000m, 0) * 1000m;
                        var part2 = invoice.TotalAmount - part1;
                        var payDate1 = invDate.AddDays(Math.Max(2, tempoDays / 2));
                        var payDate2 = invDate.AddDays(Math.Max(5, tempoDays));
                        if (payDate1 > anchorToday) payDate1 = anchorToday;
                        if (payDate2 > anchorToday) payDate2 = anchorToday;

                        var bank2 = bankAccounts[(mIdx + gIdx + 1) % bankAccounts.Count];
                        invoice.Payments.Add(new InvoicePayment
                        {
                            BankAccountId = bank1.Id,
                            PaymentDate = payDate1,
                            Amount = part1,
                            ReferenceNo = $"TRF-{payDate1:yyyyMMdd}-{rng.Next(1000, 9999)}",
                            Notes = "Termin 1 (50%)",
                            CreatedBy = financeUser.Id,
                            CreatedAt = DateTime.SpecifyKind(payDate1.ToDateTime(new TimeOnly(3, 15)), DateTimeKind.Utc)
                        });
                        invoice.Payments.Add(new InvoicePayment
                        {
                            BankAccountId = bank2.Id,
                            PaymentDate = payDate2,
                            Amount = part2,
                            ReferenceNo = $"TRF-{payDate2:yyyyMMdd}-{rng.Next(1000, 9999)}",
                            Notes = "Pelunasan sisa tagihan",
                            CreatedBy = financeUser.Id,
                            CreatedAt = DateTime.SpecifyKind(payDate2.ToDateTime(new TimeOnly(6, 45)), DateTimeKind.Utc)
                        });
                        totalPay += 2;
                    }
                    else
                    {
                        var payDate = invDate.AddDays(tempoDays > 0 ? Math.Min(tempoDays, 12 + rng.Next(0, 8)) : 1);
                        if (payDate > anchorToday) payDate = anchorToday;

                        invoice.Payments.Add(new InvoicePayment
                        {
                            BankAccountId = bank1.Id,
                            PaymentDate = payDate,
                            Amount = invoice.TotalAmount,
                            ReferenceNo = $"TRF-{payDate:yyyyMMdd}-{rng.Next(1000, 9999)}",
                            Notes = "Pelunasan penuh via transfer bank",
                            CreatedBy = financeUser.Id,
                            CreatedAt = DateTime.SpecifyKind(payDate.ToDateTime(new TimeOnly(5, 0)), DateTimeKind.Utc)
                        });
                        totalPay++;
                    }

                    invoice.PaidAmount = invoice.TotalAmount;
                    invoice.PaymentStatus = "paid";
                }

                db.Invoices.Add(invoice);
                await db.SaveChangesAsync(ct);
                totalInv++;
            }
        }

        // 6. Sampel Audit Log Historis agar tab CCTV Audit Log tampak hidup
        db.AuditLogs.AddRange(
            new AuditLog
            {
                CreatedAt = DateTime.UtcNow.AddDays(-12),
                ActorUserId = adminUser.Id,
                ActorName = adminUser.Name,
                ActorEmail = adminUser.Email,
                ActorRole = "superadmin",
                Module = "Governance",
                Action = "USER_DEACTIVATED",
                EntityName = "User",
                EntityReference = "fajar.resign@tripatra.co.id",
                Reason = "Karyawan resign — pencabutan akses instan (Kill-Switch)",
                OldValuesJson = "{\"isActive\":true,\"role\":\"operasional\"}",
                NewValuesJson = "{\"isActive\":false,\"tokenVersion\":2}",
                IpAddress = "10.10.1.24"
            },
            new AuditLog
            {
                CreatedAt = DateTime.UtcNow.AddDays(-5),
                ActorUserId = financeUser.Id,
                ActorName = financeUser.Name,
                ActorEmail = financeUser.Email,
                ActorRole = "finance",
                Module = "Billing",
                Action = "INVOICE_VOIDED",
                EntityName = "Invoice",
                EntityReference = "001/INV/TES/IV/2026",
                Reason = "Koreksi NPWP dan alamat faktur pajak atas permintaan customer",
                OldValuesJson = "{\"paymentStatus\":\"unpaid\"}",
                NewValuesJson = "{\"paymentStatus\":\"void\"}",
                IpAddress = "10.10.1.31"
            },
            new AuditLog
            {
                CreatedAt = DateTime.UtcNow.AddDays(-1),
                ActorUserId = adminUser.Id,
                ActorName = adminUser.Name,
                ActorEmail = adminUser.Email,
                ActorRole = "superadmin",
                Module = "MasterData",
                Action = "FUEL_PRICE_UPDATED",
                EntityName = "Product",
                EntityReference = "SOLAR-IND",
                Reason = "Penyesuaian harga acuan Solar Industri periode Desember 2026",
                OldValuesJson = "{\"priceInclTax\":22950}",
                NewValuesJson = "{\"priceInclTax\":23200}",
                IpAddress = "10.10.1.24"
            }
        );
        await db.SaveChangesAsync(ct);

        Console.WriteLine($"[DemoDataSeeder] SELESAI: {totalSph} SPH, {totalDo} DO, {totalInv} Invoice, {totalPay} Pembayaran (Jan 2025 - Des 2026).");
    }
}

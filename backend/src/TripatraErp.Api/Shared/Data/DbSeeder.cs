using Microsoft.EntityFrameworkCore;
using TripatraErp.Api.Modules.Auth.Entities;
using TripatraErp.Api.Modules.MasterData.Entities;

namespace TripatraErp.Api.Shared.Data;

public static class DbSeeder
{
    public static async Task SeedAsync(AppDbContext db, CancellationToken ct = default)
    {
        await db.Database.MigrateAsync(ct);

        if (!await db.Users.AnyAsync(ct))
        {
            db.Users.Add(new User
            {
                Name = "Administrator Tripatra",
                Email = "admin@tripatra.co.id",
                PasswordHash = BCrypt.Net.BCrypt.HashPassword("Password123!"),
                Role = "superadmin",
                IsActive = true
            });
            await db.SaveChangesAsync(ct);
        }

        if (!await db.CompanySettings.AnyAsync(ct))
        {
            db.CompanySettings.Add(new CompanySetting
            {
                CompanyName = "PT. TRIPATRA ENERGI SANJAYA",
                Tagline = "POOL KONSUMEN & TRANSPORTIR",
                Address = "JL. JERAMBAH GANTUNG, RT 003 RW 001, GABEK, PANGKALPINANG 33146",
                City = "Pangkalpinang",
                Npwp = "43.671.347.3-304.000",
                PhonePrimary = "0812 7422 4689",
                PhoneSecondary = "0823 7661 1998",
                ComplaintPhone = "0813 6815 8859",
                DirectorName = "ULFIN SANJAYA, S.H.",
                DirectorTitle = "DIREKTUR",
                DefaultPpnRate = 11.00m
            });
        }

        if (!await db.BankAccounts.IgnoreQueryFilters().AnyAsync(ct))
        {
            db.BankAccounts.AddRange(
                new BankAccount { BankName = "BCA", AccountNumber = "0411 32333 1", AccountHolder = "ULFIN SANJAYA", ShowOnQuotation = true, ShowOnInvoice = true, SortOrder = 1 },
                new BankAccount { BankName = "MANDIRI", AccountNumber = "169 000 1317780", AccountHolder = "ULFIN SANJAYA", ShowOnQuotation = true, ShowOnInvoice = true, SortOrder = 2 },
                new BankAccount { BankName = "BRI", AccountNumber = "5766 0102 6703 538", AccountHolder = "SURATNO", ShowOnQuotation = false, ShowOnInvoice = true, SortOrder = 3 },
                new BankAccount { BankName = "MANDIRI", AccountNumber = "169 000 7 101998", AccountHolder = "PT. TRIPATRA ENERGI SANJAYA", ShowOnQuotation = true, ShowOnInvoice = true, SortOrder = 4 }
            );
        }

        if (!await db.Products.IgnoreQueryFilters().AnyAsync(ct))
        {
            var solar = new Product { Code = "SOLAR-IND", Name = "SOLAR INDUSTRI", Unit = "LITER", DefaultPrice = 23200.00m };
            var hsd = new Product { Code = "HSD-B50", Name = "HSD B50", Unit = "LITER", DefaultPrice = 23200.00m };
            db.Products.AddRange(solar, hsd);
            await db.SaveChangesAsync(ct);

            db.FuelPriceHistories.Add(new FuelPriceHistory
            {
                ProductId = solar.Id,
                EffectiveDate = new DateOnly(2026, 12, 15),
                PriceInclTax = 23200.00m,
                PpnRate = 11.00m,
                Notes = "Harga acuan periode 15 Desember 2026"
            });
        }

        if (!await db.Customers.IgnoreQueryFilters().AnyAsync(ct))
        {
            db.Customers.AddRange(
                new Customer { Code = "CUST-001", Name = "CV. BANGUN CIPTA REJEKI", Address = "DESA KIMAK, BANGKA" },
                new Customer { Code = "CUST-002", Name = "PT. MEGA BUANA BAKTI", Address = "Di Tempat" },
                new Customer
                {
                    Code = "CUST-003",
                    Name = "PT. MITRA AGRO SEMBADA",
                    Address = "GEDUNG GRAHA 28 LT.5, JL. YOS SUDARSO NO.84, SUNTER JAYA, TANJUNG PRIOK, JAKARTA UTARA, DKI JAKARTA",
                    Npwp = "86.891.658.6-048.000"
                }
            );
        }

        if (!await db.Vehicles.IgnoreQueryFilters().AnyAsync(ct))
        {
            db.Vehicles.Add(new Vehicle { PlateNumber = "BN 8462 PX", VehicleType = "TRUK TANGKI", CapacityLiter = 5000.00m });
        }

        if (!await db.Drivers.IgnoreQueryFilters().AnyAsync(ct))
        {
            db.Drivers.Add(new Driver { Name = "ADUL" });
        }

        await db.SaveChangesAsync(ct);
        await RbacSeeder.SeedAsync(db, ct);
    }
}

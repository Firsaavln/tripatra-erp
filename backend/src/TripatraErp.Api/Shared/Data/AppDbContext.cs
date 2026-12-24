using Microsoft.EntityFrameworkCore;
using TripatraErp.Api.Modules.Auth.Entities;
using TripatraErp.Api.Modules.Billing.Entities;
using TripatraErp.Api.Modules.DeliveryOrders.Entities;
using TripatraErp.Api.Modules.MasterData.Entities;
using TripatraErp.Api.Modules.Quotations.Entities;

namespace TripatraErp.Api.Shared.Data;

public sealed class AppDbContext(DbContextOptions<AppDbContext> options) : DbContext(options)
{
    // Schema: core
    public DbSet<User> Users => Set<User>();
    public DbSet<CompanySetting> CompanySettings => Set<CompanySetting>();
    public DbSet<DocumentSequence> DocumentSequences => Set<DocumentSequence>();

    // Schema: master
    public DbSet<BankAccount> BankAccounts => Set<BankAccount>();
    public DbSet<Product> Products => Set<Product>();
    public DbSet<FuelPriceHistory> FuelPriceHistories => Set<FuelPriceHistory>();
    public DbSet<Customer> Customers => Set<Customer>();
    public DbSet<Vehicle> Vehicles => Set<Vehicle>();
    public DbSet<Driver> Drivers => Set<Driver>();

    // Schema: sales
    public DbSet<Quotation> Quotations => Set<Quotation>();
    public DbSet<QuotationItem> QuotationItems => Set<QuotationItem>();

    // Schema: logistics
    public DbSet<DeliveryOrder> DeliveryOrders => Set<DeliveryOrder>();

    // Schema: billing
    public DbSet<Invoice> Invoices => Set<Invoice>();
    public DbSet<InvoiceItem> InvoiceItems => Set<InvoiceItem>();
    public DbSet<InvoicePayment> InvoicePayments => Set<InvoicePayment>();

    // Schema: security
    // public DbSet<User> Users => Set<User>();
    public DbSet<Role> Roles => Set<Role>();
    public DbSet<Permission> Permissions => Set<Permission>();
    public DbSet<RolePermission> RolePermissions => Set<RolePermission>();
    public DbSet<AuditLog> AuditLogs => Set<AuditLog>();


    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        // --- SCHEMA: core ---
        modelBuilder.Entity<User>(b =>
        {
            b.ToTable("users", "core");
            b.HasIndex(x => x.Email).IsUnique();
            b.Property(x => x.Name).HasMaxLength(120);
            b.Property(x => x.Email).HasMaxLength(150);
            b.Property(x => x.Role).HasMaxLength(30);
        });

        modelBuilder.Entity<CompanySetting>(b =>
        {
            b.ToTable("company_settings", "core");
            b.Property(x => x.DefaultPpnRate).HasPrecision(5, 2);
        });

        modelBuilder.Entity<DocumentSequence>(b =>
        {
            b.ToTable("document_sequences", "core");
            b.HasIndex(x => new { x.DocType, x.PeriodYear, x.PeriodMonth }).IsUnique();
            b.Property(x => x.DocType).HasMaxLength(20);
        });

        // --- SCHEMA: master ---
        modelBuilder.Entity<BankAccount>(b =>
        {
            b.ToTable("bank_accounts", "master");
            b.HasQueryFilter(x => x.DeletedAt == null);
        });

        modelBuilder.Entity<Product>(b =>
        {
            b.ToTable("products", "master");
            b.HasQueryFilter(x => x.DeletedAt == null);
            b.HasIndex(x => x.Code).IsUnique();
            b.Property(x => x.DefaultPrice).HasPrecision(18, 2);
        });

        modelBuilder.Entity<FuelPriceHistory>(b =>
        {
            b.HasQueryFilter(x => x.Product.DeletedAt == null);
            b.ToTable("fuel_price_histories", "master");
            b.HasIndex(x => new { x.ProductId, x.EffectiveDate }).IsUnique();
            b.Property(x => x.PriceInclTax).HasPrecision(18, 2);
            b.Property(x => x.PpnRate).HasPrecision(5, 2);
            b.HasOne(x => x.Product).WithMany(p => p.PriceHistories)
                .HasForeignKey(x => x.ProductId).OnDelete(DeleteBehavior.Restrict);
        });

        modelBuilder.Entity<Customer>(b =>
        {
            b.ToTable("customers", "master");
            b.HasQueryFilter(x => x.DeletedAt == null);
            b.HasIndex(x => x.Code).IsUnique();
            b.HasIndex(x => x.Name);
        });

        modelBuilder.Entity<Vehicle>(b =>
        {
            b.ToTable("vehicles", "master");
            b.HasQueryFilter(x => x.DeletedAt == null);
            b.HasIndex(x => x.PlateNumber).IsUnique();
            b.Property(x => x.CapacityLiter).HasPrecision(12, 2);
        });

        modelBuilder.Entity<Driver>(b =>
        {
            b.ToTable("drivers", "master");
            b.HasQueryFilter(x => x.DeletedAt == null);
        });

        // --- SCHEMA: sales ---
        modelBuilder.Entity<Quotation>(b =>
        {
            b.ToTable("quotations", "sales");
            b.HasQueryFilter(x => x.DeletedAt == null);
            b.HasIndex(x => x.QuotationNo).IsUnique();
            b.HasIndex(x => new { x.Status, x.QuotationDate });
            b.HasOne(x => x.Customer).WithMany()
                .HasForeignKey(x => x.CustomerId).OnDelete(DeleteBehavior.Restrict);
        });

        modelBuilder.Entity<QuotationItem>(b =>
        {
            b.HasQueryFilter(x => x.Quotation.DeletedAt == null && x.Product.DeletedAt == null);
            b.ToTable("quotation_items", "sales");
            b.Property(x => x.PricePerLiter).HasPrecision(18, 2);
            b.Property(x => x.PpnRate).HasPrecision(5, 2);
            b.HasOne(x => x.Quotation).WithMany(q => q.Items)
                .HasForeignKey(x => x.QuotationId).OnDelete(DeleteBehavior.Cascade);
            b.HasOne(x => x.Product).WithMany()
                .HasForeignKey(x => x.ProductId).OnDelete(DeleteBehavior.Restrict);
        });

        // --- SCHEMA: logistics ---
        modelBuilder.Entity<DeliveryOrder>(b =>
        {
            b.ToTable("delivery_orders", "logistics");
            b.HasQueryFilter(x => x.DeletedAt == null);
            b.HasIndex(x => x.DoNo).IsUnique();
            b.HasIndex(x => new { x.SentDate, x.Status });
            b.HasIndex(x => new { x.CustomerId, x.SentDate });
            b.HasIndex(x => x.PoNo);
            b.Property(x => x.QtyLiter).HasPrecision(12, 2);
            b.HasOne(x => x.Customer).WithMany()
                .HasForeignKey(x => x.CustomerId).OnDelete(DeleteBehavior.Restrict);
            b.HasOne(x => x.Vehicle).WithMany()
                .HasForeignKey(x => x.VehicleId).OnDelete(DeleteBehavior.Restrict);
            b.HasOne(x => x.Driver).WithMany()
                .HasForeignKey(x => x.DriverId).OnDelete(DeleteBehavior.Restrict);
            b.HasOne(x => x.Product).WithMany()
                .HasForeignKey(x => x.ProductId).OnDelete(DeleteBehavior.Restrict);
            b.HasOne(x => x.Quotation).WithMany()
                .HasForeignKey(x => x.QuotationId).OnDelete(DeleteBehavior.SetNull);
        });

        // --- SCHEMA: billing ---
        modelBuilder.Entity<Invoice>(b =>
        {
            b.ToTable("invoices", "billing");
            b.HasQueryFilter(x => x.DeletedAt == null);
            b.HasIndex(x => x.InvoiceNo).IsUnique();
            b.HasIndex(x => new { x.InvoiceDate, x.PaymentStatus });
            b.HasIndex(x => new { x.DueDate, x.PaymentStatus });
            b.HasIndex(x => new { x.CustomerId, x.InvoiceDate });
            b.Property(x => x.PpnRate).HasPrecision(5, 2);
            b.Property(x => x.DppAmount).HasPrecision(18, 2);
            b.Property(x => x.PpnAmount).HasPrecision(18, 2);
            b.Property(x => x.TotalAmount).HasPrecision(18, 2);
            b.Property(x => x.PaidAmount).HasPrecision(18, 2);
            b.HasOne(x => x.Customer).WithMany()
                .HasForeignKey(x => x.CustomerId).OnDelete(DeleteBehavior.Restrict);
            b.HasOne(x => x.Quotation).WithMany()
                .HasForeignKey(x => x.QuotationId).OnDelete(DeleteBehavior.SetNull);
        });

        modelBuilder.Entity<InvoiceItem>(b =>
        {
            b.HasQueryFilter(x => x.Invoice.DeletedAt == null && x.Product.DeletedAt == null);
            b.ToTable("invoice_items", "billing");
            b.Property(x => x.QtyLiter).HasPrecision(12, 2);
            b.Property(x => x.UnitPrice).HasPrecision(18, 4);
            b.Property(x => x.LineDppAmount).HasPrecision(18, 2);
            b.HasOne(x => x.Invoice).WithMany(i => i.Items)
                .HasForeignKey(x => x.InvoiceId).OnDelete(DeleteBehavior.Cascade);
            b.HasOne(x => x.DeliveryOrder).WithMany()
                .HasForeignKey(x => x.DeliveryOrderId).OnDelete(DeleteBehavior.Restrict);
            b.HasOne(x => x.Product).WithMany()
                .HasForeignKey(x => x.ProductId).OnDelete(DeleteBehavior.Restrict);
        });

        modelBuilder.Entity<InvoicePayment>(b =>
        {
            b.HasQueryFilter(x => x.Invoice.DeletedAt == null);
            b.ToTable("invoice_payments", "billing");
            b.HasIndex(x => x.PaymentDate);
            b.Property(x => x.Amount).HasPrecision(18, 2);
            b.HasOne(x => x.Invoice).WithMany(i => i.Payments)
                .HasForeignKey(x => x.InvoiceId).OnDelete(DeleteBehavior.Restrict);
            b.HasOne(x => x.BankAccount).WithMany()
                .HasForeignKey(x => x.BankAccountId).OnDelete(DeleteBehavior.SetNull);
        });

        // --- SCHEMA: security ---
                modelBuilder.Entity<Role>(e =>
        {
            e.ToTable("roles", "auth");
            e.HasKey(x => x.Id);
            e.Property(x => x.Code).HasMaxLength(50).IsRequired();
            e.Property(x => x.Name).HasMaxLength(100).IsRequired();
            e.Property(x => x.Description).HasMaxLength(300);
            e.HasIndex(x => x.Code).IsUnique();
        });

        modelBuilder.Entity<Permission>(e =>
        {
            e.ToTable("permissions", "auth");
            e.HasKey(x => x.Id);
            e.Property(x => x.Code).HasMaxLength(100).IsRequired();
            e.Property(x => x.Module).HasMaxLength(80).IsRequired();
            e.Property(x => x.Name).HasMaxLength(120).IsRequired();
            e.Property(x => x.Description).HasMaxLength(300);
            e.HasIndex(x => x.Code).IsUnique();
        });

        modelBuilder.Entity<RolePermission>(e =>
        {
            e.ToTable("role_permissions", "auth");
            e.HasKey(x => new { x.RoleId, x.PermissionId });
            e.HasOne(x => x.Role)
                .WithMany(r => r.RolePermissions)
                .HasForeignKey(x => x.RoleId)
                .OnDelete(DeleteBehavior.Cascade);
            e.HasOne(x => x.Permission)
                .WithMany(p => p.RolePermissions)
                .HasForeignKey(x => x.PermissionId)
                .OnDelete(DeleteBehavior.Cascade);
        });

        modelBuilder.Entity<AuditLog>(e =>
        {
            e.ToTable("audit_logs", "audit");
            e.HasKey(x => x.Id);
            e.Property(x => x.ActorName).HasMaxLength(150).IsRequired();
            e.Property(x => x.ActorEmail).HasMaxLength(150);
            e.Property(x => x.ActorRole).HasMaxLength(50).IsRequired();
            e.Property(x => x.Module).HasMaxLength(80).IsRequired();
            e.Property(x => x.Action).HasMaxLength(80).IsRequired();
            e.Property(x => x.EntityName).HasMaxLength(80).IsRequired();
            e.Property(x => x.EntityId).HasMaxLength(80);
            e.Property(x => x.EntityReference).HasMaxLength(150);
            e.Property(x => x.Reason).HasMaxLength(500);
            e.Property(x => x.IpAddress).HasMaxLength(64);
            e.HasIndex(x => x.CreatedAt);
            e.HasIndex(x => new { x.Module, x.Action });
            e.HasIndex(x => x.ActorUserId);
        });

    }

    public override Task<int> SaveChangesAsync(CancellationToken cancellationToken = default)
    {
        var now = DateTime.UtcNow;

        foreach (var entry in ChangeTracker.Entries<AuditableEntity>())
        {
            if (entry.State == EntityState.Added)
            {
                entry.Entity.CreatedAt = now;
                entry.Entity.UpdatedAt = now;
            }
            else if (entry.State == EntityState.Modified)
            {
                entry.Entity.UpdatedAt = now;
            }
        }

        return base.SaveChangesAsync(cancellationToken);
    }
}

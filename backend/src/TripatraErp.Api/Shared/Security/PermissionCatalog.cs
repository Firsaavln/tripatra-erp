namespace TripatraErp.Api.Shared.Security;

public sealed record PermissionDefinition(
    string Code,
    string Module,
    string Name,
    string Description
);

public sealed record SystemRoleDefinition(
    string Code,
    string Name,
    string Description,
    IReadOnlyList<string> DefaultPermissions
);

public static class PermissionCatalog
{
    // Dashboard
    public const string DashboardView = "dashboard.view";

    // Master Data
    public const string MasterCustomersView = "master.customers.view";
    public const string MasterCustomersManage = "master.customers.manage";
    public const string MasterProductsView = "master.products.view";
    public const string MasterProductsManage = "master.products.manage";
    public const string MasterFleetView = "master.fleet.view";
    public const string MasterFleetManage = "master.fleet.manage";
    public const string MasterBanksView = "master.banks.view";
    public const string MasterBanksManage = "master.banks.manage";
    public const string MasterCompanyManage = "master.company.manage";

    // Penawaran Harga (SPH)
    public const string QuotationsView = "quotations.view";
    public const string QuotationsManage = "quotations.manage";

    // Delivery Order (Operasional)
    public const string DeliveryOrdersView = "delivery_orders.view";
    public const string DeliveryOrdersManage = "delivery_orders.manage";
    public const string DeliveryOrdersCancel = "delivery_orders.cancel";

    // Billing, Invoice & Piutang
    public const string BillingInvoicesView = "billing.invoices.view";
    public const string BillingInvoicesManage = "billing.invoices.manage";
    public const string BillingInvoicesVoid = "billing.invoices.void";
    public const string BillingPaymentsManage = "billing.payments.manage";
    public const string BillingPaymentsDelete = "billing.payments.delete";

    // Laporan & Export Excel
    public const string ReportsSalesView = "reports.sales.view";
    public const string ReportsSalesExport = "reports.sales.export";
    public const string ReportsCashflowView = "reports.cashflow.view";
    public const string ReportsCashflowExport = "reports.cashflow.export";
    public const string ReportsArAgingView = "reports.ar_aging.view";
    public const string ReportsArAgingExport = "reports.ar_aging.export";
    public const string ReportsOperationsView = "reports.operations.view";
    public const string ReportsOperationsExport = "reports.operations.export";

    // Tata Kelola, RBAC & Audit
    public const string GovernanceUsersView = "governance.users.view";
    public const string GovernanceUsersManage = "governance.users.manage";
    public const string GovernanceRolesManage = "governance.roles.manage";
    public const string GovernanceAuditView = "governance.audit.view";

    public static readonly IReadOnlyList<PermissionDefinition> All =
    [
        new(DashboardView, "Dashboard", "Lihat Executive Dashboard", "Melihat KPI utama, grafik omzet, dan ringkasan operasional."),

        new(MasterCustomersView, "Master Data", "Lihat Customer", "Melihat daftar customer dan profil penagihan."),
        new(MasterCustomersManage, "Master Data", "Kelola Customer", "Tambah, ubah, dan arsip data customer."),
        new(MasterProductsView, "Master Data", "Lihat Produk & Harga BBM", "Melihat katalog produk dan riwayat harga BBM."),
        new(MasterProductsManage, "Master Data", "Kelola Produk & Ubah Harga", "Mengubah harga dasar BBM dan mengelola produk."),
        new(MasterFleetView, "Master Data", "Lihat Armada & Supir", "Melihat data truk tangki dan pengemudi."),
        new(MasterFleetManage, "Master Data", "Kelola Armada & Supir", "Tambah, ubah, dan nonaktifkan kendaraan/supir."),
        new(MasterBanksView, "Master Data", "Lihat Rekening Bank", "Melihat daftar rekening bank perusahaan."),
        new(MasterBanksManage, "Master Data", "Kelola Rekening Bank", "Menambah atau mengubah rekening pembayaran resmi."),
        new(MasterCompanyManage, "Master Data", "Kelola Profil Perusahaan", "Mengubah kop surat, NPWP, tarif PPN default, dan penandatangan."),

        new(QuotationsView, "Penawaran (SPH)", "Lihat & Cetak SPH", "Melihat daftar dan mencetak dokumen Penawaran Harga A4."),
        new(QuotationsManage, "Penawaran (SPH)", "Kelola SPH", "Membuat, mengubah, dan mengubah status Penawaran Harga."),

        new(DeliveryOrdersView, "Operasional (DO)", "Lihat & Cetak DO", "Melihat daftar dan mencetak Surat Jalan Putih/Merah."),
        new(DeliveryOrdersManage, "Operasional (DO)", "Kelola DO & Terima Barang", "Membuat DO, input tera/segel, dan konfirmasi penerimaan."),
        new(DeliveryOrdersCancel, "Operasional (DO)", "Batalkan DO (Kritis)", "Membatalkan Surat Jalan yang sudah terbit."),

        new(BillingInvoicesView, "Invoice & Piutang", "Lihat & Cetak Invoice", "Melihat daftar tagihan dan mencetak Faktur A4."),
        new(BillingInvoicesManage, "Invoice & Piutang", "Terbitkan & Ubah Invoice", "Membuat invoice dari DO dan mengubah draft tagihan."),
        new(BillingInvoicesVoid, "Invoice & Piutang", "VOID Invoice (Kritis)", "Membatalkan invoice secara permanen dengan jejak audit."),
        new(BillingPaymentsManage, "Invoice & Piutang", "Catat Pembayaran / Cicilan", "Mencatat transfer masuk dan pelunasan piutang."),
        new(BillingPaymentsDelete, "Invoice & Piutang", "Hapus Riwayat Bayar (Kritis)", "Menghapus entri pembayaran yang sudah tercatat."),

        new(ReportsSalesView, "Laporan & Export", "Lihat Laporan Invoice & PPN", "Melihat rekap penjualan, DPP, dan PPN 11%."),
        new(ReportsSalesExport, "Laporan & Export", "Export Excel Invoice & PPN", "Mengunduh file Excel laporan penjualan dan pajak."),
        new(ReportsCashflowView, "Laporan & Export", "Lihat Rekonsiliasi Kas & Bank", "Melihat arus kas masuk per rekening bank."),
        new(ReportsCashflowExport, "Laporan & Export", "Export Excel Kas & Bank", "Mengunduh file Excel rekonsiliasi bank."),
        new(ReportsArAgingView, "Laporan & Export", "Lihat Umur Piutang (Aging)", "Melihat analisa piutang jatuh tempo per customer."),
        new(ReportsArAgingExport, "Laporan & Export", "Export Excel Umur Piutang", "Mengunduh file Excel AR Aging."),
        new(ReportsOperationsView, "Laporan & Export", "Lihat Laporan Operasional DO", "Melihat performa volume liter, armada, dan segel."),
        new(ReportsOperationsExport, "Laporan & Export", "Export Excel Operasional DO", "Mengunduh file Excel laporan pengiriman DO."),

        new(GovernanceUsersView, "Tata Kelola & Keamanan", "Lihat Manajemen User", "Melihat daftar akun internal dan status aktif."),
        new(GovernanceUsersManage, "Tata Kelola & Keamanan", "Kelola User & Reset Password", "Membuat akun staf, nonaktifkan akses, dan paksa logout."),
        new(GovernanceRolesManage, "Tata Kelola & Keamanan", "Kelola Role & Matriks Izin", "Membuat Custom Role dan mengatur izin per aksi."),
        new(GovernanceAuditView, "Tata Kelola & Keamanan", "Lihat CCTV Audit Log", "Memantau seluruh jejak aktivitas dan perubahan data sensitif.")
    ];

    public static readonly IReadOnlyList<SystemRoleDefinition> SystemRoles =
    [
        new(
            "superadmin",
            "Superadmin (Owner)",
            "Pemilik usaha dengan kendali penuh seluruh modul, role, dan audit keamanan.",
            All.Select(p => p.Code).ToList()
        ),
        new(
            "admin",
            "Admin Operasional",
            "Mengelola master data, operasional harian, dan akun staf di bawah Superadmin (tanpa aksi kritis VOID/Hapus Bayar).",
            [
                DashboardView,
                MasterCustomersView, MasterCustomersManage,
                MasterProductsView, MasterProductsManage,
                MasterFleetView, MasterFleetManage,
                MasterBanksView,
                QuotationsView, QuotationsManage,
                DeliveryOrdersView, DeliveryOrdersManage, DeliveryOrdersCancel,
                BillingInvoicesView,
                ReportsOperationsView, ReportsOperationsExport,
                GovernanceUsersView, GovernanceUsersManage, GovernanceAuditView
            ]
        ),
        new(
            "finance",
            "Finance & Piutang",
            "Mengelola SPH, penagihan Invoice PPN 11%, pencatatan pelunasan, serta laporan pajak dan arus kas.",
            [
                DashboardView,
                MasterCustomersView, MasterProductsView, MasterBanksView,
                QuotationsView, QuotationsManage,
                DeliveryOrdersView,
                BillingInvoicesView, BillingInvoicesManage, BillingPaymentsManage,
                ReportsSalesView, ReportsSalesExport,
                ReportsCashflowView, ReportsCashflowExport,
                ReportsArAgingView, ReportsArAgingExport,
                ReportsOperationsView
            ]
        ),
        new(
            "operasional",
            "Operasional & Lapangan",
            "Fokus pada armada, supir, penerbitan Surat Jalan (DO), dan laporan volume pengiriman tanpa akses angka keuangan.",
            [
                DashboardView,
                MasterCustomersView, MasterFleetView, MasterFleetManage,
                DeliveryOrdersView, DeliveryOrdersManage,
                ReportsOperationsView
            ]
        ),
        new(
            "viewer",
            "Viewer (Direksi / Auditor)",
            "Akses baca menyeluruh untuk pemantauan eksekutif, cetak dokumen, export laporan, dan audit log.",
            [
                DashboardView,
                MasterCustomersView, MasterProductsView, MasterFleetView, MasterBanksView,
                QuotationsView, DeliveryOrdersView, BillingInvoicesView,
                ReportsSalesView, ReportsSalesExport,
                ReportsCashflowView, ReportsCashflowExport,
                ReportsArAgingView, ReportsArAgingExport,
                ReportsOperationsView, ReportsOperationsExport,
                GovernanceAuditView
            ]
        )
    ];
}

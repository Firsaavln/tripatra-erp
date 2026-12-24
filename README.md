# Tripatra ERP (Modular Monolith)

Sistem ERP distribusi BBM industri, operasional surat jalan (Delivery Order), penagihan PPN 11%, manajemen piutang, pelaporan Excel, RBAC dinamis, dan CCTV Audit Log untuk **PT. Tripatra Energi Sanjaya**.

Dokumen ini berfungsi sebagai **Single Source of Truth** untuk pengembangan lokal, standar QA ketat (*zero-regression*), blueprint penambahan modul baru, serta protokol kerja terstruktur bersama AI.

---

## 1. Ringkasan Tech Stack

| Layer | Teknologi & Standar Utama |
| :--- | :--- |
| **Backend API** | ASP.NET Core Web API (.NET 10), Modular Monolith, ProblemDetails |
| **Database & ORM** | PostgreSQL 16+, EF Core (`UseSnakeCaseNamingConvention`), 7 Skema |
| **Reporting** | ClosedXML (4 Laporan Excel `.xlsx`: Penjualan/PPN, Kas/Bank, AR Aging, Operasional DO) |
| **Security & Auth** | JWT via `HttpOnly` Cookie, Live RBAC Claims (`[RequirePermission]`), Instant Kill-Switch (`IsActive` + `TokenVersion`), Login Rate Limiter |
| **Automated QA** | xUnit + `Microsoft.EntityFrameworkCore.InMemory` (Architecture Guard, EF Integrity, Business Rules, Calculation) |
| **Frontend Web** | Next.js 16 (App Router, Turbopack), TypeScript, TanStack Query, React Hook Form + Zod, Tailwind CSS, shadcn/ui, Sonner |
| **Deployment** | Docker Compose, Nginx Reverse Proxy, Cloudflare Tunnel, GitHub Actions CI/CD |

---

## 2. Arsitektur Monorepo & Skema Database

### Struktur Folder
```text
tripatra-erp/
├── backend/
│   ├── src/TripatraErp.Api/
│   │   ├── Modules/
│   │   │   ├── Auth/            # Login, Me, Logout, User, Custom Role, RBAC Matrix, Audit Log
│   │   │   ├── MasterData/      # Customer, Produk & Harga BBM, Armada/Supir, Bank, Profil PT
│   │   │   ├── Quotations/      # Penawaran Harga (SPH) & Cetak A4
│   │   │   ├── DeliveryOrders/  # Surat Jalan Putih (Tunai) & Merah (Tempo), Tera & Segel
│   │   │   ├── Billing/         # Invoice Multi-DO, DPP/PPN 11%, Terbilang, Pembayaran, VOID
│   │   │   └── Reporting/       # Executive Dashboard & 4 Laporan Excel (ClosedXML)
│   │   └── Shared/
│   │       ├── Common/          # PagedResultDto & kontrak bersama
│   │       ├── Data/            # AppDbContext, AuditableEntity, Migrations, DbSeeder, DemoDataSeeder
│   │       ├── Middleware/      # SecurityHeadersMiddleware
│   │       ├── Security/        # PermissionCatalog, [RequirePermission], PermissionAuthorizationHandler
│   │       └── Services/        # AuditLogService, DocumentNumberService, TerbilangService
│   └── tests/TripatraErp.Tests/ # xUnit QA Suite
├── frontend/
│   └── src/
│       ├── app/(erp)/           # Halaman modul ERP (terproteksi hasPermission)
│       ├── app/(print)/         # Layout cetak A4 (SPH, DO Putih/Merah, Invoice)
│       ├── components/          # Komponen UI, Dialog Form, Layout Shell
│       ├── lib/                 # api.ts, format.ts, permissions.ts
│       ├── providers/           # AppProviders.tsx (QueryClient + global 401 Kill-Switch redirect)
│       └── types/               # Definisi tipe TypeScript per modul
├── deploy/                      # Konfigurasi Nginx Reverse Proxy & stack produksi
├── .github/workflows/           # Pipeline CI/CD (Backend Test, Frontend Verify, Auto-Deploy)
└── docs/                        # Dokumentasi arsitektur & catatan rilis
```

### Skema Database PostgreSQL (7 Skema)
| Skema | Tabel | Fungsi Utama |
| :--- | :--- | :--- |
| `core` | `users`, `company_settings`, `document_sequences` | Akun pengguna, kop surat & tarif PPN default, penomoran dokumen bulanan |
| `master` | `customers`, `products`, `fuel_price_histories`, `vehicles`, `drivers`, `bank_accounts` | Data referensi mitra, produk BBM & histori harga, armada, supir, rekening |
| `sales` | `quotations`, `quotation_items` | Surat Penawaran Harga (SPH) beserta item penawaran |
| `logistics` | `delivery_orders` | Surat Jalan pengiriman BBM, volume liter, tinggi tera, segel atas/bawah |
| `billing` | `invoices`, `invoice_items`, `invoice_payments` | Faktur penagihan PPN 11%, relasi multi-DO, dan histori pelunasan/cicilan |
| `auth` | `roles`, `permissions`, `role_permissions` | Definisi role bawaan, custom role, dan matriks izin dinamis |
| `audit` | `audit_logs` | Jejak audit permanen (*immutable*) untuk aksi sensitif & investigasi |

### Konvensi Penomoran Dokumen (`DocumentNumberService`)
Nomor dokumen otomatis bertambah per bulan dan reset ke `001` di bulan baru (menggunakan `INSERT ... ON CONFLICT ... RETURNING` atomic pada PostgreSQL):
- **SPH (Penawaran):** `001/TES-SPH/XII/2026`
- **DO (Surat Jalan):** `001/TES-DO/XII/2026`
- **Invoice (Tagihan):** `001/INV/TES/XII/2026`

---

## 3. Alur Bisnis Utama & Lifecycle Dokumen

```text
[Master Data] ──► [SPH / Quotation] ──► [Delivery Order (DO)] ──► [Invoice PPN 11%] ──► [Pelunasan / Kas Masuk]
   Customer         draft ──► sent         dispatched ──► delivered    unpaid ──► partial ──► paid
   Produk BBM       ──► approved           (Putih: TUNAI / Merah: TEMPO)   └──► void (lepas kunci DO)
   Armada/Supir
```

- **SPH (`draft` | `sent` | `approved` | `rejected` | `expired`):** Hanya SPH `approved` yang disarankan pada form DO. SPH yang sudah direferensikan oleh DO/Invoice aktif terkunci dari perubahan status maupun pengarsipan.
- **DO (`draft` | `dispatched` | `delivered` | `cancelled`):** DO terbit dengan status awal `dispatched`. Jika DO sudah ditarik ke Invoice aktif, DO tidak boleh diubah/dibatalkan/diarsipkan (hanya boleh konfirmasi terima `dispatched` → `delivered`).
- **Invoice (`unpaid` | `partial` | `paid` | `void`):** Mendukung mode pajak `inclusive` maupun `exclusive`. Jika sudah ada pembayaran (`PaidAmount > 0`), invoice terkunci dari edit dan VOID. Jika perlu dibatalkan, seluruh pembayaran harus dihapus dulu dengan alasan audit, lalu dilakukan **VOID**.

---

## 4. Quick Start Pengembangan Lokal

### Prasyarat
- **.NET 10 SDK**
- **Node.js 22+** & `npm`
- **PostgreSQL 16+** (lokal atau via Docker)

### 1. Menjalankan Backend API
```bash
cd /c/projects/tripatra-erp

# Restore, build, otomatis migrate & seed role + akun default
dotnet run --project backend/src/TripatraErp.Api

# (Opsional) Seed data demo 2 tahun untuk uji grafik, laporan Excel, dan performa
dotnet run --project backend/src/TripatraErp.Api -- --seed-demo
```

> **Catatan Windows (File Lock `MSB3027`):** Jika `dotnet test` gagal menyalin `TripatraErp.Api.exe` karena server masih menyala di terminal lain, hentikan prosesnya terlebih dahulu:
> ```bash
> taskkill //F //IM TripatraErp.Api.exe
> ```

### 2. Menjalankan Frontend Web
```bash
cd /c/projects/tripatra-erp/frontend
npm install
npm run dev
```

### 3. Membuat Migrasi Database Baru (EF Core)
```bash
cd /c/projects/tripatra-erp
dotnet ef migrations add <NamaMigrasi> \
  --project backend/src/TripatraErp.Api \
  --output-dir Shared/Data/Migrations
```

---

## 5. Standar QA Ketat (Zero-Regression Gate)

**Wajib lulus 100% sebelum commit, membuka Pull Request, atau rilis ke user.** Tidak ada pengecualian untuk perubahan kecil maupun hotfix.

```bash
cd /c/projects/tripatra-erp

# 1. Pastikan 0 hardcode [Authorize(Roles = ...)] di seluruh controller backend
grep -rn "Authorize(Roles" backend/src/TripatraErp.Api/Modules/ && exit 1 || echo "OK: Backend 100% RequirePermission"

# 2. Jalankan seluruh Automated QA Suite (xUnit) — WAJIB 0 failed
dotnet test backend --verbosity normal

# 3. Validasi TypeScript, ESLint, dan Production Build Frontend
(cd frontend && npx tsc --noEmit && npm run lint && npm run build)
```

### Cakupan Automated QA Suite (`backend/tests/TripatraErp.Tests/`)
| Test File | Aturan Ketat yang Otomatis Dikunci |
| :--- | :--- |
| `RbacAndSecurityArchitectureTests.cs` | Melarang `[Authorize(Roles = ...)]`; mewajibkan `[RequirePermission]` valid pada semua endpoint terproteksi; mewajibkan `AuditLogService` pada setiap controller dengan aksi tulis; mengunci batas *least privilege* seluruh role bawaan. |
| `DataIntegrityModelTests.cs` | Mengunci *unique index* nomor dokumen & kode master; mengunci `DeleteBehavior.Restrict` pada FK transaksi; melarang filter soft-delete `Product` merembet ke `InvoiceItem`/`QuotationItem` historis; mengunci presisi desimal uang (`18,2`/`18,4`) & liter (`12,2`); mengunci index tabel `audit_logs`. |
| `TransactionBusinessRulesTests.cs` | Menguji end-to-end anti *double-billing* DO, pelepasan DO pasca-VOID, penolakan DO/SPH lintas customer, penolakan DO `draft`/`cancelled`, anti *overpayment*, kunci edit/VOID/arsip Invoice, kunci DO tertagih, kunci SPH terpakai, validasi tanggal terima, dan reset nomor dokumen bulanan. |
| `InvoiceCalculationServiceTests.cs` | Mengunci akurasi perhitungan DPP, PPN 11% (mode *Inclusive* & *Exclusive*), dan pembulatan `MidpointRounding.AwayFromZero`. |
| `TerbilangServiceTests.cs` | Mengunci konversi angka Rupiah ke kalimat Terbilang Indonesia resmi pada cetakan Faktur A4. |

---

## 6. Kontrak Integritas Bisnis & Keamanan (Anti-Regresi)

Aturan berikut adalah **hukum tetap** sistem dan tidak boleh dilonggarkan oleh modul atau fitur baru apa pun:

1. **Anti Double-Billing & Row-Locking:**
   - Satu Delivery Order hanya boleh masuk ke **1 Invoice aktif (`PaymentStatus != "void"`)**.
   - Validasi & penagihan DO wajib berada dalam transaksi database dengan `SELECT ... FOR UPDATE` pada PostgreSQL.
   - Invoice hanya menerima DO milik **customer yang sama** dengan status `delivered` atau `dispatched`.
2. **Anti Overpayment & Immutability Invoice:**
   - Pencatatan pembayaran wajib mengunci baris `billing.invoices` (`FOR UPDATE`) dan menolak nominal `<= 0` atau `> sisa tagihan`.
   - Invoice dengan `PaidAmount > 0` atau berstatus `void` **terkunci dari edit**.
   - Invoice aktif (`unpaid`/`partial`/`paid`) **dilarang diarsipkan**. Wajib melalui prosedur **VOID dengan alasan audit** terlebih dahulu (hanya bila `PaidAmount == 0`).
3. **Kunci Dokumen Hulu (DO & SPH):**
   - DO yang sudah masuk Invoice aktif dilarang di-edit, di-cancel, di-revert ke `draft`, atau diarsipkan sebelum Invoice terkait di-VOID.
   - DO berstatus `delivered` tidak dapat diarsipkan demi audit operasional.
   - SPH `approved` yang sudah dipakai pada DO/Invoice aktif terkunci dari perubahan status maupun pengarsipan.
4. **Otorisasi Dinamis & Kill-Switch:**
   - Autentikasi memakai JWT dalam **HttpOnly Cookie** dengan verifikasi real-time `IsActive`, `TokenVersion`, dan muatan klaim `perm` dari database di setiap request.
   - Frontend wajib menangani `401 Unauthorized` secara global di `frontend/src/providers/AppProviders.tsx` (clear TanStack Query cache → redirect `/login`).
5. **Audit Trail Wajib:**
   - Setiap aksi tulis/sensitif (`CREATE`, `UPDATE`, `VOID`, `CANCEL`, `ARCHIVE`, `PAYMENT`, `EXPORT`, `LOGIN`, `ROLE/USER CHANGE`) wajib mencatat `OldValues`, `NewValues`, `Reason`, dan IP asli (`CF-Connecting-IP` → `X-Forwarded-For` → `RemoteIpAddress`).
6. **Preservasi Histori Dokumen:**
   - Mengarsipkan master data (Customer, Produk, Armada, Supir, Bank) tidak boleh menghapus atau menyembunyikan baris item pada SPH, DO, maupun Invoice historis.

---

## 7. Ringkasan Role Bawaan & Matriks RBAC

Seluruh izin terdaftar terpusat di `backend/src/TripatraErp.Api/Shared/Security/PermissionCatalog.cs`. Format kode izin mengikuti pola `<modul>.<fitur>.<aksi>` (contoh: `billing.invoices.void`, `delivery_orders.cancel`).

| Role Bawaan | Cakupan Utama | Batasan Kritis (*Least Privilege*) |
| :--- | :--- | :--- |
| `superadmin` | Akses penuh 100% modul, profil PT, matriks role, & aksi kritis | Tidak ada batasan; tidak boleh dinonaktifkan oleh role di bawahnya |
| `admin` | Master data, operasional DO (termasuk cancel), kelola user & audit | **Dilarang:** VOID Invoice, Hapus Bayar, ubah Profil PT, ubah Matriks Role |
| `finance` | SPH, Invoice, catat pelunasan, laporan penjualan/kas/aging | **Dilarang:** VOID Invoice, Hapus Bayar, ubah/cancel DO, kelola user/role |
| `operasional` | Armada/supir, terbitkan & konfirmasi DO, laporan operasional | **Dilarang:** akses angka Billing/SPH/Harga BBM/Bank/Profil PT, cancel DO, ubah Master Customer |
| `viewer` | Akses baca menyeluruh, cetak A4, export laporan, lihat audit log | **Dilarang:** seluruh aksi tulis/ubah/hapus/void/cancel |
| *Custom Role* | Dibuat dinamis oleh Superadmin di menu `/users` | Otomatis berlaku real-time di API & UI tanpa deploy ulang |

---

## 8. Blueprint Wajib Saat Menambah Modul Baru

Gunakan checklist ini setiap kali mengembangkan modul baru agar konsisten dari database sampai UI:

### Backend (`backend/src/TripatraErp.Api/Modules/<NamaModul>/`)
- [ ] **Permission Catalog:** Daftarkan konstanta izin baru (`view`, `manage`, dan aksi kritis terpisah seperti `approve`/`void`/`cancel`/`delete`) di `Shared/Security/PermissionCatalog.cs`, lalu petakan default-nya di `SystemRoles`.
- [ ] **Entities & EF Core (`AppDbContext.cs`):**
  - Turunkan entitas dari `AuditableEntity` untuk tracking waktu & soft-delete (`DeletedAt`).
  - Pasang `HasPrecision(18, 2)` untuk uang, `HasPrecision(18, 4)` untuk harga satuan DPP, dan `HasPrecision(12, 2)` untuk volume/kuantitas.
  - Pasang `HasIndex(...).IsUnique()` untuk nomor dokumen & kode master.
  - Pasang `OnDelete(DeleteBehavior.Restrict)` pada seluruh FK yang terhubung ke histori transaksi.
  - Jangan masukkan filter `MasterEntity.DeletedAt == null` pada `HasQueryFilter` tabel item/detail transaksi.
- [ ] **Service Layer:**
  - Validasi nominal/qty `<= 0`, rentang tanggal, kepemilikan customer, dan status aktif referensi sebelum menulis ke DB.
  - Gunakan transaksi + row-lock (`FOR UPDATE`) jika ada risiko *double-submit* atau *race condition* (cek `db.Database.IsRelational()` & provider `Npgsql` agar tetap kompatibel dengan InMemory test).
- [ ] **Controller Layer:**
  - **DILARANG** memakai `[Authorize(Roles = ...)]`. Wajib pakai `[RequirePermission(PermissionCatalog.*)]` pada setiap endpoint.
  - Suntikkan `AuditLogService` dan rekam setiap aksi tulis/kritikal lengkap dengan `entityId`, `entityReference`, `oldValues`, `newValues`, dan `reason`.
- [ ] **Automated Tests (xUnit):**
  - Tambahkan skenario *happy path* dan *negative edge cases* pada `TransactionBusinessRulesTests.cs` (atau file test modul baru).
  - Tambahkan assertion di `DataIntegrityModelTests.cs` (unique index, FK `Restrict`, presisi desimal) dan `RbacAndSecurityArchitectureTests.cs` (batas *least privilege*).

### Frontend (`frontend/src/app/(erp)/<nama-modul>/`)
- [ ] **Permission & Route Guard:**
  - Selalu gunakan `hasPermission(currentUser, "<permission.code>")`. **Jangan** hardcode `currentUser.role === ...` (pengecualian hanya untuk proteksi hierarki `superadmin`).
  - Pasang `enabled: canView` pada semua `useQuery` agar tidak menembak API `403` di background.
  - Tampilkan halaman **Akses Terbatas** (`ShieldAlert`) jika `!canView`.
- [ ] **Action & Modal Guard:**
  - Tampilkan tombol aksi sesuai izin granular (`.manage`, `.void`, `.cancel`, `.delete`).
  - Render dialog form hanya saat user berhak (`{canManage && <FormDialog ... />}`) untuk mencegah prefetch dropdown `403`.
  - Aksi destruktif/kritikal (`VOID`, `Hapus Bayar`, `Cancel`) wajib meminta alasan minimal 5 karakter untuk dikirim ke Audit Log.
- [ ] **Cache Synchronization:**
  - Setiap mutasi wajib melakukan `invalidateQueries` pada query modul sendiri **dan** modul hilir terkait (`dashboard`, `*-form-options`, dll.).
- [ ] **Responsif & Cetak:**
  - Sediakan tampilan *card-list* untuk mobile (`md:hidden`) dan tabel penuh untuk tablet/desktop (`hidden md:block`).

---

## 9. Protokol Kolaborasi Terstruktur dengan AI

Gunakan aturan ini saat memulai sesi baru atau meminta AI membangun fitur/memperbaiki bug agar hasil selalu akurat, langsung kompilasi (*0 compile error*), dan tidak menimbulkan regresi.

### Aturan Wajib untuk AI (Context Contract)
1. **Baca Kode Asli Sebelum Menulis:** Sebelum merevisi file yang ada, minta perintah `cat` / `grep` *read-only* untuk membaca DTO, Service, atau halaman terkait agar tidak menebak nama properti.
2. **Patuhi Hukum Tetap Proyek:** AI **dilarang** memakai `[Authorize(Roles = ...)]`, **dilarang** hardcode `currentUser.role` di halaman modul, **wajib** memasang `[RequirePermission]` + `AuditLogService`, dan **wajib** menjaga kompatibilitas EF Core InMemory untuk xUnit test.
3. **Output File Utuh & Batch Terukur:** Untuk perubahan signifikan, kerjakan per batch kecil (Backend Core → Backend Module → Frontend → xUnit Test) dan kirim **file utuh siap tempel** atau skrip Bash yang idempoten.
4. **Selalu Akhiri dengan Verifikasi:** Setiap perubahan wajib ditutup dengan perintah verifikasi Zero-Regression Gate (`dotnet test backend` dan/atau `tsc --noEmit && npm run lint && npm run build`).

### Template Prompt Memulai Fitur / Modul Baru
```text
Konteks proyek: Tripatra ERP (ikuti aturan di README.md — .NET 10 Modular Monolith, PostgreSQL 7 skema, Next.js 16 App Router, RBAC [RequirePermission], AuditLogService, hasPermission di frontend, dan xUnit QA Guard).

Tujuan: [Jelaskan fitur/modul baru atau bug yang ingin dikerjakan]

Batasan & Aturan Bisnis:
1. [Aturan bisnis / status / validasi utama]
2. [Siapa role yang boleh lihat, kelola, dan aksi kritisnya]
3. [Relasi ke modul lain jika ada]

Cara kerja:
- Pertama, sebutkan file apa saja yang perlu saya `cat` dari repo agar revisi 0 error.
- Setelah file saya kirim, kerjakan bertahap per batch (file utuh siap tempel) lengkap dengan update xUnit QA test.
```

### Template Prompt Investigasi Bug
```text
Ada bug di Tripatra ERP pada modul [nama modul]:
- Gejala / error aktual: [tempel pesan error / perilaku salah]
- Perilaku yang diharapkan: [jelaskan hasil yang benar]
- Role yang digunakan saat kejadian: [superadmin / finance / operasional / custom role]

Berikan perintah read-only (grep/cat) untuk memeriksa root cause terlebih dahulu, lalu berikan perbaikan file utuh beserta unit test xUnit agar bug ini tidak terulang.
```

---

## 10. Checklist UAT Pra-Rilis ke User

Jalankan verifikasi manual singkat berikut sebelum menyerahkan versi baru ke user:

1. **Custom Role (`finance_junior`):**
   - Superadmin membuat Custom Role tanpa izin `billing.invoices.void` & `billing.payments.delete`, lalu tugaskan ke akun uji.
   - Login akun uji → pastikan bisa membuat Invoice & mencatat pembayaran, namun tombol **VOID** & **Hapus Pembayaran** tersembunyi (dan API menolak `403` jika ditembak langsung).
2. **Isolasi Akses (`operasional`):**
   - Akses langsung URL `/invoices`, `/products`, `/bank-accounts`, dan `/settings` → wajib tampil layar **Akses Terbatas** tanpa crash.
   - Terbitkan DO → konfirmasi **Diterima** → buat Invoice dari DO tersebut → coba edit/cancel DO → sistem wajib menolak karena DO sudah tertagih.
3. **Integritas Billing & Audit Log:**
   - Tarik DO yang sama ke Invoice kedua → wajib ditolak (*anti double-billing*).
   - Input pembayaran melebihi sisa tagihan → wajib ditolak (*anti overpayment*).
   - Lakukan **VOID** dengan alasan → cek tab **CCTV Audit Log** di `/users` → pastikan aktor, nomor dokumen, alasan, dan IP terekam.
4. **Instant Kill-Switch:**
   - Superadmin menekan **Cabut Sesi** atau menonaktifkan akun uji → klik apa pun di browser akun uji wajib langsung membersihkan cache dan melempar ke `/login`.
5. **Cetakan A4 & Export Excel:**
   - Cek pratinjau cetak A4: SPH, DO Lembar Putih (Tunai), DO Lembar Merah (Tempo), dan Invoice (Belum Lunas / Lunas / VOID).
   - Unduh dan buka 4 file laporan `.xlsx` di Microsoft Excel / WPS Office untuk memastikan format angka, tanggal, dan subtotal rapi.

---

## 11. Alur Branch & Rilis (Git Flow)

- **`feature/<nama-fitur>`** — Pengembangan modul baru, perbaikan bug, atau hardening QA.
- **`develop`** — Branch integrasi & staging (PR wajib lolos CI `Backend Test` + `Frontend Verify`).
- **`main`** — Branch produksi (merge dari `develop` memicu auto-deploy ke server via GitHub Actions).

### Format Pesan Commit (Conventional Commits)
- `feat(<modul>): ...` — Fitur baru (contoh: `feat(billing): add multi-do invoice void reason`)
- `fix(<modul>): ...` — Perbaikan bug (contoh: `fix(delivery-orders): lock billed do from cancellation`)
- `test(<modul>): ...` — Penambahan/pembaruan automated QA test
- `chore(<area>): ...` — Konfigurasi build, Docker, CI/CD, atau dokumentasi

```bash
# Alur standar kerja fitur baru
git checkout develop && git pull origin develop
git checkout -b feature/<nama-fitur>

# ... kerjakan kode + test + jalankan Zero-Regression Gate ...
git add .
git commit -m "feat(<modul>): ringkasan perubahan"
git push -u origin feature/<nama-fitur>
```

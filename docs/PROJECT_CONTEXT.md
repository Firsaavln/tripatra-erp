# Project Context: Mini ERP PT. Tripatra Energi Sanjaya

## Arsitektur & Stack (Terkunci)
- Pola: Modular Monolith (Backend & Frontend terpisah dalam 1 Monorepo)
- Backend: ASP.NET Core Web API (.NET 10 LTS, C#) + EF Core Code-First + xUnit + ClosedXML
- Database: PostgreSQL 16 (5 Schema: core, master, sales, logistics, billing)
- Frontend: Next.js (App Router, TypeScript) + Tailwind CSS + shadcn/ui + Recharts + TanStack Table & Query + React Hook Form + Zod + react-to-print
- Auth: JWT via HttpOnly Cookie + RBAC + Rate Limiter + Security Headers
- Infra: Docker (Multi-Stage) + Nginx Reverse Proxy + GitHub Actions CI/CD (develop -> Testing, main -> Production)

## Konvensi Koding
- Backend dikelompokkan per domain di `Modules/` (Controller tipis, logika di Service, kontrak JSON di DTO).
- Uang & PPN wajib `decimal` dengan `MidpointRounding.AwayFromZero`.
- Tanggal dokumen gunakan `DateOnly`, timestamp audit gunakan `DateTime.UtcNow`.
- Bahasa Inggris untuk nama tabel/kolom/kode; Bahasa Indonesia untuk label UI dan cetakan A4.

## Format Dokumen Cetak (A4)
- Penawaran Harga (SPH): XXX/TES-SPH/ROMAWI/TAHUN (harga berkala tgl 1 & 15, min. order 5.000 L).
- Delivery Order (DO): XXX/TES-DO/ROMAWI/TAHUN (Lembar Putih = Tunai, Lembar Merah = Tempo).
- Invoice: XXX/INV/TES/ROMAWI/TAHUN (pecah DPP, PPN 11%, Total, Terbilang bahasa Indonesia).

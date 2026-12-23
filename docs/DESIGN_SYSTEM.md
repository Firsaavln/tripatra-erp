# Design System: Tripatra ERP (Clean Enterprise & Multi-Device)

## Theme: Clean Light Enterprise
- Canvas: #F8FAFC | Surface Card & Sidebar: #FFFFFF | Hairline Border: #E2E8F0
- Text Primary: #0F172A | Text Secondary: #475569 | Text Muted: #64748B
- Brand Primary: #0F172A (CTA) | Active Nav Accent: #1D4ED8 on #EFF6FF
- Semantic: Emerald (#059669 Lunas/Aktif), Sky (#0284C7 Tunai/DO Putih), Rose (#E11D48 Tempo/Overdue/DO Merah), Amber (#D97706 Pending/Harga BBM)

## Typography
- UI Sans: Inter | Numbers/Document Codes: JetBrains Mono + tabular-nums
- Semua nominal Rupiah, Liter, dan persentase wajib menggunakan class `.erp-num`.

## Multi-Device Breakpoints
- Mobile (<640px): 1-col stack, Drawer nav, mobile card-list for tables.
- Tablet (640px-1023px): 2x2 KPI, Drawer nav, responsive table.
- Desktop (1024px-1919px): Collapsible white sidebar (252px / 72px rail), 12-col symmetric grid (4x3, 8+4, 6+6).
- TV / 4K (>=1920px, custom `3xl:`): Max width 1920px, scaled typography & chart heights for wallboard readability.

## Mandatory Page Primitives
Semua halaman modul (Fase 2-5) wajib memakai `PageHeader` dan `SectionCard` dari `src/components/layout/PagePrimitives.tsx`.

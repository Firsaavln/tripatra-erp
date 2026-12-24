# Tripatra ERP (Modular Monolith)

Sistem ERP distribusi BBM dan penagihan PT. Tripatra Energi Sanjaya.

## Struktur Monorepo
- `backend/` — ASP.NET Core Web API + PostgreSQL (EF Core) + xUnit
- `frontend/` — Next.js (App Router + TypeScript + shadcn/ui)
- `deploy/` — Docker Compose (dev, testing, prod) & Nginx Reverse Proxy
- `.github/workflows/` — Pipeline CI/CD (Testing & Production)
- `docs/` — Dokumentasi arsitektur & konteks proyek

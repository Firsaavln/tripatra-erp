## Ringkasan Perubahan
- 

## Modul Terdampak
- [ ] Backend (.NET 10 / EF Core)
- [ ] Frontend (Next.js / Clean Light UI)
- [ ] Database Migration / Schema
- [ ] DevOps / CI-CD

## Checklist Verifikasi Enterprise
- [ ] `dotnet test backend/TripatraErp.sln` lulus 100% (0 error, 0 warning)
- [ ] `npx tsc --noEmit`, `npm run lint`, dan `npm run build` di `frontend/` lulus
- [ ] Responsif teruji (Ponsel, Tablet, Desktop, TV/4K)
- [ ] Tidak ada rahasia/password/`.env` ikut ter-commit

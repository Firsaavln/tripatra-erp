"use client";

import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  Archive,
  Building2,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  CreditCard,
  Pencil,
  Plus,
  Search,
  ShieldAlert,
  X,
} from "lucide-react";
import { apiFetch, ApiError } from "@/lib/api";
import { formatNumber, getCompanyInitials } from "@/lib/format";
import { hasPermission } from "@/lib/permissions";
import type { AuthUser } from "@/types/api";
import type { CustomerItem, CustomerListResponse } from "@/types/master";
import { PageHeader, SectionCard } from "@/components/layout/PagePrimitives";
import { StatCard } from "@/components/dashboard/StatCard";
import { CustomerFormDialog } from "@/components/master/CustomerFormDialog";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";

export default function CustomersPage() {
  const queryClient = useQueryClient();

  const [searchInput, setSearchInput] = useState("");
  const [appliedSearch, setAppliedSearch] = useState("");
  const [term, setTerm] = useState("");
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);

  const [formOpen, setFormOpen] = useState(false);
  const [editingCustomer, setEditingCustomer] = useState<CustomerItem | null>(null);
  const [archivingCustomer, setArchivingCustomer] = useState<CustomerItem | null>(null);
  const [isArchiving, setIsArchiving] = useState(false);

  const { data: currentUser, isLoading: isAuthLoading } = useQuery({
    queryKey: ["auth-me"],
    queryFn: () => apiFetch<AuthUser>("/auth/me"),
  });

  const canView = hasPermission(currentUser, "master.customers.view");
  const canManage = hasPermission(currentUser, "master.customers.manage");

  const { data: res, isLoading } = useQuery({
    queryKey: ["customers", appliedSearch, term, status, page],
    queryFn: () => {
      const params = new URLSearchParams({
        page: String(page),
        pageSize: "10",
      });
      if (appliedSearch) params.set("q", appliedSearch);
      if (term) params.set("term", term);
      if (status) params.set("status", status);
      return apiFetch<CustomerListResponse>(`/master/customers?${params.toString()}`);
    },
    enabled: canView,
  });

  const refreshData = () => {
    queryClient.invalidateQueries({ queryKey: ["customers"] });
    queryClient.invalidateQueries({ queryKey: ["quotation-form-options"] });
    queryClient.invalidateQueries({ queryKey: ["delivery-order-form-options"] });
    queryClient.invalidateQueries({ queryKey: ["invoice-form-options"] });
    queryClient.invalidateQueries({ queryKey: ["dashboard"] });
  };

  const handleApplySearch = (e: React.FormEvent) => {
    e.preventDefault();
    setAppliedSearch(searchInput.trim());
    setPage(1);
  };

  const handleResetFilters = () => {
    setSearchInput("");
    setAppliedSearch("");
    setTerm("");
    setStatus("");
    setPage(1);
  };

  const handleConfirmArchive = async () => {
    if (!archivingCustomer) return;
    setIsArchiving(true);
    try {
      await apiFetch<void>(`/master/customers/${archivingCustomer.id}`, {
        method: "DELETE",
      });
      toast.success(`Customer ${archivingCustomer.name} berhasil diarsipkan.`);
      setArchivingCustomer(null);
      refreshData();
    } catch (err) {
      toast.error(
        err instanceof ApiError ? err.message : "Gagal mengarsipkan customer."
      );
    } finally {
      setIsArchiving(false);
    }
  };

  if (isAuthLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-16 w-full rounded-2xl" />
        <Skeleton className="h-64 w-full rounded-2xl" />
      </div>
    );
  }

  if (!canView) {
    return (
      <SectionCard>
        <div className="flex flex-col items-center justify-center py-14 text-center">
          <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-50 text-rose-600">
            <ShieldAlert className="h-6 w-6" />
          </div>
          <h2 className="text-base font-bold text-slate-900">Akses Terbatas</h2>
          <p className="mt-1 max-w-md text-xs leading-relaxed text-slate-500">
            Role akun Anda tidak memiliki izin <strong>Lihat Customer</strong>. Hubungi
            Superadmin jika Anda memerlukan akses ke Master Data Customer.
          </p>
        </div>
      </SectionCard>
    );
  }

  const summary = res?.summary ?? { total: 0, active: 0, cod: 0, tempo: 0 };
  const paged = res?.data;
  const items = paged?.items ?? [];
  const hasFilters = Boolean(appliedSearch || term || status);

  return (
    <div className="space-y-5 3xl:space-y-6">
      {/* Zona 1: Header */}
      <PageHeader
        title="Master Data Customer"
        subtitle="Direktori pembeli resmi untuk Penawaran Harga (SPH), Delivery Order, dan Invoice PPN 11%"
        actions={
          canManage && (
            <Button
              onClick={() => {
                setEditingCustomer(null);
                setFormOpen(true);
              }}
              className="h-9 gap-1.5 rounded-xl bg-slate-900 px-4 text-xs font-semibold text-white hover:bg-slate-800 3xl:h-10 3xl:text-sm"
            >
              <Plus className="h-4 w-4" />
              Tambah Customer
            </Button>
          )
        }
      />

      {/* Zona 2: 4 KPI Cards Simetris */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4 3xl:gap-6">
        <StatCard
          label="Total Customer"
          value={formatNumber(summary.total)}
          unit="mitra"
          tone="slate"
          icon={Building2}
          hint="Terdaftar pada database ERP"
        />
        <StatCard
          label="Customer Aktif"
          value={formatNumber(summary.active)}
          unit="aktif"
          tone="emerald"
          icon={CheckCircle2}
          hint="Tersedia untuk transaksi baru"
        />
        <StatCard
          label="Termin COD / Tunai"
          value={formatNumber(summary.cod)}
          unit="mitra"
          tone="sky"
          icon={CreditCard}
          hint="Default DO Lembar Putih"
        />
        <StatCard
          label="Termin Tempo"
          value={formatNumber(summary.tempo)}
          unit="mitra"
          tone="amber"
          icon={Clock}
          hint="Default DO Lembar Merah"
        />
      </div>

      {/* Zona 3: Unified Toolbar & Data Surface */}
      <SectionCard noPadding>
        {/* Filter Bar */}
        <div className="flex flex-col gap-3 border-b border-slate-100 p-4 sm:px-5 lg:flex-row lg:items-center lg:justify-between">
          <form
            onSubmit={handleApplySearch}
            className="flex flex-1 flex-wrap items-center gap-2"
          >
            <div className="relative min-w-[220px] flex-1 sm:max-w-sm">
              <Search className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-slate-400" />
              <input
                type="text"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Cari nama, kode, NPWP, atau PIC..."
                className="h-9 w-full rounded-xl border border-slate-200 bg-slate-50/70 pr-3 pl-9 text-xs text-slate-900 placeholder:text-slate-400 focus:border-slate-400 focus:bg-white focus:outline-none 3xl:h-10 3xl:text-sm"
              />
            </div>

            <select
              value={term}
              onChange={(e) => {
                setTerm(e.target.value);
                setPage(1);
              }}
              aria-label="Filter Termin"
              className="h-9 rounded-xl border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 focus:border-slate-400 focus:outline-none 3xl:h-10 3xl:text-sm"
            >
              <option value="">Semua Termin</option>
              <option value="COD">COD / Tunai</option>
              <option value="TEMPO">Tempo</option>
            </select>

            <select
              value={status}
              onChange={(e) => {
                setStatus(e.target.value);
                setPage(1);
              }}
              aria-label="Filter Status"
              className="h-9 rounded-xl border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 focus:border-slate-400 focus:outline-none 3xl:h-10 3xl:text-sm"
            >
              <option value="">Semua Status</option>
              <option value="active">Aktif</option>
              <option value="inactive">Nonaktif</option>
            </select>

            <Button
              type="submit"
              variant="outline"
              size="sm"
              className="h-9 rounded-xl border-slate-200 bg-white text-xs text-slate-700 3xl:h-10 3xl:text-sm"
            >
              Cari
            </Button>

            {hasFilters && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={handleResetFilters}
                className="h-9 gap-1 rounded-xl text-xs text-slate-500 hover:text-slate-900"
              >
                <X className="h-3.5 w-3.5" />
                Reset
              </Button>
            )}
          </form>

          <p className="erp-num text-xs text-slate-500">
            Menampilkan <strong className="text-slate-800">{items.length}</strong> dari{" "}
            <strong className="text-slate-800">{paged?.totalCount ?? 0}</strong> data
          </p>
        </div>

        {/* Loading State */}
        {isLoading ? (
          <div className="space-y-3 p-5">
            {[1, 2, 3, 4].map((i) => (
              <Skeleton key={i} className="h-14 w-full rounded-xl" />
            ))}
          </div>
        ) : items.length === 0 ? (
          <div className="px-5 py-14 text-center">
            <p className="text-sm font-semibold text-slate-700">
              Tidak ada data customer yang sesuai
            </p>
            <p className="mt-1 text-xs text-slate-500">
              {hasFilters
                ? "Ubah kata kunci atau reset filter pencarian."
                : "Klik tombol Tambah Customer untuk mendaftarkan mitra pertama."}
            </p>
          </div>
        ) : (
          <>
            {/* Mobile Card-List (Ponsel) */}
            <div className="divide-y divide-slate-100 md:hidden">
              {items.map((c) => (
                <div key={c.id} className="space-y-3 p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-3">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-xs font-bold text-slate-700 ring-1 ring-slate-200/80">
                        {getCompanyInitials(c.name)}
                      </div>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-slate-900">
                          {c.name}
                        </p>
                        <p className="erp-num text-xs text-slate-500">{c.code}</p>
                      </div>
                    </div>
                    <span
                      className={`shrink-0 rounded-md px-2 py-0.5 text-[10px] font-semibold ${
                        c.isActive
                          ? "bg-emerald-50 text-emerald-700"
                          : "bg-slate-100 text-slate-500"
                      }`}
                    >
                      {c.isActive ? "Aktif" : "Nonaktif"}
                    </span>
                  </div>

                  <p className="line-clamp-2 text-xs text-slate-600">{c.address}</p>

                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span
                      className={`rounded-md px-2 py-0.5 text-[11px] font-semibold ${
                        c.defaultPaymentTerm === "TEMPO"
                          ? "bg-amber-50 text-amber-700"
                          : "bg-sky-50 text-sky-700"
                      }`}
                    >
                      {c.defaultPaymentTerm === "TEMPO"
                        ? `TEMPO ${c.defaultTempoDays} Hr`
                        : "COD / Tunai"}
                    </span>
                    <span className="erp-num text-[11px] text-slate-500">
                      {c.npwp || "Tanpa NPWP"}
                    </span>
                  </div>

                  {canManage && (
                    <div className="flex items-center justify-end gap-2 border-t border-slate-100 pt-2.5">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          setEditingCustomer(c);
                          setFormOpen(true);
                        }}
                        className="h-8 gap-1.5 rounded-lg text-xs"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                        Edit
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setArchivingCustomer(c)}
                        className="h-8 gap-1.5 rounded-lg text-xs text-rose-600 hover:bg-rose-50 hover:text-rose-700"
                      >
                        <Archive className="h-3.5 w-3.5" />
                        Arsip
                      </Button>
                    </div>
                  )}
                </div>
              ))}
            </div>

            {/* Desktop, Tablet & TV Table */}
            <div className="erp-scroll hidden overflow-x-auto md:block">
              <table className="min-w-full divide-y divide-slate-200/80 text-left text-xs 3xl:text-sm">
                <thead className="bg-slate-50/90 text-[10px] font-semibold uppercase tracking-wider text-slate-500 3xl:text-xs">
                  <tr>
                    <th className="px-5 py-3">Perusahaan &amp; Alamat</th>
                    <th className="px-4 py-3">NPWP &amp; Kontak</th>
                    <th className="px-4 py-3">Termin Default</th>
                    <th className="px-4 py-3 text-center">Dokumen</th>
                    <th className="px-4 py-3">Status</th>
                    {canManage && <th className="px-5 py-3 text-right">Aksi</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 bg-white">
                  {items.map((c) => (
                    <tr key={c.id} className="align-middle transition hover:bg-slate-50/80">
                      <td className="px-5 py-3.5">
                        <div className="flex items-center gap-3">
                          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-xs font-bold text-slate-700 ring-1 ring-slate-200/80">
                            {getCompanyInitials(c.name)}
                          </div>
                          <div className="min-w-0 max-w-sm">
                            <div className="flex items-center gap-2">
                              <span className="truncate font-semibold text-slate-900">
                                {c.name}
                              </span>
                              <span className="erp-num shrink-0 rounded-md border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-[10px] font-medium text-slate-600">
                                {c.code}
                              </span>
                            </div>
                            <p
                              className="mt-0.5 truncate text-[11px] text-slate-500"
                              title={c.address}
                            >
                              {c.address}
                            </p>
                          </div>
                        </div>
                      </td>

                      <td className="px-4 py-3.5">
                        <p className="erp-num text-slate-700">{c.npwp || "—"}</p>
                        <p className="mt-0.5 text-[11px] text-slate-500">
                          {c.picName ? `${c.picTitle}: ${c.picName}` : c.picTitle}
                          {c.phone ? ` · ${c.phone}` : ""}
                        </p>
                      </td>

                      <td className="px-4 py-3.5">
                        <span
                          className={`inline-flex rounded-md px-2 py-0.5 text-[11px] font-semibold ${
                            c.defaultPaymentTerm === "TEMPO"
                              ? "bg-amber-50 text-amber-700"
                              : "bg-sky-50 text-sky-700"
                          }`}
                        >
                          {c.defaultPaymentTerm === "TEMPO"
                            ? `TEMPO ${c.defaultTempoDays} Hr`
                            : "COD / Tunai"}
                        </span>
                      </td>

                      <td className="px-4 py-3.5">
                        <div className="erp-num flex items-center justify-center gap-1.5 text-[11px] font-medium">
                          <span className="rounded-md bg-slate-100 px-1.5 py-0.5 text-slate-700">
                            {c.quotationsCount} SPH
                          </span>
                          <span className="rounded-md bg-blue-50 px-1.5 py-0.5 text-blue-700">
                            {c.deliveryOrdersCount} DO
                          </span>
                          <span className="rounded-md bg-emerald-50 px-1.5 py-0.5 text-emerald-700">
                            {c.invoicesCount} INV
                          </span>
                        </div>
                      </td>

                      <td className="px-4 py-3.5">
                        <span
                          className={`inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 text-[11px] font-semibold ${
                            c.isActive
                              ? "bg-emerald-50 text-emerald-700"
                              : "bg-slate-100 text-slate-500"
                          }`}
                        >
                          <span
                            className={`h-1.5 w-1.5 rounded-full ${
                              c.isActive ? "bg-emerald-500" : "bg-slate-400"
                            }`}
                          />
                          {c.isActive ? "Aktif" : "Nonaktif"}
                        </span>
                      </td>

                      {canManage && (
                        <td className="px-5 py-3.5 text-right">
                          <div className="inline-flex items-center gap-1">
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => {
                                setEditingCustomer(c);
                                setFormOpen(true);
                              }}
                              className="h-8 gap-1 rounded-lg px-2.5 text-xs text-slate-700 hover:bg-slate-100"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                              Edit
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => setArchivingCustomer(c)}
                              className="h-8 gap-1 rounded-lg px-2.5 text-xs text-rose-600 hover:bg-rose-50 hover:text-rose-700"
                            >
                              <Archive className="h-3.5 w-3.5" />
                              Arsip
                            </Button>
                          </div>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}

        {/* Pagination Footer */}
        {paged && paged.totalPages > 1 && (
          <div className="flex items-center justify-between border-t border-slate-100 bg-slate-50/50 px-5 py-3">
            <p className="erp-num text-xs text-slate-500">
              Halaman <strong className="text-slate-800">{paged.page}</strong> dari{" "}
              <strong className="text-slate-800">{paged.totalPages}</strong>
            </p>
            <div className="flex items-center gap-1.5">
              <Button
                variant="outline"
                size="sm"
                disabled={paged.page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="h-8 gap-1 rounded-lg border-slate-200 bg-white text-xs"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
                Sebelumnya
              </Button>
              <Button
                variant="outline"
                size="sm"
                disabled={paged.page >= paged.totalPages}
                onClick={() => setPage((p) => p + 1)}
                className="h-8 gap-1 rounded-lg border-slate-200 bg-white text-xs"
              >
                Berikutnya
                <ChevronRight className="h-3.5 w-3.5" />
              </Button>
            </div>
          </div>
        )}
      </SectionCard>

      {/* Modal Tambah / Edit Customer */}
      {canManage && (
        <CustomerFormDialog
          open={formOpen}
          onOpenChange={setFormOpen}
          customer={editingCustomer}
          onSaved={refreshData}
        />
      )}

      {/* Dialog Konfirmasi Arsip (Soft Delete) */}
      <Dialog
        open={Boolean(archivingCustomer)}
        onOpenChange={(open) => !open && setArchivingCustomer(null)}
      >
        <DialogContent className="rounded-2xl border-slate-200 bg-white sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="text-base font-bold text-slate-900">
              Arsipkan Customer?
            </DialogTitle>
            <DialogDescription className="text-xs leading-relaxed text-slate-600">
              Customer{" "}
              <strong className="text-slate-900">{archivingCustomer?.name}</strong>{" "}
              ({archivingCustomer?.code}) akan disembunyikan dari daftar aktif. Seluruh
              riwayat Penawaran, DO, dan Invoice lama tetap tersimpan aman untuk audit.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setArchivingCustomer(null)}
              className="rounded-xl border-slate-300"
            >
              Batal
            </Button>
            <Button
              type="button"
              disabled={isArchiving}
              onClick={handleConfirmArchive}
              className="rounded-xl bg-rose-600 text-white hover:bg-rose-700"
            >
              {isArchiving ? "Mengarsipkan..." : "Ya, Arsipkan"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

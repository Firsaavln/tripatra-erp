"use client";

import { useState } from "react";
import Link from "next/link";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  AlertCircle,
  Ban,
  ChevronLeft,
  ChevronRight,
  CreditCard,
  Pencil,
  Plus,
  Printer,
  Receipt,
  Search,
  ShieldAlert,
  Wallet,
  X,
} from "lucide-react";
import { apiFetch, ApiError } from "@/lib/api";
import { formatDateId, formatLiter, formatNumber, formatRupiah } from "@/lib/format";
import { hasPermission } from "@/lib/permissions";
import type { AuthUser } from "@/types/api";
import type {
  InvoiceListItem,
  InvoiceListResponse,
  InvoicePaymentStatus,
} from "@/types/invoices";
import { PageHeader, SectionCard } from "@/components/layout/PagePrimitives";
import { StatCard } from "@/components/dashboard/StatCard";
import { InvoiceFormDialog } from "@/components/invoices/InvoiceFormDialog";
import { InvoicePaymentDialog } from "@/components/invoices/InvoicePaymentDialog";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";

const STATUS_META: Record<InvoicePaymentStatus, { label: string; badge: string }> = {
  unpaid: { label: "BELUM BAYAR", badge: "bg-amber-50 text-amber-700" },
  partial: { label: "CICILAN", badge: "bg-sky-50 text-sky-700" },
  paid: { label: "LUNAS", badge: "bg-emerald-50 text-emerald-700" },
  void: { label: "VOID", badge: "bg-slate-100 text-slate-500 line-through" },
};

export default function InvoicesPage() {
  const queryClient = useQueryClient();

  const [searchInput, setSearchInput] = useState("");
  const [appliedSearch, setAppliedSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [monthFilter, setMonthFilter] = useState("");
  const [page, setPage] = useState(1);

  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [paymentInvoiceId, setPaymentInvoiceId] = useState<number | null>(null);
  const [voidingInvoice, setVoidingInvoice] = useState<InvoiceListItem | null>(null);
  const [voidReason, setVoidReason] = useState("");
  const [isMutating, setIsMutating] = useState(false);

  const { data: currentUser, isLoading: isAuthLoading } = useQuery({
    queryKey: ["auth-me"],
    queryFn: () => apiFetch<AuthUser>("/auth/me"),
  });

  const canView = hasPermission(currentUser, "billing.invoices.view");
  const canManage = hasPermission(currentUser, "billing.invoices.manage");
  const canVoid = hasPermission(currentUser, "billing.invoices.void");
  const canManagePayments = hasPermission(currentUser, "billing.payments.manage");
  const canDeletePayments = hasPermission(currentUser, "billing.payments.delete");

  const { data: res, isLoading } = useQuery({
    queryKey: ["invoices", appliedSearch, statusFilter, monthFilter, page],
    queryFn: () => {
      const params = new URLSearchParams({ page: String(page), pageSize: "10" });
      if (appliedSearch) params.set("q", appliedSearch);
      if (statusFilter) params.set("status", statusFilter);
      if (monthFilter) params.set("month", monthFilter);
      return apiFetch<InvoiceListResponse>(`/invoices?${params.toString()}`);
    },
    enabled: canView,
  });

  const refreshAll = () => {
    queryClient.invalidateQueries({ queryKey: ["invoices"] });
    queryClient.invalidateQueries({ queryKey: ["invoice-form-options"] });
    queryClient.invalidateQueries({ queryKey: ["dashboard"] });
    queryClient.invalidateQueries({ queryKey: ["customers"] });
  };

  const handleConfirmVoid = async () => {
    if (!voidingInvoice) return;
    const trimmedReason = voidReason.trim();
    if (trimmedReason.length < 5) {
      toast.error("Masukkan alasan pembatalan (VOID) minimal 5 karakter untuk jejak audit.");
      return;
    }

    setIsMutating(true);
    try {
      const params = new URLSearchParams({ reason: trimmedReason });
      await apiFetch(`/invoices/${voidingInvoice.id}/void?${params.toString()}`, {
        method: "PATCH",
      });
      toast.success(`Invoice ${voidingInvoice.invoiceNo} berhasil di-VOID.`);
      setVoidingInvoice(null);
      setVoidReason("");
      refreshAll();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Gagal melakukan VOID invoice.");
    } finally {
      setIsMutating(false);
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
            Role akun Anda tidak memiliki izin <strong>Lihat &amp; Cetak Invoice</strong>.
            Hubungi Superadmin jika Anda memerlukan akses ke modul Invoice &amp; Piutang.
          </p>
        </div>
      </SectionCard>
    );
  }

  const summary = res?.summary ?? {
    totalInvoices: 0,
    unpaidOrPartialCount: 0,
    overdueCount: 0,
    totalBilledAmount: 0,
    totalPaidAmount: 0,
    totalOutstandingAmount: 0,
  };
  const paged = res?.data;
  const items = paged?.items ?? [];
  const hasFilters = Boolean(appliedSearch || statusFilter || monthFilter);

  return (
    <div className="space-y-5 3xl:space-y-6">
      <PageHeader
        title="Invoice & Piutang (PPN 11%)"
        subtitle="Penagihan resmi multi-DO, perhitungan DPP/PPN & Terbilang otomatis, serta pemantauan arus kas dan pelunasan"
        actions={
          canManage && (
            <Button
              onClick={() => {
                setEditingId(null);
                setFormOpen(true);
              }}
              className="h-9 gap-1.5 rounded-xl bg-slate-900 px-4 text-xs font-semibold text-white hover:bg-slate-800 3xl:h-10 3xl:text-sm"
            >
              <Plus className="h-4 w-4" />
              Buat Invoice Baru
            </Button>
          )
        }
      />

      {/* 4 KPI Cards Simetris */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4 3xl:gap-6">
        <StatCard
          label="Total Omzet Tertagih"
          value={formatRupiah(summary.totalBilledAmount)}
          tone="slate"
          icon={Receipt}
          hint={`${formatNumber(summary.totalInvoices)} invoice aktif (non-void)`}
        />
        <StatCard
          label="Total Terbayar (Kas Masuk)"
          value={formatRupiah(summary.totalPaidAmount)}
          tone="emerald"
          icon={Wallet}
          hint="Akumulasi pembayaran terverifikasi"
        />
        <StatCard
          label="Sisa Piutang Aktif"
          value={formatRupiah(summary.totalOutstandingAmount)}
          tone="amber"
          icon={CreditCard}
          hint={`${summary.unpaidOrPartialCount} invoice belum lunas`}
        />
        <StatCard
          label="Invoice Jatuh Tempo"
          value={formatNumber(summary.overdueCount)}
          unit="faktur"
          tone="rose"
          icon={AlertCircle}
          hint="Melewati batas tanggal jatuh tempo"
        />
      </div>

      {/* Unified Filter & Table */}
      <SectionCard noPadding>
        <div className="flex flex-col gap-3 border-b border-slate-100 p-4 sm:px-5 lg:flex-row lg:items-center lg:justify-between">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              setAppliedSearch(searchInput.trim());
              setPage(1);
            }}
            className="flex flex-1 flex-wrap items-center gap-2"
          >
            <div className="relative min-w-[210px] flex-1 sm:max-w-xs">
              <Search className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-slate-400" />
              <input
                type="text"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Cari no. invoice, customer, no. PO..."
                className="h-9 w-full rounded-xl border border-slate-200 bg-slate-50/70 pr-3 pl-9 text-xs text-slate-900 placeholder:text-slate-400 focus:border-slate-400 focus:bg-white focus:outline-none 3xl:h-10 3xl:text-sm"
              />
            </div>

            <select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
              aria-label="Filter Status Pembayaran"
              className="h-9 rounded-xl border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 focus:border-slate-400 focus:outline-none 3xl:h-10 3xl:text-sm"
            >
              <option value="">Semua Status</option>
              <option value="unpaid">Belum Bayar</option>
              <option value="partial">Cicilan (Partial)</option>
              <option value="overdue">Jatuh Tempo (Overdue)</option>
              <option value="paid">Lunas</option>
              <option value="void">Void / Batal</option>
            </select>

            <input
              type="month"
              value={monthFilter}
              onChange={(e) => {
                setMonthFilter(e.target.value);
                setPage(1);
              }}
              aria-label="Filter Bulan Invoice"
              className="h-9 rounded-xl border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 focus:border-slate-400 focus:outline-none 3xl:h-10 3xl:text-sm"
            />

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
                onClick={() => {
                  setSearchInput("");
                  setAppliedSearch("");
                  setStatusFilter("");
                  setMonthFilter("");
                  setPage(1);
                }}
                className="h-9 gap-1 rounded-xl text-xs text-slate-500 hover:text-slate-900"
              >
                <X className="h-3.5 w-3.5" />
                Reset
              </Button>
            )}
          </form>

          <p className="erp-num text-xs text-slate-500">
            Menampilkan <strong className="text-slate-800">{items.length}</strong> dari{" "}
            <strong className="text-slate-800">{paged?.totalCount ?? 0}</strong> invoice
          </p>
        </div>

        {isLoading ? (
          <div className="space-y-3 p-5">
            {[1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-16 w-full rounded-xl" />
            ))}
          </div>
        ) : items.length === 0 ? (
          <div className="px-5 py-14 text-center">
            <p className="text-sm font-semibold text-slate-700">
              Belum ada Invoice Tagihan
            </p>
            <p className="mt-1 text-xs text-slate-500">
              {hasFilters
                ? "Ubah filter untuk melihat faktur lainnya."
                : "Klik tombol Buat Invoice Baru untuk menerbitkan tagihan pertama dari DO Anda."}
            </p>
          </div>
        ) : (
          <>
            {/* Mobile Card-List */}
            <div className="divide-y divide-slate-100 md:hidden">
              {items.map((item) => {
                const editable =
                  item.paymentStatus === "unpaid" && item.paidAmount === 0;
                const canOpenPaymentModal =
                  item.paymentStatus !== "void" &&
                  (canManagePayments || canDeletePayments || item.paidAmount > 0);

                return (
                  <div key={item.id} className="space-y-2.5 p-4">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="erp-num text-xs font-bold text-slate-900">
                          {item.invoiceNo}
                        </p>
                        <p className="truncate text-sm font-semibold text-slate-800">
                          {item.customerNameSnapshot}
                        </p>
                      </div>
                      <span
                        className={`shrink-0 rounded-md px-2 py-0.5 text-[10px] font-bold ${
                          item.isOverdue
                            ? "bg-rose-50 text-rose-700 ring-1 ring-rose-200"
                            : STATUS_META[item.paymentStatus].badge
                        }`}
                      >
                        {item.isOverdue
                          ? `LEWAT ${item.daysOverdue} HR`
                          : STATUS_META[item.paymentStatus].label}
                      </span>
                    </div>

                    <div className="flex items-center justify-between text-xs">
                      <span className="text-slate-500">
                        Jatuh tempo: {formatDateId(item.dueDate)}
                      </span>
                      <span className="erp-num font-bold text-slate-900">
                        {formatRupiah(item.totalAmount)}
                      </span>
                    </div>

                    {item.remainingAmount > 0 && item.paymentStatus !== "void" && (
                      <p className="erp-num text-[11px] font-semibold text-rose-600">
                        Sisa piutang: {formatRupiah(item.remainingAmount)}
                      </p>
                    )}

                    <div className="flex flex-wrap items-center justify-end gap-1.5 border-t border-slate-100 pt-2.5">
                      <Link
                        href={`/invoices/${item.id}/print`}
                        target="_blank"
                        className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-700"
                      >
                        <Printer className="h-3.5 w-3.5 text-blue-600" />
                        Faktur A4
                      </Link>
                      {canOpenPaymentModal && (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => setPaymentInvoiceId(item.id)}
                          className="h-8 gap-1 rounded-lg border-emerald-200 bg-emerald-50/70 text-xs text-emerald-700"
                        >
                          <CreditCard className="h-3.5 w-3.5" />
                          {canManagePayments && item.paymentStatus !== "paid"
                            ? "Bayar"
                            : "Riwayat"}
                        </Button>
                      )}
                      {canManage && editable && (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            setEditingId(item.id);
                            setFormOpen(true);
                          }}
                          className="h-8 rounded-lg px-2 text-slate-700"
                          aria-label="Edit invoice"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </Button>
                      )}
                      {canVoid && editable && (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            setVoidReason("");
                            setVoidingInvoice(item);
                          }}
                          className="h-8 rounded-lg border-rose-200 px-2 text-rose-600"
                          aria-label="Void invoice"
                        >
                          <Ban className="h-3.5 w-3.5" />
                        </Button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Tablet, Desktop & TV Table */}
            <div className="erp-scroll hidden overflow-x-auto md:block">
              <table className="min-w-full divide-y divide-slate-200/80 text-left text-xs 3xl:text-sm">
                <thead className="bg-slate-50/90 text-[10px] font-semibold uppercase tracking-wider text-slate-500 3xl:text-xs">
                  <tr>
                    <th className="px-5 py-3">No. Invoice &amp; Tanggal</th>
                    <th className="px-4 py-3">Customer &amp; Volume</th>
                    <th className="px-4 py-3 text-right">Total Tagihan (Incl. PPN)</th>
                    <th className="px-4 py-3 text-right">Terbayar / Sisa</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-5 py-3 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 bg-white">
                  {items.map((item) => {
                    const editable =
                      item.paymentStatus === "unpaid" && item.paidAmount === 0;
                    const canOpenPaymentModal =
                      item.paymentStatus !== "void" &&
                      (canManagePayments || canDeletePayments || item.paidAmount > 0);

                    return (
                      <tr
                        key={item.id}
                        className="align-middle transition hover:bg-slate-50/80"
                      >
                        <td className="px-5 py-3.5 whitespace-nowrap">
                          <p className="erp-num font-bold text-slate-900">
                            {item.invoiceNo}
                          </p>
                          <p className="mt-0.5 text-[11px] text-slate-500">
                            {formatDateId(item.invoiceDate)} &middot; Tempo{" "}
                            <span
                              className={
                                item.isOverdue
                                  ? "font-bold text-rose-600"
                                  : "text-slate-600"
                              }
                            >
                              {formatDateId(item.dueDate)}
                            </span>
                          </p>
                        </td>

                        <td className="px-4 py-3.5">
                          <p className="max-w-xs truncate font-semibold text-slate-900">
                            {item.customerNameSnapshot}
                          </p>
                          <p className="erp-num mt-0.5 text-[11px] text-slate-500">
                            {formatLiter(item.totalLiters)} ({item.itemCount} item)
                            {item.poNo ? ` · PO: ${item.poNo}` : ""}
                          </p>
                        </td>

                        <td className="px-4 py-3.5 text-right whitespace-nowrap">
                          <p className="erp-num font-bold text-slate-900">
                            {formatRupiah(item.totalAmount)}
                          </p>
                          <p className="erp-num mt-0.5 text-[10px] text-slate-400">
                            DPP {formatRupiah(item.dppAmount)} + PPN{" "}
                            {formatRupiah(item.ppnAmount)}
                          </p>
                        </td>

                        <td className="px-4 py-3.5 text-right whitespace-nowrap">
                          <p className="erp-num font-semibold text-emerald-700">
                            {formatRupiah(item.paidAmount)}
                          </p>
                          <p
                            className={`erp-num mt-0.5 text-[10px] font-semibold ${
                              item.remainingAmount > 0 && item.paymentStatus !== "void"
                                ? "text-rose-600"
                                : "text-slate-400"
                            }`}
                          >
                            Sisa:{" "}
                            {formatRupiah(
                              item.paymentStatus === "void" ? 0 : item.remainingAmount
                            )}
                          </p>
                        </td>

                        <td className="px-4 py-3.5 whitespace-nowrap">
                          <div className="flex flex-col items-start gap-1">
                            <span
                              className={`rounded-md px-2 py-0.5 text-[10px] font-bold ${STATUS_META[item.paymentStatus].badge}`}
                            >
                              {STATUS_META[item.paymentStatus].label}
                            </span>
                            {item.isOverdue && (
                              <span className="erp-num rounded-md bg-rose-50 px-1.5 py-0.5 text-[9.5px] font-bold text-rose-700">
                                Lewat {item.daysOverdue} hari
                              </span>
                            )}
                          </div>
                        </td>

                        <td className="px-5 py-3.5 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1">
                            <Link
                              href={`/invoices/${item.id}/print`}
                              target="_blank"
                              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-700 transition hover:border-slate-300 hover:bg-slate-50"
                            >
                              <Printer className="h-3.5 w-3.5 text-blue-600" />
                              A4
                            </Link>

                            {canOpenPaymentModal && (
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => setPaymentInvoiceId(item.id)}
                                className="h-8 gap-1 rounded-lg px-2 text-xs font-semibold text-emerald-700 hover:bg-emerald-50"
                              >
                                <CreditCard className="h-3.5 w-3.5" />
                                {canManagePayments && item.paymentStatus !== "paid"
                                  ? "Bayar"
                                  : "Riwayat"}
                              </Button>
                            )}

                            {canManage && editable && (
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => {
                                  setEditingId(item.id);
                                  setFormOpen(true);
                                }}
                                className="h-8 rounded-lg px-2 text-slate-700 hover:bg-slate-100"
                                aria-label="Edit invoice"
                              >
                                <Pencil className="h-3.5 w-3.5" />
                              </Button>
                            )}

                            {canVoid && editable && (
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => {
                                  setVoidReason("");
                                  setVoidingInvoice(item);
                                }}
                                className="h-8 rounded-lg px-2 text-rose-600 hover:bg-rose-50"
                                aria-label="Void invoice"
                              >
                                <Ban className="h-3.5 w-3.5" />
                              </Button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}

        {/* Pagination */}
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

      {/* Modals */}
      {canManage && (
        <InvoiceFormDialog
          open={formOpen}
          onOpenChange={setFormOpen}
          invoiceId={editingId}
          onSaved={refreshAll}
        />
      )}

      <InvoicePaymentDialog
        open={Boolean(paymentInvoiceId)}
        onOpenChange={(open) => !open && setPaymentInvoiceId(null)}
        invoiceId={paymentInvoiceId}
        onUpdated={refreshAll}
      />

      {/* Dialog Konfirmasi Void dengan Alasan Audit */}
      <Dialog
        open={Boolean(voidingInvoice)}
        onOpenChange={(open) => {
          if (!open) {
            setVoidingInvoice(null);
            setVoidReason("");
          }
        }}
      >
        <DialogContent className="rounded-2xl border-slate-200 bg-white sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="text-base font-bold text-slate-900">
              Batalkan (VOID) Invoice Ini?
            </DialogTitle>
            <DialogDescription className="text-xs leading-relaxed text-slate-600">
              Invoice{" "}
              <strong className="erp-num text-slate-900">
                {voidingInvoice?.invoiceNo}
              </strong>{" "}
              akan ditandai <strong>VOID</strong> secara permanen untuk jejak audit, dan
              Surat Jalan (DO) di dalamnya otomatis bisa ditagihkan ulang pada invoice baru.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-1.5 py-1">
            <Label htmlFor="void-reason" className="text-xs font-semibold text-slate-700">
              Alasan Pembatalan / VOID <span className="text-rose-600">*</span>
            </Label>
            <Input
              id="void-reason"
              value={voidReason}
              onChange={(e) => setVoidReason(e.target.value)}
              placeholder="Contoh: Salah nomor PO / revisi harga kontrak"
              className="h-10 rounded-xl border-slate-300 text-xs"
            />
          </div>

          <DialogFooter className="gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setVoidingInvoice(null);
                setVoidReason("");
              }}
              className="rounded-xl border-slate-300"
            >
              Batal
            </Button>
            <Button
              type="button"
              disabled={isMutating || voidReason.trim().length < 5}
              onClick={handleConfirmVoid}
              className="rounded-xl bg-rose-600 text-white hover:bg-rose-700"
            >
              {isMutating ? "Memproses..." : "Ya, Tandai VOID"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

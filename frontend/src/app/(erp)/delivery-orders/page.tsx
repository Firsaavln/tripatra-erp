"use client";
import { EnterpriseDialogBody, EnterpriseDialogFooter, EnterpriseDialogHeader, FieldGroup, enterpriseInputClass } from "@/components/layout/FormPrimitives";
import { ConfirmDialog } from "@/components/layout/ConfirmDialog";
import { Archive as ConfirmArchiveIcon, PackageCheck as DoDeliverIcon } from "lucide-react";

import { useState } from "react";
import Link from "next/link";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  Archive,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Droplets,
  Navigation,
  Pencil,
  Plus,
  Printer,
  Search,
  ShieldAlert,
  Truck,
  X,
} from "lucide-react";
import { apiFetch, ApiError } from "@/lib/api";
import { formatDateId, formatLiter, formatNumber } from "@/lib/format";
import { hasPermission } from "@/lib/permissions";
import type { AuthUser } from "@/types/api";
import type {
  DeliveryOrderItem,
  DeliveryOrderListResponse,
  DeliveryOrderStatus,
} from "@/types/delivery-orders";
import { PageHeader, SectionCard } from "@/components/layout/PagePrimitives";
import { StatCard } from "@/components/dashboard/StatCard";
import { DeliveryOrderFormDialog } from "@/components/delivery-orders/DeliveryOrderFormDialog";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
} from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";

const STATUS_META: Record<DeliveryOrderStatus, { label: string; badge: string }> = {
  draft: { label: "DRAFT", badge: "bg-slate-100 text-slate-700" },
  dispatched: { label: "DIKIRIM", badge: "bg-sky-50 text-sky-700" },
  delivered: { label: "DITERIMA", badge: "bg-emerald-50 text-emerald-700" },
  cancelled: { label: "DIBATALKAN", badge: "bg-slate-100 text-slate-500" },
};

function todayIso(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
}

export default function DeliveryOrdersPage() {
  const queryClient = useQueryClient();

  const [searchInput, setSearchInput] = useState("");
  const [appliedSearch, setAppliedSearch] = useState("");
  const [paymentTypeFilter, setPaymentTypeFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [monthFilter, setMonthFilter] = useState("");
  const [page, setPage] = useState(1);

  const [formOpen, setFormOpen] = useState(false);
  const [editingDo, setEditingDo] = useState<DeliveryOrderItem | null>(null);
  const [archivingDo, setArchivingDo] = useState<DeliveryOrderItem | null>(null);

  // Modal Konfirmasi Serah Terima (saat menandai DO sebagai DITERIMA)
  const [deliveringDo, setDeliveringDo] = useState<DeliveryOrderItem | null>(null);
  const [receivedDateInput, setReceivedDateInput] = useState(todayIso);
  const [receiverNameInput, setReceiverNameInput] = useState("");
  const [isMutating, setIsMutating] = useState(false);

  const { data: currentUser, isLoading: isAuthLoading } = useQuery({
    queryKey: ["auth-me"],
    queryFn: () => apiFetch<AuthUser>("/auth/me"),
  });

  const canView = hasPermission(currentUser, "delivery_orders.view");
  const canManage = hasPermission(currentUser, "delivery_orders.manage");
  const canCancel = hasPermission(currentUser, "delivery_orders.cancel");

  const { data: res, isLoading } = useQuery({
    queryKey: [
      "delivery-orders",
      appliedSearch,
      paymentTypeFilter,
      statusFilter,
      monthFilter,
      page,
    ],
    queryFn: () => {
      const params = new URLSearchParams({ page: String(page), pageSize: "10" });
      if (appliedSearch) params.set("q", appliedSearch);
      if (paymentTypeFilter) params.set("paymentType", paymentTypeFilter);
      if (statusFilter) params.set("status", statusFilter);
      if (monthFilter) params.set("month", monthFilter);
      return apiFetch<DeliveryOrderListResponse>(`/delivery-orders?${params.toString()}`);
    },
    enabled: canView,
  });

  const refreshAll = () => {
    queryClient.invalidateQueries({ queryKey: ["delivery-orders"] });
    queryClient.invalidateQueries({ queryKey: ["delivery-order-form-options"] });
    queryClient.invalidateQueries({ queryKey: ["invoice-form-options"] });
    queryClient.invalidateQueries({ queryKey: ["dashboard"] });
    queryClient.invalidateQueries({ queryKey: ["fleet"] });
    queryClient.invalidateQueries({ queryKey: ["customers"] });
  };

  const openDeliveredModal = (item: DeliveryOrderItem) => {
    const today = todayIso();
    const defaultDate =
      item.receivedDate ?? (today < item.sentDate ? item.sentDate : today);
    setDeliveringDo(item);
    setReceivedDateInput(defaultDate);
    setReceiverNameInput(item.receiverName ?? "");
  };

  const handleStatusSelect = async (
    item: DeliveryOrderItem,
    nextStatus: DeliveryOrderStatus
  ) => {
    if (nextStatus === "cancelled" && !canCancel) {
      toast.error("Anda tidak memiliki izin untuk membatalkan Delivery Order.");
      return;
    }

    if (nextStatus === "delivered") {
      openDeliveredModal(item);
      return;
    }

    try {
      await apiFetch(`/delivery-orders/${item.id}/status`, {
        method: "PATCH",
        body: JSON.stringify({ status: nextStatus }),
      });
      toast.success(`Status ${item.doNo} diubah ke ${STATUS_META[nextStatus].label}.`);
      refreshAll();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Gagal mengubah status DO.");
    }
  };

  const handleConfirmDelivered = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!deliveringDo) return;

    if (receivedDateInput && receivedDateInput < deliveringDo.sentDate) {
      toast.error("Tanggal terima tidak boleh lebih awal dari tanggal kirim DO.");
      return;
    }

    setIsMutating(true);
    try {
      await apiFetch(`/delivery-orders/${deliveringDo.id}/status`, {
        method: "PATCH",
        body: JSON.stringify({
          status: "delivered",
          receivedDate: receivedDateInput || null,
          receiverName: receiverNameInput.trim() || null,
        }),
      });
      toast.success(`Pengiriman ${deliveringDo.doNo} dikonfirmasi DITERIMA.`);
      setDeliveringDo(null);
      refreshAll();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Gagal konfirmasi terima DO.");
    } finally {
      setIsMutating(false);
    }
  };

  const handleConfirmArchive = async () => {
    if (!archivingDo) return;
    setIsMutating(true);
    try {
      await apiFetch<void>(`/delivery-orders/${archivingDo.id}`, { method: "DELETE" });
      toast.success(`Delivery Order ${archivingDo.doNo} berhasil diarsipkan.`);
      setArchivingDo(null);
      refreshAll();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Gagal mengarsipkan DO.");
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
            Role akun Anda tidak memiliki izin <strong>Lihat &amp; Cetak DO</strong>.
            Hubungi Superadmin jika Anda memerlukan akses ke modul Delivery Order.
          </p>
        </div>
      </SectionCard>
    );
  }

  const summary = res?.summary ?? {
    total: 0,
    dispatched: 0,
    delivered: 0,
    totalLitersActive: 0,
    tunaiLiters: 0,
    tempoLiters: 0,
  };
  const paged = res?.data;
  const items = paged?.items ?? [];
  const hasFilters = Boolean(
    appliedSearch || paymentTypeFilter || statusFilter || monthFilter
  );

  return (
    <div className="space-y-5 3xl:space-y-6">
      <PageHeader
        title="Delivery Order (Surat Jalan)"
        subtitle="Kendali pengiriman armada tangki BBM, pencatatan tera & segel atas/bawah, serta cetakan Lembar Putih (Tunai) & Lembar Merah (Tempo)"
        actions={
          canManage && (
            <Button
              onClick={() => {
                setEditingDo(null);
                setFormOpen(true);
              }}
              className="h-9 gap-1.5 rounded-xl bg-slate-900 px-4 text-xs font-semibold text-white hover:bg-slate-800 3xl:h-10 3xl:text-sm"
            >
              <Plus className="h-4 w-4" />
              Terbitkan DO Baru
            </Button>
          )
        }
      />

      {/* 4 KPI Cards Simetris */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4 3xl:gap-6">
        <StatCard
          label="Total Volume Aktif"
          value={formatNumber(summary.totalLitersActive)}
          unit="L"
          tone="sky"
          icon={Droplets}
          hint={`${summary.total} surat jalan aktif`}
        />
        <StatCard
          label="Dalam Pengiriman"
          value={formatNumber(summary.dispatched)}
          unit="DO"
          tone="amber"
          icon={Navigation}
          hint="Armada sedang menuju lokasi bongkar"
        />
        <StatCard
          label="Sudah Diterima"
          value={formatNumber(summary.delivered)}
          unit="DO"
          tone="emerald"
          icon={CheckCircle2}
          hint="Siap ditagihkan ke modul Invoice"
        />
        <StatCard
          label="Proporsi Lembar DO"
          value={formatNumber(summary.tempoLiters)}
          unit="L Tempo"
          tone="rose"
          icon={Truck}
          hint={`Putih Tunai: ${formatLiter(summary.tunaiLiters)}`}
        />
      </div>

      {/* Unified Filter & Table Surface */}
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
                placeholder="Cari no. DO, PO, customer, plat, supir, segel..."
                className="h-9 w-full rounded-xl border border-slate-200 bg-slate-50/70 pr-3 pl-9 text-xs text-slate-900 placeholder:text-slate-400 focus:border-slate-400 focus:bg-white focus:outline-none 3xl:h-10 3xl:text-sm"
              />
            </div>

            <select
              value={paymentTypeFilter}
              onChange={(e) => {
                setPaymentTypeFilter(e.target.value);
                setPage(1);
              }}
              aria-label="Filter Lembar DO"
              className="h-9 rounded-xl border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 focus:border-slate-400 focus:outline-none 3xl:h-10 3xl:text-sm"
            >
              <option value="">Semua Lembar</option>
              <option value="TUNAI">Putih — Tunai</option>
              <option value="TEMPO">Merah — Tempo</option>
            </select>

            <select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
              aria-label="Filter Status DO"
              className="h-9 rounded-xl border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 focus:border-slate-400 focus:outline-none 3xl:h-10 3xl:text-sm"
            >
              <option value="">Semua Status</option>
              <option value="draft">Draft</option>
              <option value="dispatched">Dikirim</option>
              <option value="delivered">Diterima</option>
              <option value="cancelled">Dibatalkan</option>
            </select>

            <input
              type="month"
              value={monthFilter}
              onChange={(e) => {
                setMonthFilter(e.target.value);
                setPage(1);
              }}
              aria-label="Filter Bulan Kirim"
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
                  setPaymentTypeFilter("");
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
            <strong className="text-slate-800">{paged?.totalCount ?? 0}</strong> DO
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
              Belum ada Surat Jalan (Delivery Order)
            </p>
            <p className="mt-1 text-xs text-slate-500">
              {hasFilters
                ? "Ubah filter pencarian untuk melihat pengiriman lainnya."
                : "Klik tombol Terbitkan DO Baru untuk mencatat pengiriman armada pertama."}
            </p>
          </div>
        ) : (
          <>
            {/* Mobile Card-List */}
            <div className="divide-y divide-slate-100 md:hidden">
              {items.map((item) => {
                const isTempo = item.paymentType === "TEMPO";
                const editable = item.status === "draft" || item.status === "dispatched";
                const archivable = item.status !== "delivered";
                return (
                  <div key={item.id} className="space-y-2.5 p-4">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="erp-num text-xs font-bold text-slate-900">
                          {item.doNo}
                        </p>
                        <p className="truncate text-sm font-semibold text-slate-800">
                          {item.customerNameSnapshot}
                        </p>
                      </div>
                      <span
                        className={`shrink-0 rounded-md px-2 py-0.5 text-[10px] font-bold ${
                          isTempo
                            ? "bg-rose-50 text-rose-700 ring-1 ring-rose-200"
                            : "bg-sky-50 text-sky-700 ring-1 ring-sky-200"
                        }`}
                      >
                        {isTempo ? "MERAH · TEMPO" : "PUTIH · TUNAI"}
                      </span>
                    </div>

                    <div className="flex items-center justify-between text-xs text-slate-600">
                      <span>
                        <strong className="erp-num text-slate-800">
                          {item.plateNumberSnapshot}
                        </strong>{" "}
                        &middot; {item.driverNameSnapshot}
                      </span>
                      <span className="erp-num font-bold text-slate-900">
                        {formatLiter(item.qtyLiter)}
                      </span>
                    </div>

                    <div className="flex items-center justify-between text-[11px] text-slate-500">
                      <span>
                        {formatDateId(item.sentDate)}
                        {item.topSeal ? ` · Segel ${item.topSeal}` : ""}
                      </span>
                      <span
                        className={`rounded-md px-2 py-0.5 text-[10px] font-bold ${STATUS_META[item.status].badge}`}
                      >
                        {STATUS_META[item.status].label}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center justify-end gap-1.5 border-t border-slate-100 pt-2.5">
                      <Link
                        href={`/delivery-orders/${item.id}/print`}
                        target="_blank"
                        className={`inline-flex h-8 items-center gap-1 rounded-lg border px-2.5 text-xs font-semibold ${
                          isTempo
                            ? "border-rose-200 bg-rose-50/70 text-rose-700"
                            : "border-slate-200 bg-white text-slate-700"
                        }`}
                      >
                        <Printer className="h-3.5 w-3.5" />
                        Cetak A4
                      </Link>
                      {canManage && item.status === "dispatched" && (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => openDeliveredModal(item)}
                          className="h-8 gap-1 rounded-lg border-emerald-200 bg-emerald-50/70 text-xs text-emerald-700"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Diterima
                        </Button>
                      )}
                      {canManage && editable && (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            setEditingDo(item);
                            setFormOpen(true);
                          }}
                          className="h-8 gap-1 rounded-lg text-xs"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                          Edit
                        </Button>
                      )}
                      {canCancel && archivable && (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => setArchivingDo(item)}
                          className="h-8 rounded-lg border-rose-200 px-2 text-rose-600"
                          aria-label="Arsipkan DO"
                        >
                          <Archive className="h-3.5 w-3.5" />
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
                    <th className="px-5 py-3">No. DO &amp; Tanggal</th>
                    <th className="px-4 py-3">Customer &amp; Muatan</th>
                    <th className="px-4 py-3">Armada, Supir &amp; Segel</th>
                    <th className="px-4 py-3 text-right">Volume</th>
                    <th className="px-4 py-3">Lembar &amp; Status</th>
                    <th className="px-5 py-3 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 bg-white">
                  {items.map((item) => {
                    const isTempo = item.paymentType === "TEMPO";
                    const editable =
                      item.status === "draft" || item.status === "dispatched";
                    const archivable = item.status !== "delivered";
                    const canEditStatusSelect =
                      canManage && (item.status !== "cancelled" || canCancel);
                    const sealsText = [item.topSeal, item.bottomSeal]
                      .filter(Boolean)
                      .join(" / ");

                    return (
                      <tr
                        key={item.id}
                        className="align-middle transition hover:bg-slate-50/80"
                      >
                        <td className="px-5 py-3.5 whitespace-nowrap">
                          <p className="erp-num font-bold text-slate-900">{item.doNo}</p>
                          <p className="mt-0.5 text-[11px] text-slate-500">
                            {formatDateId(item.sentDate)}
                            {item.quotationNo
                              ? ` · SPH ${item.quotationNo.split("/")[0]}`
                              : ""}
                          </p>
                        </td>

                        <td className="px-4 py-3.5">
                          <p className="max-w-xs truncate font-semibold text-slate-900">
                            {item.customerNameSnapshot}
                          </p>
                          <p className="mt-0.5 max-w-xs truncate text-[11px] text-slate-500">
                            {item.fuelTypeSnapshot}
                            {item.poNo ? ` · PO: ${item.poNo}` : ""}
                          </p>
                        </td>

                        <td className="px-4 py-3.5 whitespace-nowrap">
                          <p className="erp-num font-semibold text-slate-800">
                            {item.plateNumberSnapshot}
                          </p>
                          <p className="mt-0.5 text-[11px] text-slate-500">
                            {item.driverNameSnapshot}
                            {sealsText ? ` · Segel ${sealsText}` : ""}
                          </p>
                        </td>

                        <td className="px-4 py-3.5 text-right whitespace-nowrap">
                          <p className="erp-num font-bold text-slate-900">
                            {formatLiter(item.qtyLiter)}
                          </p>
                          {item.tankHeight && (
                            <p className="erp-num mt-0.5 text-[10px] text-slate-400">
                              Tera {item.tankHeight}
                            </p>
                          )}
                        </td>

                        <td className="px-4 py-3.5 whitespace-nowrap">
                          <div className="flex items-center gap-2">
                            <span
                              className={`rounded-md px-2 py-0.5 text-[10px] font-bold ${
                                isTempo
                                  ? "bg-rose-50 text-rose-700 ring-1 ring-inset ring-rose-200"
                                  : "bg-sky-50 text-sky-700 ring-1 ring-inset ring-sky-200"
                              }`}
                            >
                              {isTempo ? "TEMPO" : "TUNAI"}
                            </span>

                            {canEditStatusSelect ? (
                              <select
                                value={item.status}
                                onChange={(e) =>
                                  handleStatusSelect(
                                    item,
                                    e.target.value as DeliveryOrderStatus
                                  )
                                }
                                aria-label={`Status ${item.doNo}`}
                                className={`cursor-pointer rounded-lg border-0 px-2 py-1 text-[10px] font-bold focus:outline-none focus:ring-2 focus:ring-slate-300 ${STATUS_META[item.status].badge}`}
                              >
                                <option value="draft">DRAFT</option>
                                <option value="dispatched">DIKIRIM</option>
                                <option value="delivered">DITERIMA</option>
                                {(canCancel || item.status === "cancelled") && (
                                  <option value="cancelled">DIBATALKAN</option>
                                )}
                              </select>
                            ) : (
                              <span
                                className={`rounded-md px-2 py-0.5 text-[10px] font-bold ${STATUS_META[item.status].badge}`}
                              >
                                {STATUS_META[item.status].label}
                              </span>
                            )}
                          </div>
                          {item.status === "delivered" && item.receiverName && (
                            <p className="mt-1 text-[10px] text-emerald-700">
                              Penerima: {item.receiverName}
                            </p>
                          )}
                        </td>

                        <td className="px-5 py-3.5 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1">
                            <Link
                              href={`/delivery-orders/${item.id}/print`}
                              target="_blank"
                              className={`inline-flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-semibold transition ${
                                isTempo
                                  ? "border-rose-200 bg-rose-50/60 text-rose-700 hover:bg-rose-100/70"
                                  : "border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50"
                              }`}
                            >
                              <Printer className="h-3.5 w-3.5" />
                              A4
                            </Link>

                            {canManage && editable && (
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => {
                                  setEditingDo(item);
                                  setFormOpen(true);
                                }}
                                className="h-8 gap-1 rounded-lg px-2 text-xs text-slate-700 hover:bg-slate-100"
                              >
                                <Pencil className="h-3.5 w-3.5" />
                                Edit
                              </Button>
                            )}

                            {canCancel && archivable && (
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => setArchivingDo(item)}
                                className="h-8 rounded-lg px-2 text-rose-600 hover:bg-rose-50"
                                aria-label="Arsipkan DO"
                              >
                                <Archive className="h-3.5 w-3.5" />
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

      {/* Modal Tambah / Edit DO */}
      {canManage && (
        <DeliveryOrderFormDialog
          open={formOpen}
          onOpenChange={setFormOpen}
          deliveryOrder={editingDo}
          onSaved={refreshAll}
        />
      )}

      {/* Modal Konfirmasi Penerimaan (Serah Terima Bongkar) */}
      <Dialog
        open={Boolean(deliveringDo)}
        onOpenChange={(open) => !open && setDeliveringDo(null)}
      >
        <DialogContent
          showCloseButton={false}
          className="flex max-h-[92dvh] flex-col gap-0 overflow-hidden p-0 sm:max-w-md"
        >
          <form onSubmit={handleConfirmDelivered} className="flex min-h-0 flex-1 flex-col">
            <EnterpriseDialogHeader
              icon={DoDeliverIcon}
              tone="emerald"
              title="Konfirmasi Serah Terima BBM"
              subtitle={deliveringDo?.customerNameSnapshot}
              badge={deliveringDo?.doNo}
              badgeTone="emerald"
            />

            <EnterpriseDialogBody>
              <div className="space-y-4 rounded-2xl border border-slate-200/90 bg-white p-4 sm:p-5">
                <div className="rounded-xl border border-emerald-200/90 bg-emerald-50/65 px-3.5 py-3 text-xs leading-relaxed text-emerald-950">
                  Catat tanggal dan nama penerima lapangan untuk{" "}
                  <strong className="erp-num">{deliveringDo?.doNo}</strong>. Setelah
                  berstatus <strong>DITERIMA</strong>, dokumen terkunci sebagai dasar
                  penagihan Invoice.
                </div>

                <FieldGroup htmlFor="rec-date" label="Tanggal Diterima" required>
                  <input
                    id="rec-date"
                    type="date"
                    min={deliveringDo?.sentDate}
                    value={receivedDateInput}
                    onChange={(e) => setReceivedDateInput(e.target.value)}
                    required
                    className={`${enterpriseInputClass} erp-num`}
                  />
                </FieldGroup>

                <FieldGroup
                  htmlFor="rec-name"
                  label="Nama Penerima / Kepala Gudang"
                  hint="Opsional — tercetak pada kolom tanda tangan Penerima di Surat Jalan A4"
                >
                  <input
                    id="rec-name"
                    value={receiverNameInput}
                    onChange={(e) => setReceiverNameInput(e.target.value)}
                    placeholder="Misal: HENDRA / SITE MANAGER"
                    className={`${enterpriseInputClass} uppercase`}
                  />
                </FieldGroup>
              </div>
            </EnterpriseDialogBody>

            <EnterpriseDialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setDeliveringDo(null)}
                className="h-10 w-full rounded-xl border-slate-300 px-4 text-xs font-semibold sm:h-9 sm:w-auto"
              >
                Batal
              </Button>
              <Button
                type="submit"
                disabled={isMutating}
                className="h-10 w-full rounded-xl bg-emerald-600 px-5 text-xs font-semibold text-white hover:bg-emerald-700 sm:h-9 sm:w-auto"
              >
                {isMutating ? "Menyimpan..." : "Konfirmasi Diterima"}
              </Button>
            </EnterpriseDialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Dialog Konfirmasi Arsip */}
      <ConfirmDialog
        open={Boolean(archivingDo)}
        onOpenChange={(open) => !open && setArchivingDo(null)}
        icon={ConfirmArchiveIcon}
        tone="rose"
        title="Arsipkan Delivery Order?"
        subtitle="Surat jalan disembunyikan dari daftar aktif"
        badge={archivingDo?.doNo}
        description={
          <>
            Surat Jalan <strong className="erp-num text-slate-900">{archivingDo?.doNo}</strong>{" "}
            akan disembunyikan dari daftar operasional aktif.
          </>
        }
        confirmLabel="Ya, Arsipkan"
        confirmLoadingLabel="Mengarsipkan..."
        isLoading={isMutating}
        onConfirm={handleConfirmArchive}
      />
    </div>
  );
}

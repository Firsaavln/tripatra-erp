"use client";

import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  Archive,
  CalendarClock,
  CheckCircle2,
  Flame,
  History,
  Pencil,
  Plus,
  ShieldAlert,
  Trash2,
  TrendingUp,
} from "lucide-react";
import { apiFetch, ApiError } from "@/lib/api";
import { formatDateId, formatNumber, formatRupiah } from "@/lib/format";
import { hasPermission } from "@/lib/permissions";
import type { AuthUser } from "@/types/api";
import type {
  FuelPriceHistoryItem,
  ProductItem,
  ProductOverviewResponse,
} from "@/types/master";
import { PageHeader, SectionCard } from "@/components/layout/PagePrimitives";
import { StatCard } from "@/components/dashboard/StatCard";
import { ProductFormDialog } from "@/components/master/ProductFormDialog";
import { FuelPriceFormDialog } from "@/components/master/FuelPriceFormDialog";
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

export default function ProductsPage() {
  const queryClient = useQueryClient();

  const [selectedProductId, setSelectedProductId] = useState<number | null>(null);
  const [productDialogOpen, setProductDialogOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<ProductItem | null>(null);
  const [priceDialogOpen, setPriceDialogOpen] = useState(false);

  const [archivingProduct, setArchivingProduct] = useState<ProductItem | null>(null);
  const [deletingHistory, setDeletingHistory] = useState<FuelPriceHistoryItem | null>(null);
  const [isMutating, setIsMutating] = useState(false);

  const { data: currentUser, isLoading: isAuthLoading } = useQuery({
    queryKey: ["auth-me"],
    queryFn: () => apiFetch<AuthUser>("/auth/me"),
  });

  const canView = hasPermission(currentUser, "master.products.view");
  const canManage = hasPermission(currentUser, "master.products.manage");

  const { data, isLoading } = useQuery({
    queryKey: ["products", selectedProductId],
    queryFn: () => {
      const qs = selectedProductId ? `?productId=${selectedProductId}` : "";
      return apiFetch<ProductOverviewResponse>(`/master/products${qs}`);
    },
    enabled: canView,
  });

  const refreshAll = () => {
    queryClient.invalidateQueries({ queryKey: ["products"] });
    queryClient.invalidateQueries({ queryKey: ["quotation-form-options"] });
    queryClient.invalidateQueries({ queryKey: ["delivery-order-form-options"] });
    queryClient.invalidateQueries({ queryKey: ["invoice-form-options"] });
    queryClient.invalidateQueries({ queryKey: ["dashboard"] });
  };

  const handleArchiveProduct = async () => {
    if (!archivingProduct) return;
    setIsMutating(true);
    try {
      await apiFetch<void>(`/master/products/${archivingProduct.id}`, {
        method: "DELETE",
      });
      toast.success(`Produk ${archivingProduct.name} berhasil diarsipkan.`);
      if (selectedProductId === archivingProduct.id) {
        setSelectedProductId(null);
      }
      setArchivingProduct(null);
      refreshAll();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Gagal mengarsipkan produk.");
    } finally {
      setIsMutating(false);
    }
  };

  const handleDeleteHistory = async () => {
    if (!deletingHistory) return;
    setIsMutating(true);
    try {
      await apiFetch<void>(`/master/products/price-histories/${deletingHistory.id}`, {
        method: "DELETE",
      });
      toast.success("Entri riwayat harga berhasil dihapus.");
      setDeletingHistory(null);
      refreshAll();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Gagal menghapus riwayat harga.");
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
            Role akun Anda tidak memiliki izin <strong>Lihat Produk &amp; Harga BBM</strong>.
            Hubungi Superadmin jika Anda memerlukan akses ke katalog produk dan harga.
          </p>
        </div>
      </SectionCard>
    );
  }

  const summary = data?.summary ?? {
    totalProducts: 0,
    activeProducts: 0,
    latestSolarPrice: 0,
    latestEffectiveDate: null,
    totalPriceRevisions: 0,
  };
  const products = data?.products ?? [];
  const histories = data?.priceHistories ?? [];

  return (
    <div className="space-y-5 3xl:space-y-6">
      {/* Zona 1: Header */}
      <PageHeader
        title="Produk & Riwayat Harga BBM"
        subtitle="Kelola katalog produk bahan bakar dan pembaruan harga berkala setiap tanggal 1 & 15"
        actions={
          canManage && (
            <>
              <Button
                variant="outline"
                onClick={() => {
                  setEditingProduct(null);
                  setProductDialogOpen(true);
                }}
                className="h-9 gap-1.5 rounded-xl border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-700 3xl:h-10 3xl:text-sm"
              >
                <Plus className="h-4 w-4" />
                Tambah Produk
              </Button>
              <Button
                onClick={() => setPriceDialogOpen(true)}
                className="h-9 gap-1.5 rounded-xl bg-slate-900 px-4 text-xs font-semibold text-white hover:bg-slate-800 3xl:h-10 3xl:text-sm"
              >
                <TrendingUp className="h-4 w-4" />
                Update Harga BBM
              </Button>
            </>
          )
        }
      />

      {/* Zona 2: 4 KPI Cards Simetris */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4 3xl:gap-6">
        <StatCard
          label="Total Produk"
          value={formatNumber(summary.totalProducts)}
          unit="item"
          tone="slate"
          icon={Flame}
          hint="Katalog BBM terdaftar"
        />
        <StatCard
          label="Produk Aktif"
          value={formatNumber(summary.activeProducts)}
          unit="aktif"
          tone="emerald"
          icon={CheckCircle2}
          hint="Tersedia pada SPH, DO & Invoice"
        />
        <StatCard
          label="Harga Solar Aktif"
          value={formatRupiah(summary.latestSolarPrice)}
          unit="/L"
          tone="amber"
          icon={TrendingUp}
          hint="Termasuk PPN 11% (SOLAR-IND)"
        />
        <StatCard
          label="Periode Berlaku"
          value={formatDateId(summary.latestEffectiveDate)}
          tone="sky"
          icon={CalendarClock}
          hint={`${summary.totalPriceRevisions} catatan revisi harga`}
        />
      </div>

      {/* Zona 3: Split 12-Kolom (Katalog Produk 5 + Riwayat Harga 7) */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 3xl:gap-6">
        {/* Kiri: Daftar Produk BBM */}
        <SectionCard
          className="lg:col-span-5"
          title="Katalog Produk BBM"
          subtitle="Klik produk untuk menyaring riwayat harga di panel kanan"
          actions={
            selectedProductId !== null && (
              <button
                type="button"
                onClick={() => setSelectedProductId(null)}
                className="text-xs font-semibold text-blue-600 hover:text-blue-800"
              >
                Tampilkan Semua
              </button>
            )
          }
          noPadding
        >
          {isLoading ? (
            <div className="space-y-3 p-4">
              {[1, 2].map((i) => (
                <Skeleton key={i} className="h-20 w-full rounded-xl" />
              ))}
            </div>
          ) : products.length === 0 ? (
            <div className="px-5 py-12 text-center text-xs text-slate-400">
              Belum ada produk terdaftar.
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {products.map((prod) => {
                const isSelected = selectedProductId === prod.id;
                return (
                  <div
                    key={prod.id}
                    onClick={() =>
                      setSelectedProductId((prev) => (prev === prod.id ? null : prod.id))
                    }
                    className={`cursor-pointer p-4 transition sm:px-5 ${
                      isSelected ? "bg-blue-50/60" : "hover:bg-slate-50/80"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-semibold text-slate-900">
                            {prod.name}
                          </span>
                          <span className="erp-num rounded-md border border-slate-200 bg-white px-1.5 py-0.5 text-[10px] font-medium text-slate-600">
                            {prod.code}
                          </span>
                          {!prod.isActive && (
                            <span className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-500">
                              Nonaktif
                            </span>
                          )}
                        </div>
                        <p className="mt-1 text-xs text-slate-500">
                          Satuan {prod.unit} &middot;{" "}
                          {prod.isTaxable ? "Kena PPN" : "Non-PPN"} &middot;{" "}
                          <span className="erp-num">{prod.priceHistoryCount}</span> riwayat
                        </p>
                      </div>

                      <div className="text-right">
                        <p className="erp-num text-sm font-bold text-slate-900">
                          {formatRupiah(prod.defaultPrice)}
                        </p>
                        <p className="text-[10px] text-slate-400">per {prod.unit}</p>
                      </div>
                    </div>

                    {canManage && (
                      <div
                        className="mt-3 flex items-center justify-end gap-1.5 border-t border-slate-100/90 pt-2.5"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => {
                            setEditingProduct(prod);
                            setProductDialogOpen(true);
                          }}
                          className="h-7 gap-1 rounded-lg px-2 text-xs text-slate-600 hover:bg-white hover:text-slate-900"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                          Edit
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => setArchivingProduct(prod)}
                          className="h-7 gap-1 rounded-lg px-2 text-xs text-rose-600 hover:bg-rose-50 hover:text-rose-700"
                        >
                          <Archive className="h-3.5 w-3.5" />
                          Arsip
                        </Button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </SectionCard>

        {/* Kanan: Riwayat Harga Berkala (Tgl 1 & 15) */}
        <SectionCard
          className="lg:col-span-7"
          title="Riwayat Perubahan Harga BBM"
          subtitle="Arsip harga resmi untuk referensi Penawaran Harga & tren grafik Dashboard"
          actions={
            <span className="erp-num inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-slate-600">
              <History className="h-3.5 w-3.5 text-slate-400" />
              {histories.length} Entri
            </span>
          }
          noPadding
        >
          {isLoading ? (
            <div className="space-y-3 p-4">
              {[1, 2, 3].map((i) => (
                <Skeleton key={i} className="h-14 w-full rounded-xl" />
              ))}
            </div>
          ) : histories.length === 0 ? (
            <div className="px-5 py-12 text-center text-xs text-slate-400">
              Belum ada riwayat perubahan harga untuk pilihan ini.
            </div>
          ) : (
            <>
              {/* Mobile Card-List */}
              <div className="divide-y divide-slate-100 md:hidden">
                {histories.map((h) => (
                  <div key={h.id} className="space-y-2 p-4">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="erp-num text-xs font-bold text-slate-900">
                          {formatDateId(h.effectiveDate)}
                        </p>
                        <p className="text-xs font-medium text-slate-600">
                          {h.productName}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="erp-num text-sm font-bold text-slate-900">
                          {formatRupiah(h.priceInclTax)}
                        </p>
                        <p className="erp-num text-[11px] text-slate-500">
                          DPP {formatRupiah(h.estimatedDpp)}
                        </p>
                      </div>
                    </div>
                    {h.notes && <p className="text-xs text-slate-500">{h.notes}</p>}
                    {canManage && (
                      <div className="flex justify-end pt-1">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => setDeletingHistory(h)}
                          className="h-7 gap-1 rounded-lg text-xs text-rose-600 hover:bg-rose-50"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          Hapus
                        </Button>
                      </div>
                    )}
                  </div>
                ))}
              </div>

              {/* Tablet, Desktop & TV Table */}
              <div className="erp-scroll hidden overflow-x-auto md:block">
                <table className="min-w-full divide-y divide-slate-200/80 text-left text-xs 3xl:text-sm">
                  <thead className="bg-slate-50/90 text-[10px] font-semibold uppercase tracking-wider text-slate-500 3xl:text-xs">
                    <tr>
                      <th className="px-5 py-3">Tgl Efektif</th>
                      <th className="px-3 py-3">Produk &amp; Catatan</th>
                      <th className="px-3 py-3 text-right">Harga Incl. PPN</th>
                      <th className="px-3 py-3 text-right">Est. DPP</th>
                      {canManage && <th className="px-5 py-3 text-right">Aksi</th>}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 bg-white">
                    {histories.map((h, idx) => (
                      <tr key={h.id} className="transition hover:bg-slate-50/80">
                        <td className="px-5 py-3.5 whitespace-nowrap">
                          <div className="flex items-center gap-2">
                            <span className="erp-num font-semibold text-slate-900">
                              {formatDateId(h.effectiveDate)}
                            </span>
                            {idx === 0 && (
                              <span className="rounded-md bg-amber-50 px-1.5 py-0.5 text-[10px] font-semibold text-amber-700">
                                Terbaru
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="px-3 py-3.5">
                          <p className="font-semibold text-slate-800">{h.productName}</p>
                          <p className="max-w-xs truncate text-[11px] text-slate-500">
                            {h.notes || `Tarif PPN ${h.ppnRate}%`}
                          </p>
                        </td>
                        <td className="erp-num px-3 py-3.5 text-right font-bold text-slate-900">
                          {formatRupiah(h.priceInclTax)}
                        </td>
                        <td className="erp-num px-3 py-3.5 text-right text-slate-600">
                          {formatRupiah(h.estimatedDpp)}
                        </td>
                        {canManage && (
                          <td className="px-5 py-3.5 text-right">
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => setDeletingHistory(h)}
                              className="h-8 rounded-lg px-2 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                              aria-label="Hapus riwayat harga"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                          </td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </SectionCard>
      </div>

      {/* Modal Tambah / Edit Produk & Update Harga */}
      {canManage && (
        <>
          <ProductFormDialog
            open={productDialogOpen}
            onOpenChange={setProductDialogOpen}
            product={editingProduct}
            onSaved={refreshAll}
          />
          <FuelPriceFormDialog
            open={priceDialogOpen}
            onOpenChange={setPriceDialogOpen}
            products={products}
            defaultProductId={selectedProductId ?? undefined}
            onSaved={refreshAll}
          />
        </>
      )}

      {/* Dialog Konfirmasi Arsip Produk */}
      <Dialog
        open={Boolean(archivingProduct)}
        onOpenChange={(open) => !open && setArchivingProduct(null)}
      >
        <DialogContent className="rounded-2xl border-slate-200 bg-white sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="text-base font-bold text-slate-900">
              Arsipkan Produk BBM?
            </DialogTitle>
            <DialogDescription className="text-xs leading-relaxed text-slate-600">
              Produk{" "}
              <strong className="text-slate-900">{archivingProduct?.name}</strong> akan
              dinonaktifkan dari transaksi baru tanpa menghapus riwayat dokumen lama.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setArchivingProduct(null)}
              className="rounded-xl border-slate-300"
            >
              Batal
            </Button>
            <Button
              type="button"
              disabled={isMutating}
              onClick={handleArchiveProduct}
              className="rounded-xl bg-rose-600 text-white hover:bg-rose-700"
            >
              {isMutating ? "Mengarsipkan..." : "Ya, Arsipkan"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialog Konfirmasi Hapus Riwayat Harga */}
      <Dialog
        open={Boolean(deletingHistory)}
        onOpenChange={(open) => !open && setDeletingHistory(null)}
      >
        <DialogContent className="rounded-2xl border-slate-200 bg-white sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="text-base font-bold text-slate-900">
              Hapus Catatan Harga Ini?
            </DialogTitle>
            <DialogDescription className="text-xs leading-relaxed text-slate-600">
              Riwayat harga{" "}
              <strong className="text-slate-900">{deletingHistory?.productName}</strong>{" "}
              per{" "}
              <strong className="text-slate-900">
                {formatDateId(deletingHistory?.effectiveDate)}
              </strong>{" "}
              ({formatRupiah(deletingHistory?.priceInclTax ?? 0)}) akan dihapus permanen.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setDeletingHistory(null)}
              className="rounded-xl border-slate-300"
            >
              Batal
            </Button>
            <Button
              type="button"
              disabled={isMutating}
              onClick={handleDeleteHistory}
              className="rounded-xl bg-rose-600 text-white hover:bg-rose-700"
            >
              {isMutating ? "Menghapus..." : "Ya, Hapus"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

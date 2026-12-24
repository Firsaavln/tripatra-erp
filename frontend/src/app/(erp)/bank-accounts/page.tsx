"use client";

import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  Archive,
  CheckCircle2,
  FileText,
  Landmark,
  Pencil,
  Plus,
  Receipt,
  ShieldAlert,
} from "lucide-react";
import { apiFetch, ApiError } from "@/lib/api";
import { formatNumber } from "@/lib/format";
import { hasPermission } from "@/lib/permissions";
import type { AuthUser } from "@/types/api";
import type { BankAccountItem, BankAccountListResponse } from "@/types/master";
import { PageHeader, SectionCard } from "@/components/layout/PagePrimitives";
import { StatCard } from "@/components/dashboard/StatCard";
import { BankAccountFormDialog } from "@/components/master/BankAccountFormDialog";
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

export default function BankAccountsPage() {
  const queryClient = useQueryClient();

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<BankAccountItem | null>(null);
  const [archiving, setArchiving] = useState<BankAccountItem | null>(null);
  const [isArchiving, setIsArchiving] = useState(false);

  const { data: currentUser, isLoading: isAuthLoading } = useQuery({
    queryKey: ["auth-me"],
    queryFn: () => apiFetch<AuthUser>("/auth/me"),
  });

  const canView = hasPermission(currentUser, "master.banks.view");
  const canManage = hasPermission(currentUser, "master.banks.manage");

  const { data, isLoading } = useQuery({
    queryKey: ["bank-accounts"],
    queryFn: () => apiFetch<BankAccountListResponse>("/master/bank-accounts"),
    enabled: canView,
  });

  const refreshAll = () => {
    queryClient.invalidateQueries({ queryKey: ["bank-accounts"] });
    queryClient.invalidateQueries({ queryKey: ["invoice-form-options"] });
    queryClient.invalidateQueries({ queryKey: ["quotation-form-options"] });
    queryClient.invalidateQueries({ queryKey: ["dashboard"] });
  };

  const handleConfirmArchive = async () => {
    if (!archiving) return;
    setIsArchiving(true);
    try {
      await apiFetch<void>(`/master/bank-accounts/${archiving.id}`, {
        method: "DELETE",
      });
      toast.success(`Rekening ${archiving.bankName} berhasil diarsipkan.`);
      setArchiving(null);
      refreshAll();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Gagal mengarsipkan rekening.");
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
            Role akun Anda tidak memiliki izin <strong>Lihat Rekening Bank</strong>.
            Hubungi Superadmin jika Anda memerlukan akses ke daftar rekening perusahaan.
          </p>
        </div>
      </SectionCard>
    );
  }

  const summary = data?.summary ?? {
    total: 0,
    active: 0,
    shownOnQuotation: 0,
    shownOnInvoice: 0,
  };
  const items = data?.items ?? [];
  const nextSortOrder =
    items.length > 0 ? Math.max(...items.map((x) => x.sortOrder)) + 1 : 1;

  return (
    <div className="space-y-5 3xl:space-y-6">
      <PageHeader
        title="Rekening Bank Perusahaan"
        subtitle="Daftar rekening pembayaran resmi yang tampil pada cetakan Penawaran Harga, Invoice, dan pencatatan pelunasan"
        actions={
          canManage && (
            <Button
              onClick={() => {
                setEditing(null);
                setFormOpen(true);
              }}
              className="h-9 gap-1.5 rounded-xl bg-slate-900 px-4 text-xs font-semibold text-white hover:bg-slate-800 3xl:h-10 3xl:text-sm"
            >
              <Plus className="h-4 w-4" />
              Tambah Rekening
            </Button>
          )
        }
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4 3xl:gap-6">
        <StatCard
          label="Total Rekening"
          value={formatNumber(summary.total)}
          unit="akun"
          tone="slate"
          icon={Landmark}
          hint="Terdaftar pada sistem finance"
        />
        <StatCard
          label="Rekening Aktif"
          value={formatNumber(summary.active)}
          unit="aktif"
          tone="emerald"
          icon={CheckCircle2}
          hint="Tersedia untuk terima pelunasan"
        />
        <StatCard
          label="Tampil di Penawaran"
          value={formatNumber(summary.shownOnQuotation)}
          unit="akun"
          tone="amber"
          icon={FileText}
          hint="Dicetak di footer SPH A4"
        />
        <StatCard
          label="Tampil di Invoice"
          value={formatNumber(summary.shownOnInvoice)}
          unit="akun"
          tone="sky"
          icon={Receipt}
          hint="Dicetak di footer Faktur PPN"
        />
      </div>

      <SectionCard
        title="Daftar Rekening Pembayaran"
        subtitle="Diurutkan berdasarkan kolom Urutan Cetak (kecil ke besar)"
        noPadding
      >
        {isLoading ? (
          <div className="space-y-3 p-5">
            {[1, 2, 3, 4].map((i) => (
              <Skeleton key={i} className="h-14 w-full rounded-xl" />
            ))}
          </div>
        ) : items.length === 0 ? (
          <div className="px-5 py-12 text-center text-xs text-slate-400">
            Belum ada rekening bank terdaftar.
          </div>
        ) : (
          <>
            {/* Mobile Card-List */}
            <div className="divide-y divide-slate-100 md:hidden">
              {items.map((b) => (
                <div key={b.id} className="space-y-2.5 p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-sm font-bold text-slate-900">
                        {b.bankName}{" "}
                        <span className="erp-num text-xs font-normal text-slate-400">
                          #{b.sortOrder}
                        </span>
                      </p>
                      <p className="erp-num mt-0.5 text-sm font-semibold text-blue-700">
                        {b.accountNumber}
                      </p>
                      <p className="text-xs text-slate-600">a.n. {b.accountHolder}</p>
                    </div>
                    <span
                      className={`rounded-md px-2 py-0.5 text-[10px] font-semibold ${
                        b.isActive
                          ? "bg-emerald-50 text-emerald-700"
                          : "bg-slate-100 text-slate-500"
                      }`}
                    >
                      {b.isActive ? "Aktif" : "Nonaktif"}
                    </span>
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    {b.showOnQuotation && (
                      <span className="rounded-md bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-700">
                        Penawaran (SPH)
                      </span>
                    )}
                    {b.showOnInvoice && (
                      <span className="rounded-md bg-sky-50 px-2 py-0.5 text-[10px] font-semibold text-sky-700">
                        Invoice
                      </span>
                    )}
                  </div>

                  {canManage && (
                    <div className="flex justify-end gap-1.5 border-t border-slate-100 pt-2">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          setEditing(b);
                          setFormOpen(true);
                        }}
                        className="h-8 gap-1 rounded-lg text-xs"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                        Edit
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setArchiving(b)}
                        className="h-8 gap-1 rounded-lg text-xs text-rose-600 hover:bg-rose-50"
                      >
                        <Archive className="h-3.5 w-3.5" />
                        Arsip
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
                    <th className="px-5 py-3">Urut</th>
                    <th className="px-4 py-3">Bank &amp; No. Rekening</th>
                    <th className="px-4 py-3">Atas Nama</th>
                    <th className="px-4 py-3">Tampil di Cetakan</th>
                    <th className="px-4 py-3">Status</th>
                    {canManage && <th className="px-5 py-3 text-right">Aksi</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 bg-white">
                  {items.map((b) => (
                    <tr key={b.id} className="align-middle transition hover:bg-slate-50/80">
                      <td className="erp-num px-5 py-3.5 font-semibold text-slate-500">
                        {String(b.sortOrder).padStart(2, "0")}
                      </td>
                      <td className="px-4 py-3.5">
                        <p className="font-bold text-slate-900">{b.bankName}</p>
                        <p className="erp-num mt-0.5 font-semibold text-blue-700">
                          {b.accountNumber}
                        </p>
                      </td>
                      <td className="px-4 py-3.5 font-medium text-slate-800">
                        {b.accountHolder}
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="flex flex-wrap gap-1.5">
                          <span
                            className={`rounded-md px-2 py-0.5 text-[10px] font-semibold ${
                              b.showOnQuotation
                                ? "bg-amber-50 text-amber-700"
                                : "bg-slate-100 text-slate-400 line-through"
                            }`}
                          >
                            SPH
                          </span>
                          <span
                            className={`rounded-md px-2 py-0.5 text-[10px] font-semibold ${
                              b.showOnInvoice
                                ? "bg-sky-50 text-sky-700"
                                : "bg-slate-100 text-slate-400 line-through"
                            }`}
                          >
                            Invoice
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-3.5">
                        <span
                          className={`inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 text-[11px] font-semibold ${
                            b.isActive
                              ? "bg-emerald-50 text-emerald-700"
                              : "bg-slate-100 text-slate-500"
                          }`}
                        >
                          <span
                            className={`h-1.5 w-1.5 rounded-full ${
                              b.isActive ? "bg-emerald-500" : "bg-slate-400"
                            }`}
                          />
                          {b.isActive ? "Aktif" : "Nonaktif"}
                        </span>
                      </td>
                      {canManage && (
                        <td className="px-5 py-3.5 text-right">
                          <div className="inline-flex items-center gap-1">
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => {
                                setEditing(b);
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
                              onClick={() => setArchiving(b)}
                              className="h-8 gap-1 rounded-lg px-2.5 text-xs text-rose-600 hover:bg-rose-50"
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
      </SectionCard>

      {canManage && (
        <BankAccountFormDialog
          open={formOpen}
          onOpenChange={setFormOpen}
          account={editing}
          nextSortOrder={nextSortOrder}
          onSaved={refreshAll}
        />
      )}

      <Dialog
        open={Boolean(archiving)}
        onOpenChange={(open) => !open && setArchiving(null)}
      >
        <DialogContent className="rounded-2xl border-slate-200 bg-white sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="text-base font-bold text-slate-900">
              Arsipkan Rekening Bank?
            </DialogTitle>
            <DialogDescription className="text-xs leading-relaxed text-slate-600">
              Rekening{" "}
              <strong className="text-slate-900">
                {archiving?.bankName} ({archiving?.accountNumber})
              </strong>{" "}
              tidak akan tampil lagi pada cetakan dokumen baru.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setArchiving(null)}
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

"use client";

import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { CheckCircle2, CreditCard, Trash2 } from "lucide-react";
import { apiFetch, ApiError } from "@/lib/api";
import { formatDateId, formatRupiah } from "@/lib/format";
import { hasPermission } from "@/lib/permissions";
import type { AuthUser } from "@/types/api";
import type { BankAccountItem, BankAccountListResponse } from "@/types/master";
import type {
  CreateInvoicePaymentPayload,
  InvoiceDetail,
} from "@/types/invoices";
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

function todayIso(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
}

function exactAmountInput(value: number): string {
  if (!Number.isFinite(value) || value <= 0) return "";
  return String(Number(value.toFixed(2)));
}

function PaymentEntryForm({
  invoiceId,
  remainingAmount,
  activeBanks,
  isSaving,
  onSavingChange,
  onSaved,
}: {
  invoiceId: number;
  remainingAmount: number;
  activeBanks: BankAccountItem[];
  isSaving: boolean;
  onSavingChange: (saving: boolean) => void;
  onSaved: () => void;
}) {
  const [paymentDate, setPaymentDate] = useState(todayIso);
  const [bankAccountId, setBankAccountId] = useState<string>(
    activeBanks[0] ? String(activeBanks[0].id) : ""
  );
  const [amount, setAmount] = useState<string>(exactAmountInput(remainingAmount));
  const [referenceNo, setReferenceNo] = useState("");
  const [notes, setNotes] = useState("");

  const maxRemaining = Number(remainingAmount.toFixed(2));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const numAmount = Number(amount);
    if (!Number.isFinite(numAmount) || numAmount <= 0) {
      toast.error("Masukkan nominal pembayaran yang valid.");
      return;
    }

    if (numAmount > maxRemaining) {
      toast.error(
        `Nominal pembayaran melebihi sisa tagihan (${formatRupiah(maxRemaining)}).`
      );
      return;
    }

    onSavingChange(true);
    try {
      const payload: CreateInvoicePaymentPayload = {
        bankAccountId: bankAccountId ? Number(bankAccountId) : null,
        paymentDate,
        amount: Number(numAmount.toFixed(2)),
        referenceNo: referenceNo.trim() || null,
        notes: notes.trim() || null,
      };
      await apiFetch<InvoiceDetail>(`/invoices/${invoiceId}/payments`, {
        method: "POST",
        body: JSON.stringify(payload),
      });
      toast.success("Pembayaran berhasil dicatat.");
      setReferenceNo("");
      setNotes("");
      onSaved();
    } catch (err) {
      toast.error(
        err instanceof ApiError ? err.message : "Gagal mencatat pembayaran."
      );
    } finally {
      onSavingChange(false);
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="space-y-3.5 rounded-2xl border border-slate-200 bg-white p-4"
    >
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs font-bold uppercase tracking-wider text-slate-700">
          Catat Pembayaran Masuk
        </p>
        <button
          type="button"
          onClick={() => setAmount(exactAmountInput(maxRemaining))}
          className="rounded-md bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700 transition hover:bg-emerald-100"
        >
          Isi Sisa Penuh
        </button>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="space-y-1">
          <Label htmlFor="pay-date" className="text-xs font-semibold text-slate-700">
            Tanggal Bayar
          </Label>
          <Input
            id="pay-date"
            type="date"
            required
            value={paymentDate}
            onChange={(e) => setPaymentDate(e.target.value)}
            className="erp-num h-10 rounded-xl border-slate-300"
          />
        </div>

        <div className="space-y-1">
          <Label htmlFor="pay-amount" className="text-xs font-semibold text-slate-700">
            Nominal Diterima (Rp)
          </Label>
          <Input
            id="pay-amount"
            type="number"
            min={0.01}
            max={maxRemaining}
            step="0.01"
            required
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            className="erp-num h-10 rounded-xl border-slate-300 font-bold"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="space-y-1">
          <Label htmlFor="pay-bank" className="text-xs font-semibold text-slate-700">
            Rekening Bank Penerima
          </Label>
          <select
            id="pay-bank"
            value={bankAccountId}
            onChange={(e) => setBankAccountId(e.target.value)}
            className="h-10 w-full rounded-xl border border-slate-300 bg-white px-3 text-xs font-medium text-slate-900 focus:border-slate-900 focus:outline-none"
          >
            <option value="">Tunai / Kas Langsung</option>
            {activeBanks.map((b) => (
              <option key={b.id} value={b.id}>
                {b.bankName} — {b.accountNumber}
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-1">
          <Label htmlFor="pay-ref" className="text-xs font-semibold text-slate-700">
            No. Referensi Transfer / Bukti
          </Label>
          <Input
            id="pay-ref"
            value={referenceNo}
            onChange={(e) => setReferenceNo(e.target.value)}
            placeholder="TRF-20261224-01"
            className="erp-num h-10 rounded-xl border-slate-300 uppercase"
          />
        </div>
      </div>

      <div className="space-y-1">
        <Label htmlFor="pay-notes" className="text-xs font-semibold text-slate-700">
          Catatan (Opsional)
        </Label>
        <Input
          id="pay-notes"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Pelunasan tahap 1 / transfer BCA"
          className="h-10 rounded-xl border-slate-300"
        />
      </div>

      <div className="flex justify-end pt-1">
        <Button
          type="submit"
          disabled={isSaving}
          className="rounded-xl bg-emerald-600 text-white hover:bg-emerald-700"
        >
          {isSaving ? "Menyimpan..." : "Simpan Pembayaran"}
        </Button>
      </div>
    </form>
  );
}

export function InvoicePaymentDialog({
  open,
  onOpenChange,
  invoiceId,
  onUpdated,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  invoiceId: number | null;
  onUpdated: () => void;
}) {
  const queryClient = useQueryClient();
  const [isSaving, setIsSaving] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);
  const [deleteReason, setDeleteReason] = useState("");

  const { data: currentUser } = useQuery({
    queryKey: ["auth-me"],
    queryFn: () => apiFetch<AuthUser>("/auth/me"),
    enabled: open,
  });

  const canAddPayment = hasPermission(currentUser, "billing.payments.manage");
  const canDeletePayment = hasPermission(currentUser, "billing.payments.delete");
  const canViewBanks = hasPermission(currentUser, "master.banks.view");

  const { data: detail, isLoading } = useQuery({
    queryKey: ["invoice-detail", invoiceId],
    queryFn: () => apiFetch<InvoiceDetail>(`/invoices/${invoiceId}`),
    enabled: open && Boolean(invoiceId),
  });

  const { data: bankRes } = useQuery({
    queryKey: ["bank-accounts"],
    queryFn: () => apiFetch<BankAccountListResponse>("/master/bank-accounts"),
    enabled: open && canAddPayment && canViewBanks,
  });

  const activeBanks = (bankRes?.items ?? []).filter((b) => b.isActive);

  const refreshDetail = () => {
    queryClient.invalidateQueries({ queryKey: ["invoice-detail", invoiceId] });
    onUpdated();
  };

  const handleConfirmDeletePayment = async (paymentId: number) => {
    if (!invoiceId) return;
    const trimmedReason = deleteReason.trim();
    if (trimmedReason.length < 5) {
      toast.error("Masukkan alasan penghapusan pembayaran minimal 5 karakter.");
      return;
    }

    setIsSaving(true);
    try {
      const params = new URLSearchParams({ reason: trimmedReason });
      await apiFetch<InvoiceDetail>(
        `/invoices/${invoiceId}/payments/${paymentId}?${params.toString()}`,
        { method: "DELETE" }
      );
      toast.success("Entri pembayaran berhasil dihapus dan tercatat di Audit Log.");
      setConfirmDeleteId(null);
      setDeleteReason("");
      refreshDetail();
    } catch (err) {
      toast.error(
        err instanceof ApiError ? err.message : "Gagal menghapus pembayaran."
      );
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) {
          setConfirmDeleteId(null);
          setDeleteReason("");
        }
        onOpenChange(nextOpen);
      }}
    >
      <DialogContent className="max-h-[92vh] overflow-y-auto rounded-2xl border-slate-200 bg-white sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-lg font-bold text-slate-900">
            <CreditCard className="h-5 w-5 text-emerald-600" />
            Pelunasan &amp; Riwayat Pembayaran
          </DialogTitle>
          <DialogDescription className="text-xs text-slate-500">
            {detail
              ? `${detail.invoiceNo} — ${detail.customerNameSnapshot}`
              : "Memuat detail tagihan..."}
          </DialogDescription>
        </DialogHeader>

        {isLoading || !detail ? (
          <div className="space-y-3 py-4">
            <Skeleton className="h-20 w-full rounded-xl" />
            <Skeleton className="h-36 w-full rounded-xl" />
          </div>
        ) : (
          <div className="space-y-5">
            {/* Ringkasan Tagihan vs Terbayar */}
            <div className="grid grid-cols-1 gap-3 rounded-2xl border border-slate-200/90 bg-slate-50/70 p-4 sm:grid-cols-3">
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                  Total Tagihan
                </p>
                <p className="erp-num mt-0.5 text-sm font-bold text-slate-900">
                  {formatRupiah(detail.totalAmount)}
                </p>
              </div>
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-wider text-emerald-700">
                  Sudah Dibayar
                </p>
                <p className="erp-num mt-0.5 text-sm font-bold text-emerald-700">
                  {formatRupiah(detail.paidAmount)}
                </p>
              </div>
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-wider text-rose-700">
                  Sisa Piutang
                </p>
                <p className="erp-num mt-0.5 text-sm font-extrabold text-rose-700">
                  {formatRupiah(detail.remainingAmount)}
                </p>
              </div>
            </div>

            {/* Form Catat Pembayaran Baru */}
            {canAddPayment &&
            detail.paymentStatus !== "paid" &&
            detail.paymentStatus !== "void" ? (
              <PaymentEntryForm
                key={`${detail.id}-${detail.remainingAmount}-${activeBanks[0]?.id ?? "cash"}`}
                invoiceId={detail.id}
                remainingAmount={detail.remainingAmount}
                activeBanks={activeBanks}
                isSaving={isSaving}
                onSavingChange={setIsSaving}
                onSaved={refreshDetail}
              />
            ) : detail.paymentStatus === "paid" ? (
              <div className="flex items-center gap-2.5 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-800">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                Invoice ini telah LUNAS 100%. Cetakan A4 otomatis menampilkan stempel LUNAS.
              </div>
            ) : null}

            {/* Riwayat Pembayaran */}
            <div className="space-y-2">
              <p className="text-xs font-bold uppercase tracking-wider text-slate-600">
                Riwayat Pembayaran ({detail.payments.length})
              </p>
              {detail.payments.length === 0 ? (
                <p className="rounded-xl border border-dashed border-slate-200 py-6 text-center text-xs text-slate-400">
                  Belum ada catatan pembayaran untuk invoice ini.
                </p>
              ) : (
                <div className="divide-y divide-slate-100 rounded-xl border border-slate-200">
                  {detail.payments.map((p) => (
                    <div key={p.id} className="space-y-2 px-3.5 py-2.5 text-xs">
                      <div className="flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <p className="erp-num font-bold text-slate-900">
                            {formatRupiah(p.amount)}{" "}
                            <span className="font-normal text-slate-500">
                              · {formatDateId(p.paymentDate)}
                            </span>
                          </p>
                          <p className="truncate text-[11px] text-slate-500">
                            {p.bankName
                              ? `${p.bankName} (${p.bankAccountNumber})`
                              : "Tunai / Kas"}
                            {p.referenceNo ? ` · Ref: ${p.referenceNo}` : ""}
                            {p.notes ? ` · ${p.notes}` : ""}
                          </p>
                        </div>

                        {canDeletePayment && detail.paymentStatus !== "void" && (
                          <Button
                            variant="ghost"
                            size="sm"
                            disabled={isSaving}
                            onClick={() => {
                              setConfirmDeleteId(confirmDeleteId === p.id ? null : p.id);
                              setDeleteReason("");
                            }}
                            className="h-7 rounded-lg px-2 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                            aria-label="Hapus pembayaran"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        )}
                      </div>

                      {confirmDeleteId === p.id && (
                        <div className="flex flex-col gap-2 rounded-xl border border-rose-200 bg-rose-50/70 p-2.5 sm:flex-row sm:items-center">
                          <Input
                            value={deleteReason}
                            onChange={(e) => setDeleteReason(e.target.value)}
                            placeholder="Alasan hapus pembayaran (min. 5 karakter)..."
                            className="h-8 flex-1 rounded-lg border-rose-200 bg-white text-xs"
                          />
                          <div className="flex items-center gap-1.5">
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              onClick={() => {
                                setConfirmDeleteId(null);
                                setDeleteReason("");
                              }}
                              className="h-8 rounded-lg border-slate-200 bg-white text-xs"
                            >
                              Batal
                            </Button>
                            <Button
                              type="button"
                              size="sm"
                              disabled={isSaving || deleteReason.trim().length < 5}
                              onClick={() => handleConfirmDeletePayment(p.id)}
                              className="h-8 rounded-lg bg-rose-600 text-xs text-white hover:bg-rose-700"
                            >
                              Hapus
                            </Button>
                          </div>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
            className="rounded-xl border-slate-300"
          >
            Tutup
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

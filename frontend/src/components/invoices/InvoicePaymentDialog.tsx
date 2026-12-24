"use client";

import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { CheckCircle2, CreditCard, Trash2 } from "lucide-react";
import { apiFetch, ApiError } from "@/lib/api";
import { formatDateId, formatRupiah } from "@/lib/format";
import type { BankAccountListResponse } from "@/types/master";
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

  const [paymentDate, setPaymentDate] = useState(todayIso);
  const [bankAccountId, setBankAccountId] = useState<string>("");
  const [amount, setAmount] = useState<string>("");
  const [referenceNo, setReferenceNo] = useState("");
  const [notes, setNotes] = useState("");
  const [isSaving, setIsSaving] = useState(false);

  const { data: detail, isLoading } = useQuery({
    queryKey: ["invoice-detail", invoiceId],
    queryFn: () => apiFetch<InvoiceDetail>(`/invoices/${invoiceId}`),
    enabled: open && Boolean(invoiceId),
  });

  const { data: bankRes } = useQuery({
    queryKey: ["bank-accounts"],
    queryFn: () => apiFetch<BankAccountListResponse>("/master/bank-accounts"),
    enabled: open,
  });

  const activeBanks = (bankRes?.items ?? []).filter((b) => b.isActive);

  useEffect(() => {
    if (!open || !detail) return;
    setPaymentDate(todayIso());
    setAmount(detail.remainingAmount > 0 ? String(Math.round(detail.remainingAmount)) : "");
    setReferenceNo("");
    setNotes("");
    if (activeBanks.length > 0 && !bankAccountId) {
      setBankAccountId(String(activeBanks[0].id));
    }
  }, [open, detail?.id, detail?.remainingAmount]); // eslint-disable-line react-hooks/exhaustive-deps

  const refreshDetail = () => {
    queryClient.invalidateQueries({ queryKey: ["invoice-detail", invoiceId] });
    onUpdated();
  };

  const handleAddPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!invoiceId || !detail) return;

    const numAmount = Number(amount);
    if (!numAmount || numAmount <= 0) {
      toast.error("Masukkan nominal pembayaran yang valid.");
      return;
    }

    setIsSaving(true);
    try {
      const payload: CreateInvoicePaymentPayload = {
        bankAccountId: bankAccountId ? Number(bankAccountId) : null,
        paymentDate,
        amount: numAmount,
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
      refreshDetail();
    } catch (err) {
      toast.error(
        err instanceof ApiError ? err.message : "Gagal mencatat pembayaran."
      );
    } finally {
      setIsSaving(false);
    }
  };

  const handleDeletePayment = async (paymentId: number) => {
    if (!invoiceId) return;
    setIsSaving(true);
    try {
      await apiFetch<InvoiceDetail>(`/invoices/${invoiceId}/payments/${paymentId}`, {
        method: "DELETE",
      });
      toast.success("Entri pembayaran berhasil dihapus.");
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
    <Dialog open={open} onOpenChange={onOpenChange}>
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

            {/* Form Catat Pembayaran Baru (jika belum Lunas & bukan Void) */}
            {detail.paymentStatus !== "paid" && detail.paymentStatus !== "void" ? (
              <form
                onSubmit={handleAddPayment}
                className="space-y-3.5 rounded-2xl border border-slate-200 bg-white p-4"
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-bold uppercase tracking-wider text-slate-700">
                    Catat Pembayaran Masuk
                  </p>
                  <button
                    type="button"
                    onClick={() => setAmount(String(Math.round(detail.remainingAmount)))}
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
                      min={1}
                      max={detail.remainingAmount}
                      step="1"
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
                    <div
                      key={p.id}
                      className="flex items-center justify-between gap-3 px-3.5 py-2.5 text-xs"
                    >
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

                      {detail.paymentStatus !== "void" && (
                        <Button
                          variant="ghost"
                          size="sm"
                          disabled={isSaving}
                          onClick={() => handleDeletePayment(p.id)}
                          className="h-7 rounded-lg px-2 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                          aria-label="Hapus pembayaran"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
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

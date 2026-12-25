"use client";

import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  AlertTriangle,
  Ban,
  CheckCircle2,
  CreditCard,
  Trash2,
} from "lucide-react";
import { apiFetch, ApiError } from "@/lib/api";
import { formatDateId, formatRupiah } from "@/lib/format";
import { hasPermission } from "@/lib/permissions";
import type { AuthUser } from "@/types/api";
import type { BankAccountItem, BankAccountListResponse } from "@/types/master";
import type {
  CreateInvoicePaymentPayload,
  InvoiceDetail,
} from "@/types/invoices";
import {
  EnterpriseDialogBody,
  EnterpriseDialogFooter,
  EnterpriseDialogHeader,
  FieldGroup,
  FormSection,
  InputWithAdornment,
  enterpriseInputClass,
  enterpriseSelectClass,
} from "@/components/layout/FormPrimitives";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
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
  const parsedAmount = Number(amount);
  const isValidAmount = Number.isFinite(parsedAmount) && parsedAmount > 0;
  const isOverpay = isValidAmount && parsedAmount > maxRemaining;
  const projectedRemaining = isValidAmount
    ? Math.max(0, Number((maxRemaining - parsedAmount).toFixed(2)))
    : maxRemaining;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!isValidAmount) {
      toast.error("Masukkan nominal pembayaran yang valid.");
      return;
    }

    if (isOverpay) {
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
        amount: Number(parsedAmount.toFixed(2)),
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
    <form onSubmit={handleSubmit}>
      <FormSection
        step={1}
        title="Catat Pembayaran Masuk"
        description="Sistem otomatis memblokir nominal melebihi sisa piutang"
        actions={
          <div className="flex flex-wrap items-center gap-1">
            {[
              { label: "25%", val: Math.max(1, Math.round(maxRemaining * 0.25)) },
              { label: "50%", val: Math.max(1, Math.round(maxRemaining * 0.5)) },
            ].map((p) => (
              <button
                key={p.label}
                type="button"
                onClick={() => setAmount(String(Math.min(p.val, maxRemaining)))}
                className="rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-[10.5px] font-semibold text-slate-600 transition hover:border-slate-300 hover:bg-slate-100 hover:text-slate-900"
              >
                {p.label}
              </button>
            ))}
            <button
              type="button"
              onClick={() => setAmount(exactAmountInput(maxRemaining))}
              className="rounded-lg bg-emerald-50 px-2.5 py-1 text-[10.5px] font-bold text-emerald-700 ring-1 ring-inset ring-emerald-200 transition hover:bg-emerald-100"
            >
              Sisa Penuh
            </button>
          </div>
        }
      >
        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
          <FieldGroup htmlFor="pay-date" label="Tanggal Bayar" required>
            <input
              id="pay-date"
              type="date"
              required
              value={paymentDate}
              onChange={(e) => setPaymentDate(e.target.value)}
              className={`${enterpriseInputClass} erp-num`}
            />
          </FieldGroup>

          <FieldGroup htmlFor="pay-amount" label="Nominal Diterima" required>
            <InputWithAdornment prefix="Rp">
              <input
                id="pay-amount"
                type="number"
                min={0.01}
                max={maxRemaining}
                step="0.01"
                required
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="erp-num h-full w-full bg-transparent px-3 text-sm font-bold text-slate-900 focus:outline-none"
              />
            </InputWithAdornment>
          </FieldGroup>
        </div>

        {/* Live Feedback Proyeksi Sisa */}
        {isOverpay ? (
          <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700">
            <AlertTriangle className="h-4 w-4 shrink-0 text-rose-600" />
            <span>
              Melebihi sisa tagihan sebesar{" "}
              <strong className="erp-num">
                {formatRupiah(parsedAmount - maxRemaining)}
              </strong>
              .
            </span>
          </div>
        ) : isValidAmount ? (
          <div
            className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-xs ${
              projectedRemaining === 0
                ? "border-emerald-200 bg-emerald-50/75 text-emerald-800"
                : "border-slate-200 bg-slate-50 text-slate-700"
            }`}
          >
            <span className="font-semibold">
              {projectedRemaining === 0
                ? "Pembayaran ini melunasi tagihan 100% (LUNAS)"
                : "Sisa piutang setelah pembayaran ini:"}
            </span>
            <strong className="erp-num">
              {projectedRemaining === 0 ? "Rp 0" : formatRupiah(projectedRemaining)}
            </strong>
          </div>
        ) : null}

        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
          <FieldGroup htmlFor="pay-bank" label="Rekening Bank Penerima">
            <select
              id="pay-bank"
              value={bankAccountId}
              onChange={(e) => setBankAccountId(e.target.value)}
              className={enterpriseSelectClass}
            >
              <option value="">Tunai / Kas Langsung</option>
              {activeBanks.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.bankName} — {b.accountNumber}
                </option>
              ))}
            </select>
          </FieldGroup>

          <FieldGroup htmlFor="pay-ref" label="No. Referensi Transfer / Bukti">
            <input
              id="pay-ref"
              value={referenceNo}
              onChange={(e) => setReferenceNo(e.target.value)}
              placeholder="TRF-20261224-01"
              className={`${enterpriseInputClass} erp-num uppercase`}
            />
          </FieldGroup>
        </div>

        <FieldGroup htmlFor="pay-notes" label="Catatan Pembayaran (Opsional)">
          <input
            id="pay-notes"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Pelunasan tahap 1 / transfer BCA"
            className={enterpriseInputClass}
          />
        </FieldGroup>

        <div className="flex justify-end pt-1">
          <Button
            type="submit"
            disabled={isSaving || !isValidAmount || isOverpay}
            className="h-10 w-full rounded-xl bg-emerald-600 px-5 text-xs font-semibold text-white hover:bg-emerald-700 sm:h-9 sm:w-auto"
          >
            {isSaving ? "Menyimpan..." : "Simpan Pembayaran"}
          </Button>
        </div>
      </FormSection>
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

  const paidPct =
    detail && detail.totalAmount > 0
      ? Math.min(100, Math.round((detail.paidAmount / detail.totalAmount) * 100))
      : 0;

  const statusBadge = !detail
    ? { label: "Memuat...", tone: "slate" as const }
    : detail.paymentStatus === "paid"
      ? { label: "Lunas", tone: "emerald" as const }
      : detail.paymentStatus === "void"
        ? { label: "VOID", tone: "slate" as const }
        : detail.paymentStatus === "partial"
          ? { label: `Cicilan ${paidPct}%`, tone: "amber" as const }
          : { label: "Belum Lunas", tone: "rose" as const };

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
      <DialogContent
        showCloseButton={false}
        className="flex max-h-[92dvh] flex-col gap-0 overflow-hidden p-0 sm:max-w-2xl"
      >
        <EnterpriseDialogHeader
          icon={CreditCard}
          tone="emerald"
          title="Pelunasan & Riwayat Pembayaran"
          subtitle={
            detail
              ? `${detail.invoiceNo} — ${detail.customerNameSnapshot}`
              : "Memuat detail tagihan..."
          }
          badge={statusBadge.label}
          badgeTone={statusBadge.tone}
        />

        <EnterpriseDialogBody>
          {isLoading || !detail ? (
            <div className="space-y-3">
              <Skeleton className="h-24 w-full rounded-2xl" />
              <Skeleton className="h-44 w-full rounded-2xl" />
            </div>
          ) : (
            <>
              {/* Ringkasan Tagihan & Progress Pelunasan */}
              <div className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)] sm:p-5">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      Total Tagihan
                    </p>
                    <p className="erp-num mt-0.5 text-sm font-extrabold text-slate-900 sm:text-base">
                      {formatRupiah(detail.totalAmount)}
                    </p>
                  </div>
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-600">
                      Sudah Dibayar
                    </p>
                    <p className="erp-num mt-0.5 text-sm font-extrabold text-emerald-700 sm:text-base">
                      {formatRupiah(detail.paidAmount)}
                    </p>
                  </div>
                  <div className="sm:text-right">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-rose-600">
                      Sisa Piutang
                    </p>
                    <p className="erp-num mt-0.5 text-sm font-black text-rose-700 sm:text-base">
                      {formatRupiah(detail.remainingAmount)}
                    </p>
                  </div>
                </div>

                <div className="mt-3.5 border-t border-slate-100 pt-3">
                  <div className="mb-1.5 flex items-center justify-between text-[11px]">
                    <span className="font-semibold text-slate-500">
                      Progres Pelunasan
                    </span>
                    <span className="erp-num font-bold text-slate-800">{paidPct}%</span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className={`h-full rounded-full transition-all ${
                        detail.paymentStatus === "paid"
                          ? "bg-emerald-600"
                          : detail.paymentStatus === "void"
                            ? "bg-slate-400"
                            : "bg-blue-600"
                      }`}
                      style={{ width: `${paidPct}%` }}
                    />
                  </div>
                </div>
              </div>

              {/* Form Catat Pembayaran atau Banner Status */}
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
                <div className="flex items-center gap-3 rounded-2xl border border-emerald-200 bg-emerald-50/90 px-4 py-3.5 text-xs font-semibold text-emerald-900">
                  <CheckCircle2 className="h-4.5 w-4.5 shrink-0 text-emerald-600" />
                  <span>
                    Invoice ini telah <strong>LUNAS 100%</strong>. Cetakan A4 otomatis
                    menampilkan stempel LUNAS.
                  </span>
                </div>
              ) : detail.paymentStatus === "void" ? (
                <div className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-slate-100/80 px-4 py-3.5 text-xs font-semibold text-slate-700">
                  <Ban className="h-4.5 w-4.5 shrink-0 text-slate-500" />
                  <span>
                    Invoice berstatus <strong>VOID / Dibatalkan</strong> — pencatatan
                    pembayaran dinonaktifkan.
                  </span>
                </div>
              ) : null}

              {/* Riwayat Pembayaran */}
              <FormSection
                step={2}
                title={`Riwayat Pembayaran (${detail.payments.length})`}
                description="Penghapusan entri pembayaran wajib menyertakan alasan untuk CCTV Audit Log"
              >
                {detail.payments.length === 0 ? (
                  <p className="rounded-xl border border-dashed border-slate-200 py-6 text-center text-xs text-slate-400">
                    Belum ada catatan pembayaran untuk invoice ini.
                  </p>
                ) : (
                  <div className="divide-y divide-slate-100 overflow-hidden rounded-xl border border-slate-200/90">
                    {detail.payments.map((p) => (
                      <div key={p.id} className="space-y-2.5 bg-white px-3.5 py-3 text-xs">
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="erp-num text-sm font-extrabold text-slate-900">
                                {formatRupiah(p.amount)}
                              </span>
                              <span className="erp-num rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600">
                                {formatDateId(p.paymentDate)}
                              </span>
                            </div>
                            <p className="mt-1 text-[11px] leading-relaxed text-slate-500">
                              {p.bankName
                                ? `${p.bankName} (${p.bankAccountNumber})`
                                : "Tunai / Kas Langsung"}
                              {p.referenceNo ? ` · Ref: ${p.referenceNo}` : ""}
                              {p.notes ? ` · ${p.notes}` : ""}
                            </p>
                          </div>

                          {canDeletePayment && detail.paymentStatus !== "void" && (
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              disabled={isSaving}
                              onClick={() => {
                                setConfirmDeleteId(confirmDeleteId === p.id ? null : p.id);
                                setDeleteReason("");
                              }}
                              className="h-8 shrink-0 rounded-lg px-2 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                              aria-label="Hapus pembayaran"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                          )}
                        </div>

                        {confirmDeleteId === p.id && (
                          <div className="flex flex-col gap-2 rounded-xl border border-rose-200 bg-rose-50/75 p-2.5 sm:flex-row sm:items-center">
                            <input
                              value={deleteReason}
                              onChange={(e) => setDeleteReason(e.target.value)}
                              placeholder="Alasan hapus pembayaran (min. 5 karakter)..."
                              className="h-9 flex-1 rounded-lg border border-rose-200 bg-white px-2.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-rose-500 focus:outline-none"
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
                                className="h-9 flex-1 rounded-lg border-slate-200 bg-white text-xs sm:h-8 sm:flex-none"
                              >
                                Batal
                              </Button>
                              <Button
                                type="button"
                                size="sm"
                                disabled={isSaving || deleteReason.trim().length < 5}
                                onClick={() => handleConfirmDeletePayment(p.id)}
                                className="h-9 flex-1 rounded-lg bg-rose-600 text-xs text-white hover:bg-rose-700 sm:h-8 sm:flex-none"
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
              </FormSection>
            </>
          )}
        </EnterpriseDialogBody>

        <EnterpriseDialogFooter
          leftSlot={
            <span>
              Semua transaksi pembayaran tercatat di <strong>CCTV Audit Log</strong>
            </span>
          }
        >
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
            className="h-10 w-full rounded-xl border-slate-300 px-5 text-xs font-semibold sm:h-9 sm:w-auto"
          >
            Tutup
          </Button>
        </EnterpriseDialogFooter>
      </DialogContent>
    </Dialog>
  );
}

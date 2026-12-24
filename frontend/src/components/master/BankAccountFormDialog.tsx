"use client";

import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { apiFetch, ApiError } from "@/lib/api";
import type { BankAccountItem, UpsertBankAccountPayload } from "@/types/master";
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

const bankSchema = z.object({
  bankName: z.string().trim().min(2, "Nama bank wajib diisi.").max(50),
  accountNumber: z.string().trim().min(5, "Nomor rekening minimal 5 digit.").max(50),
  accountHolder: z.string().trim().min(2, "Nama pemilik rekening wajib diisi.").max(120),
  showOnQuotation: z.boolean(),
  showOnInvoice: z.boolean(),
  sortOrder: z.number().int().min(0).max(999),
  isActive: z.boolean(),
});

type BankFormValues = z.infer<typeof bankSchema>;

export function BankAccountFormDialog({
  open,
  onOpenChange,
  account,
  nextSortOrder,
  onSaved,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  account: BankAccountItem | null;
  nextSortOrder: number;
  onSaved: () => void;
}) {
  const isEdit = Boolean(account);

  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<BankFormValues>({
    resolver: zodResolver(bankSchema),
    defaultValues: {
      bankName: "",
      accountNumber: "",
      accountHolder: "",
      showOnQuotation: true,
      showOnInvoice: true,
      sortOrder: nextSortOrder,
      isActive: true,
    },
  });

  useEffect(() => {
    if (!open) return;
    if (account) {
      reset({
        bankName: account.bankName,
        accountNumber: account.accountNumber,
        accountHolder: account.accountHolder,
        showOnQuotation: account.showOnQuotation,
        showOnInvoice: account.showOnInvoice,
        sortOrder: account.sortOrder,
        isActive: account.isActive,
      });
    } else {
      reset({
        bankName: "",
        accountNumber: "",
        accountHolder: "",
        showOnQuotation: true,
        showOnInvoice: true,
        sortOrder: nextSortOrder,
        isActive: true,
      });
    }
  }, [open, account, nextSortOrder, reset]);

  const onSubmit = async (values: BankFormValues) => {
    const payload: UpsertBankAccountPayload = {
      bankName: values.bankName.toUpperCase(),
      accountNumber: values.accountNumber,
      accountHolder: values.accountHolder.toUpperCase(),
      showOnQuotation: values.showOnQuotation,
      showOnInvoice: values.showOnInvoice,
      sortOrder: values.sortOrder,
      isActive: values.isActive,
    };

    try {
      if (isEdit && account) {
        await apiFetch<BankAccountItem>(`/master/bank-accounts/${account.id}`, {
          method: "PUT",
          body: JSON.stringify(payload),
        });
        toast.success(`Rekening ${payload.bankName} berhasil diperbarui.`);
      } else {
        await apiFetch<BankAccountItem>("/master/bank-accounts", {
          method: "POST",
          body: JSON.stringify(payload),
        });
        toast.success(`Rekening ${payload.bankName} berhasil ditambahkan.`);
      }
      onSaved();
      onOpenChange(false);
    } catch (err) {
      const message =
        err instanceof ApiError ? err.message : "Gagal menyimpan rekening bank.";
      setError("root", { message });
      toast.error(message);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="rounded-2xl border-slate-200 bg-white sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="text-lg font-bold tracking-tight text-slate-900">
            {isEdit ? "Edit Rekening Bank" : "Tambah Rekening Bank"}
          </DialogTitle>
          <DialogDescription className="text-xs text-slate-500">
            Atur rekening tujuan transfer dan visibilitasnya pada cetakan A4 Penawaran
            Harga (SPH) serta Invoice.
          </DialogDescription>
        </DialogHeader>

        {errors.root && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
            {errors.root.message}
          </div>
        )}

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="bank-name" className="text-xs font-semibold text-slate-700">
                Nama Bank <span className="text-rose-500">*</span>
              </Label>
              <Input
                id="bank-name"
                placeholder="BCA / MANDIRI / BRI"
                className="h-10 rounded-xl border-slate-300 uppercase"
                {...register("bankName")}
              />
              {errors.bankName && (
                <p className="text-xs text-rose-600">{errors.bankName.message}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="bank-order" className="text-xs font-semibold text-slate-700">
                Urutan Cetak
              </Label>
              <Input
                id="bank-order"
                type="number"
                min={0}
                max={999}
                className="erp-num h-10 rounded-xl border-slate-300"
                {...register("sortOrder", {
                  setValueAs: (v) =>
                    v === "" || Number.isNaN(Number(v)) ? 0 : Number(v),
                })}
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="bank-num" className="text-xs font-semibold text-slate-700">
              Nomor Rekening <span className="text-rose-500">*</span>
            </Label>
            <Input
              id="bank-num"
              placeholder="169 000 7 101998"
              className="erp-num h-10 rounded-xl border-slate-300"
              {...register("accountNumber")}
            />
            {errors.accountNumber && (
              <p className="text-xs text-rose-600">{errors.accountNumber.message}</p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="bank-holder" className="text-xs font-semibold text-slate-700">
              Atas Nama (Pemilik Rekening) <span className="text-rose-500">*</span>
            </Label>
            <Input
              id="bank-holder"
              placeholder="PT. TRIPATRA ENERGI SANJAYA"
              className="h-10 rounded-xl border-slate-300 uppercase"
              {...register("accountHolder")}
            />
            {errors.accountHolder && (
              <p className="text-xs text-rose-600">{errors.accountHolder.message}</p>
            )}
          </div>

          <div className="space-y-2.5 rounded-xl border border-slate-200/80 bg-slate-50/70 p-4">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Tampilkan Pada Dokumen Cetak
            </p>
            <div className="flex flex-wrap gap-5">
              <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-700">
                <input
                  type="checkbox"
                  className="h-4 w-4 rounded border-slate-300 accent-slate-900"
                  {...register("showOnQuotation")}
                />
                <span>Penawaran Harga (SPH)</span>
              </label>

              <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-700">
                <input
                  type="checkbox"
                  className="h-4 w-4 rounded border-slate-300 accent-slate-900"
                  {...register("showOnInvoice")}
                />
                <span>Invoice Tagihan</span>
              </label>

              <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-700">
                <input
                  type="checkbox"
                  className="h-4 w-4 rounded border-slate-300 accent-slate-900"
                  {...register("isActive")}
                />
                <span>Status Aktif</span>
              </label>
            </div>
          </div>

          <DialogFooter className="gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              className="rounded-xl border-slate-300"
            >
              Batal
            </Button>
            <Button
              type="submit"
              disabled={isSubmitting}
              className="rounded-xl bg-slate-900 text-white hover:bg-slate-800"
            >
              {isSubmitting
                ? "Menyimpan..."
                : isEdit
                  ? "Simpan Perubahan"
                  : "Simpan Rekening"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

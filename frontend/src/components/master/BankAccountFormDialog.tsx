"use client";

import { useEffect } from "react";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { Landmark } from "lucide-react";
import { apiFetch, ApiError } from "@/lib/api";
import type { BankAccountItem, UpsertBankAccountPayload } from "@/types/master";
import {
  EnterpriseDialogBody,
  EnterpriseDialogFooter,
  EnterpriseDialogHeader,
  FieldGroup,
  FormSection,
  ToggleSwitchCard,
  enterpriseInputClass,
} from "@/components/layout/FormPrimitives";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";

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
    control,
    handleSubmit,
    reset,
    setValue,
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

  const watchedBankName = useWatch({ control, name: "bankName" }) || "";
  const watchedAccNumber = useWatch({ control, name: "accountNumber" }) || "";
  const watchedAccHolder = useWatch({ control, name: "accountHolder" }) || "";
  const watchedShowQuotation = useWatch({ control, name: "showOnQuotation" });
  const watchedShowInvoice = useWatch({ control, name: "showOnInvoice" });
  const watchedActive = useWatch({ control, name: "isActive" });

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

  const visibilityLabel =
    !watchedActive
      ? "Nonaktif"
      : watchedShowQuotation && watchedShowInvoice
        ? "Tampil di SPH & Invoice"
        : watchedShowInvoice
          ? "Hanya tampil di Invoice"
          : watchedShowQuotation
            ? "Hanya tampil di SPH"
            : "Disembunyikan dari cetak";

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        showCloseButton={false}
        className="flex max-h-[92dvh] flex-col gap-0 overflow-hidden p-0 sm:max-w-xl"
      >
        <form
          onSubmit={handleSubmit(onSubmit)}
          className="flex min-h-0 flex-1 flex-col"
          noValidate
        >
          <EnterpriseDialogHeader
            icon={Landmark}
            tone={isEdit ? "blue" : "slate"}
            title={isEdit ? "Edit Rekening Bank" : "Tambah Rekening Bank"}
            subtitle="Atur rekening tujuan transfer resmi serta visibilitasnya pada cetakan A4 SPH dan Invoice."
            badge={isEdit ? account?.bankName : "Rekening Baru"}
            badgeTone={isEdit ? "blue" : "emerald"}
          />

          <EnterpriseDialogBody>
            {errors.root && (
              <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-700">
                {errors.root.message}
              </div>
            )}

            {/* Section 1: Detail Rekening */}
            <FormSection
              step={1}
              title="Detail Rekening Tujuan Transfer"
              description="Nama bank dan pemilik rekening otomatis diformat huruf kapital"
            >
              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-12">
                <FieldGroup
                  htmlFor="bank-name"
                  label="Nama Bank"
                  required
                  error={errors.bankName?.message}
                  className="sm:col-span-8"
                >
                  <div className="space-y-1.5">
                    <input
                      id="bank-name"
                      placeholder="BCA / MANDIRI / BRI"
                      className={`${enterpriseInputClass} uppercase`}
                      {...register("bankName")}
                    />
                    <div className="flex flex-wrap gap-1">
                      {["BCA", "MANDIRI", "BRI", "BNI"].map((b) => (
                        <button
                          key={b}
                          type="button"
                          onClick={() =>
                            setValue("bankName", b, {
                              shouldDirty: true,
                              shouldValidate: true,
                            })
                          }
                          className={`rounded-md border px-2 py-0.5 text-[10px] font-bold transition ${
                            watchedBankName.toUpperCase() === b
                              ? "border-slate-900 bg-slate-900 text-white"
                              : "border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100"
                          }`}
                        >
                          {b}
                        </button>
                      ))}
                    </div>
                  </div>
                </FieldGroup>

                <FieldGroup
                  htmlFor="bank-order"
                  label="Urutan Cetak"
                  hint="Angka kecil tampil duluan"
                  className="sm:col-span-4"
                >
                  <input
                    id="bank-order"
                    type="number"
                    min={0}
                    max={999}
                    className={`${enterpriseInputClass} erp-num`}
                    {...register("sortOrder", {
                      setValueAs: (v) =>
                        v === "" || Number.isNaN(Number(v)) ? 0 : Number(v),
                    })}
                  />
                </FieldGroup>
              </div>

              <FieldGroup
                htmlFor="bank-num"
                label="Nomor Rekening"
                required
                error={errors.accountNumber?.message}
              >
                <input
                  id="bank-num"
                  placeholder="169 000 7 101998"
                  className={`${enterpriseInputClass} erp-num font-semibold`}
                  {...register("accountNumber")}
                />
              </FieldGroup>

              <FieldGroup
                htmlFor="bank-holder"
                label="Atas Nama (Pemilik Rekening)"
                required
                error={errors.accountHolder?.message}
              >
                <input
                  id="bank-holder"
                  placeholder="PT. TRIPATRA ENERGI SANJAYA"
                  className={`${enterpriseInputClass} uppercase`}
                  {...register("accountHolder")}
                />
              </FieldGroup>

              {/* Live Preview Tampilan di Cetakan A4 */}
              <div className="rounded-xl border border-slate-200/90 bg-slate-50/75 p-3">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Preview Kartu di Cetakan A4
                </p>
                <div className="mt-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2">
                  <p className="text-xs font-bold text-slate-900">
                    {watchedBankName.trim().toUpperCase() || "NAMA BANK"}
                  </p>
                  <p className="erp-num text-xs font-bold text-blue-800">
                    {watchedAccNumber.trim() || "000 000 0000"}
                  </p>
                  <p className="text-[11px] text-slate-500">
                    a.n. {watchedAccHolder.trim().toUpperCase() || "NAMA PEMILIK REKENING"}
                  </p>
                </div>
              </div>
            </FormSection>

            {/* Section 2: Visibilitas Dokumen & Status */}
            <FormSection
              step={2}
              title="Visibilitas Dokumen Cetak & Status"
              description="Tentukan dokumen A4 mana saja yang menampilkan rekening ini"
            >
              <div className="space-y-2.5">
                <ToggleSwitchCard
                  title="Tampilkan di Penawaran Harga (SPH)"
                  description="Rekening tercantum di blok rekening resmi pada surat penawaran A4."
                  checked={Boolean(watchedShowQuotation)}
                  tone="blue"
                  onChange={(next) =>
                    setValue("showOnQuotation", next, { shouldDirty: true })
                  }
                />

                <ToggleSwitchCard
                  title="Tampilkan di Invoice Tagihan"
                  description="Rekening tercantum sebagai tujuan transfer pada Faktur / Invoice A4."
                  checked={Boolean(watchedShowInvoice)}
                  tone="blue"
                  onChange={(next) =>
                    setValue("showOnInvoice", next, { shouldDirty: true })
                  }
                />

                <ToggleSwitchCard
                  title="Status Rekening Aktif"
                  description="Nonaktifkan bila rekening sudah ditutup agar tidak muncul di pilihan pencatatan bayar."
                  checked={Boolean(watchedActive)}
                  tone="emerald"
                  onChange={(next) =>
                    setValue("isActive", next, { shouldDirty: true })
                  }
                />
              </div>
            </FormSection>
          </EnterpriseDialogBody>

          <EnterpriseDialogFooter
            leftSlot={
              <span className="text-xs font-medium text-slate-600">
                {visibilityLabel}
              </span>
            }
          >
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              className="h-10 w-full rounded-xl border-slate-300 px-4 text-xs font-semibold sm:h-9 sm:w-auto"
            >
              Batal
            </Button>
            <Button
              type="submit"
              disabled={isSubmitting}
              className="h-10 w-full rounded-xl bg-slate-900 px-5 text-xs font-semibold text-white hover:bg-slate-800 sm:h-9 sm:w-auto"
            >
              {isSubmitting
                ? "Menyimpan..."
                : isEdit
                  ? "Simpan Perubahan"
                  : "Simpan Rekening"}
            </Button>
          </EnterpriseDialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

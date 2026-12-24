"use client";

import { useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { useFieldArray, useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { Plus, Trash2 } from "lucide-react";
import { apiFetch, ApiError } from "@/lib/api";
import type {
  QuotationDetail,
  QuotationFormOptions,
  UpsertQuotationPayload,
} from "@/types/quotations";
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

const lineItemSchema = z.object({
  productId: z.number().int().min(1, "Pilih produk BBM."),
  pricePerLiter: z.number().min(1, "Harga harus lebih dari 0."),
  ppnRate: z.number().min(0).max(100),
  isTaxInclusive: z.boolean(),
  paymentTerm: z.enum(["COD", "TEMPO"]),
  tempoDays: z.number().int().min(0).max(365),
});

const quotationSchema = z.object({
  quotationDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Tanggal surat wajib diisi."),
  validUntil: z.string(),
  customerId: z.number().int().min(1, "Pilih customer tujuan."),
  subject: z.string().trim().min(3, "Perihal surat wajib diisi.").max(200),
  regionNote: z.string().trim().min(2, "Wilayah pengiriman wajib diisi.").max(120),
  minOrderLiter: z.number().int().min(100, "Minimal 100 liter.").max(1_000_000),
  leadTimeDays: z.number().int().min(0).max(60),
  termsNotes: z.string().trim().max(2000),
  items: z.array(lineItemSchema).min(1, "Minimal harus ada 1 item produk BBM."),
});

type QuotationFormValues = z.infer<typeof quotationSchema>;

function todayIso(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
}

function addDaysIso(isoDate: string, days: number): string {
  const [y, m, d] = isoDate.split("-").map(Number);
  const dt = new Date(y, m - 1, d + days);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}-${String(dt.getDate()).padStart(2, "0")}`;
}

export function QuotationFormDialog({
  open,
  onOpenChange,
  quotationId,
  onSaved,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  quotationId: number | null;
  onSaved: () => void;
}) {
  const isEdit = Boolean(quotationId);

  const {
    register,
    control,
    handleSubmit,
    reset,
    setValue,
    getValues,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<QuotationFormValues>({
    resolver: zodResolver(quotationSchema),
    defaultValues: {
      quotationDate: todayIso(),
      validUntil: addDaysIso(todayIso(), 14),
      customerId: 0,
      subject: "Penawaran Harga BBM Solar Industri",
      regionNote: "wilayah Bangka",
      minOrderLiter: 5000,
      leadTimeDays: 2,
      termsNotes: "",
      items: [],
    },
  });

  const { fields, append, remove } = useFieldArray({ control, name: "items" });
  const watchedDate = useWatch({ control, name: "quotationDate" });
  const watchedItems = useWatch({ control, name: "items" });

  const { data: options } = useQuery({
    queryKey: ["quotation-form-options", watchedDate],
    queryFn: () =>
      apiFetch<QuotationFormOptions>(
        `/quotations/form-options?quotationDate=${encodeURIComponent(watchedDate || todayIso())}`
      ),
    enabled: open,
  });

  const { data: existingDetail } = useQuery({
    queryKey: ["quotation-detail", quotationId],
    queryFn: () => apiFetch<QuotationDetail>(`/quotations/${quotationId}`),
    enabled: open && Boolean(quotationId),
  });

  useEffect(() => {
    if (!open || !options) return;

    if (isEdit) {
      if (!existingDetail) return;
      reset({
        quotationDate: existingDetail.quotationDate,
        validUntil: existingDetail.validUntil ?? "",
        customerId: existingDetail.customerId,
        subject: existingDetail.subject,
        regionNote: existingDetail.regionNote,
        minOrderLiter: existingDetail.minOrderLiter,
        leadTimeDays: existingDetail.leadTimeDays,
        termsNotes: existingDetail.termsNotes ?? "",
        items: existingDetail.items.map((i) => ({
          productId: i.productId,
          pricePerLiter: i.pricePerLiter,
          ppnRate: i.ppnRate,
          isTaxInclusive: i.isTaxInclusive,
          paymentTerm: i.paymentTerm,
          tempoDays: i.tempoDays,
        })),
      });
      return;
    }

    const defaultCustomer = options.customers[0];
    const defaultProduct =
      options.products.find((p) => p.code === "SOLAR-IND") ?? options.products[0];
    const today = todayIso();

    reset({
      quotationDate: today,
      validUntil: addDaysIso(today, 14),
      customerId: defaultCustomer?.id ?? 0,
      subject: "Penawaran Harga BBM Solar Industri",
      regionNote: "wilayah Bangka",
      minOrderLiter: 5000,
      leadTimeDays: 2,
      termsNotes: "",
      items: defaultProduct
        ? [
            {
              productId: defaultProduct.id,
              pricePerLiter: defaultProduct.defaultPrice,
              ppnRate: options.defaultPpnRate,
              isTaxInclusive: true,
              paymentTerm: defaultCustomer?.defaultPaymentTerm ?? "COD",
              tempoDays: defaultCustomer?.defaultTempoDays ?? 0,
            },
          ]
        : [],
    });
  }, [open, isEdit, existingDetail, options, reset]);

  const handleCustomerChange = (customerId: number) => {
    const cust = options?.customers.find((c) => c.id === customerId);
    if (!cust) return;
    const currentItems = getValues("items");
    currentItems.forEach((_, idx) => {
      setValue(`items.${idx}.paymentTerm`, cust.defaultPaymentTerm);
      setValue(`items.${idx}.tempoDays`, cust.defaultTempoDays);
    });
  };

  const handleProductChange = (index: number, productId: number) => {
    const prod = options?.products.find((p) => p.id === productId);
    if (!prod) return;
    setValue(`items.${index}.pricePerLiter`, prod.defaultPrice);
    setValue(`items.${index}.ppnRate`, prod.isTaxable ? (options?.defaultPpnRate ?? 11) : 0);
  };

  const handleAddLine = () => {
    const prod = options?.products[0];
    if (!prod) return;
    const custId = getValues("customerId");
    const cust = options?.customers.find((c) => c.id === custId);
    append({
      productId: prod.id,
      pricePerLiter: prod.defaultPrice,
      ppnRate: prod.isTaxable ? (options?.defaultPpnRate ?? 11) : 0,
      isTaxInclusive: true,
      paymentTerm: cust?.defaultPaymentTerm ?? "COD",
      tempoDays: cust?.defaultTempoDays ?? 0,
    });
  };

  const onSubmit = async (values: QuotationFormValues) => {
    const payload: UpsertQuotationPayload = {
      quotationDate: values.quotationDate,
      validUntil: values.validUntil ? values.validUntil : null,
      customerId: values.customerId,
      subject: values.subject,
      regionNote: values.regionNote,
      minOrderLiter: values.minOrderLiter,
      leadTimeDays: values.leadTimeDays,
      termsNotes: values.termsNotes || null,
      items: values.items.map((item) => ({
        ...item,
        tempoDays: item.paymentTerm === "TEMPO" ? item.tempoDays || 14 : 0,
      })),
    };

    try {
      if (isEdit && quotationId) {
        await apiFetch<QuotationDetail>(`/quotations/${quotationId}`, {
          method: "PUT",
          body: JSON.stringify(payload),
        });
        toast.success("Surat Penawaran Harga berhasil diperbarui.");
      } else {
        const created = await apiFetch<QuotationDetail>("/quotations", {
          method: "POST",
          body: JSON.stringify(payload),
        });
        toast.success(`Penawaran ${created.quotationNo} berhasil diterbitkan.`);
      }
      onSaved();
      onOpenChange(false);
    } catch (err) {
      const message =
        err instanceof ApiError ? err.message : "Gagal menyimpan surat penawaran.";
      setError("root", { message });
      toast.error(message);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92vh] overflow-y-auto rounded-2xl border-slate-200 bg-white sm:max-w-3xl">
        <DialogHeader>
          <div className="flex flex-wrap items-center justify-between gap-2 pr-6">
            <DialogTitle className="text-lg font-bold tracking-tight text-slate-900">
              {isEdit ? "Edit Penawaran Harga (SPH)" : "Buat Penawaran Harga (SPH)"}
            </DialogTitle>
            <span className="erp-num rounded-lg border border-blue-200 bg-blue-50 px-2.5 py-1 text-xs font-bold text-blue-700">
              {isEdit
                ? existingDetail?.quotationNo ?? "..."
                : options?.nextQuotationNoPreview ?? "Auto-Number"}
            </span>
          </div>
          <DialogDescription className="text-xs text-slate-500">
            Data penerima dan produk otomatis di-snapshot agar arsip surat tetap konsisten
            untuk keperluan audit.
          </DialogDescription>
        </DialogHeader>

        {errors.root && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
            {errors.root.message}
          </div>
        )}

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-5" noValidate>
          {/* Informasi Utama Surat */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-12">
            <div className="space-y-1.5 sm:col-span-6">
              <Label htmlFor="q-customer" className="text-xs font-semibold text-slate-700">
                Customer Tujuan <span className="text-rose-500">*</span>
              </Label>
              <select
                id="q-customer"
                className="h-10 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
                {...register("customerId", {
                  setValueAs: (v) => Number(v) || 0,
                  onChange: (e) => handleCustomerChange(Number(e.target.value) || 0),
                })}
              >
                <option value={0}>— Pilih Customer —</option>
                {(options?.customers ?? []).map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.code})
                  </option>
                ))}
              </select>
              {errors.customerId && (
                <p className="text-xs text-rose-600">{errors.customerId.message}</p>
              )}
            </div>

            <div className="space-y-1.5 sm:col-span-3">
              <Label htmlFor="q-date" className="text-xs font-semibold text-slate-700">
                Tanggal Surat <span className="text-rose-500">*</span>
              </Label>
              <Input
                id="q-date"
                type="date"
                className="erp-num h-10 rounded-xl border-slate-300"
                {...register("quotationDate")}
              />
              {errors.quotationDate && (
                <p className="text-xs text-rose-600">{errors.quotationDate.message}</p>
              )}
            </div>

            <div className="space-y-1.5 sm:col-span-3">
              <Label htmlFor="q-valid" className="text-xs font-semibold text-slate-700">
                Berlaku Sampai
              </Label>
              <Input
                id="q-valid"
                type="date"
                className="erp-num h-10 rounded-xl border-slate-300"
                {...register("validUntil")}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-12">
            <div className="space-y-1.5 sm:col-span-6">
              <Label htmlFor="q-subject" className="text-xs font-semibold text-slate-700">
                Perihal Surat <span className="text-rose-500">*</span>
              </Label>
              <Input
                id="q-subject"
                className="h-10 rounded-xl border-slate-300"
                {...register("subject")}
              />
              {errors.subject && (
                <p className="text-xs text-rose-600">{errors.subject.message}</p>
              )}
            </div>

            <div className="space-y-1.5 sm:col-span-6">
              <Label htmlFor="q-region" className="text-xs font-semibold text-slate-700">
                Area / Wilayah Pengiriman <span className="text-rose-500">*</span>
              </Label>
              <Input
                id="q-region"
                placeholder="wilayah Bangka / Pangkalpinang"
                className="h-10 rounded-xl border-slate-300"
                {...register("regionNote")}
              />
              {errors.regionNote && (
                <p className="text-xs text-rose-600">{errors.regionNote.message}</p>
              )}
            </div>
          </div>

          {/* Daftar Item Harga BBM */}
          <div className="space-y-3 rounded-2xl border border-slate-200/90 bg-slate-50/60 p-4">
            <div className="flex items-center justify-between gap-2">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-slate-700">
                  Rincian Penawaran Produk BBM
                </p>
                <p className="text-[11px] text-slate-500">
                  Harga otomatis terisi dari Master Produk &amp; bisa disesuaikan khusus
                  untuk mitra ini
                </p>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleAddLine}
                className="h-8 gap-1 rounded-xl border-slate-300 bg-white text-xs font-semibold"
              >
                <Plus className="h-3.5 w-3.5" />
                Tambah Item
              </Button>
            </div>

            {errors.items?.root && (
              <p className="text-xs font-medium text-rose-600">
                {errors.items.root.message}
              </p>
            )}

            <div className="space-y-3">
              {fields.map((field, index) => {
                const currentTerm = watchedItems?.[index]?.paymentTerm ?? "COD";
                return (
                  <div
                    key={field.id}
                    className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-2xs"
                  >
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
                      <div className="space-y-1 sm:col-span-4">
                        <Label className="text-[11px] font-semibold text-slate-600">
                          Produk BBM
                        </Label>
                        <select
                          className="h-9 w-full rounded-lg border border-slate-300 bg-white px-2.5 text-xs font-medium text-slate-900 focus:border-slate-900 focus:outline-none"
                          {...register(`items.${index}.productId`, {
                            setValueAs: (v) => Number(v) || 0,
                            onChange: (e) =>
                              handleProductChange(index, Number(e.target.value) || 0),
                          })}
                        >
                          {(options?.products ?? []).map((p) => (
                            <option key={p.id} value={p.id}>
                              {p.name} ({p.code})
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="space-y-1 sm:col-span-3">
                        <Label className="text-[11px] font-semibold text-slate-600">
                          Harga / Liter (Rp)
                        </Label>
                        <Input
                          type="number"
                          step="1"
                          min={1}
                          className="erp-num h-9 rounded-lg border-slate-300 text-xs"
                          {...register(`items.${index}.pricePerLiter`, {
                            setValueAs: (v) =>
                              v === "" || Number.isNaN(Number(v)) ? 0 : Number(v),
                          })}
                        />
                      </div>

                      <div className="space-y-1 sm:col-span-2">
                        <Label className="text-[11px] font-semibold text-slate-600">
                          PPN (%)
                        </Label>
                        <Input
                          type="number"
                          step="0.5"
                          min={0}
                          max={100}
                          className="erp-num h-9 rounded-lg border-slate-300 text-xs"
                          {...register(`items.${index}.ppnRate`, {
                            setValueAs: (v) =>
                              v === "" || Number.isNaN(Number(v)) ? 0 : Number(v),
                          })}
                        />
                      </div>

                      <div className="space-y-1 sm:col-span-3">
                        <Label className="text-[11px] font-semibold text-slate-600">
                          Pembayaran
                        </Label>
                        <div className="flex items-center gap-1.5">
                          <select
                            className="h-9 w-full rounded-lg border border-slate-300 bg-white px-2 text-xs font-medium text-slate-900 focus:border-slate-900 focus:outline-none"
                            {...register(`items.${index}.paymentTerm`)}
                          >
                            <option value="COD">COD</option>
                            <option value="TEMPO">TEMPO</option>
                          </select>
                          {currentTerm === "TEMPO" && (
                            <Input
                              type="number"
                              min={1}
                              max={365}
                              placeholder="14"
                              title="Hari Tempo"
                              className="erp-num h-9 w-16 shrink-0 rounded-lg border-slate-300 px-2 text-xs"
                              {...register(`items.${index}.tempoDays`, {
                                setValueAs: (v) =>
                                  v === "" || Number.isNaN(Number(v)) ? 14 : Number(v),
                              })}
                            />
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="mt-2.5 flex items-center justify-between border-t border-slate-100 pt-2">
                      <label className="inline-flex cursor-pointer items-center gap-2 text-[11px] font-medium text-slate-600">
                        <input
                          type="checkbox"
                          className="h-3.5 w-3.5 rounded border-slate-300 accent-slate-900"
                          {...register(`items.${index}.isTaxInclusive`)}
                        />
                        <span>Harga sudah termasuk PPN (Inclusive)</span>
                      </label>

                      {fields.length > 1 && (
                        <button
                          type="button"
                          onClick={() => remove(index)}
                          className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium text-rose-600 transition hover:bg-rose-50"
                        >
                          <Trash2 className="h-3 w-3" />
                          Hapus
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Syarat & Ketentuan Pengiriman */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="q-minorder" className="text-xs font-semibold text-slate-700">
                Minimal Pemesanan (Liter)
              </Label>
              <Input
                id="q-minorder"
                type="number"
                step="500"
                min={100}
                className="erp-num h-10 rounded-xl border-slate-300"
                {...register("minOrderLiter", {
                  setValueAs: (v) =>
                    v === "" || Number.isNaN(Number(v)) ? 5000 : Number(v),
                })}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="q-leadtime" className="text-xs font-semibold text-slate-700">
                Lead Time Pengiriman Setelah PO (Hari)
              </Label>
              <Input
                id="q-leadtime"
                type="number"
                min={0}
                max={60}
                className="erp-num h-10 rounded-xl border-slate-300"
                {...register("leadTimeDays", {
                  setValueAs: (v) =>
                    v === "" || Number.isNaN(Number(v)) ? 2 : Number(v),
                })}
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="q-notes" className="text-xs font-semibold text-slate-700">
              Catatan Tambahan (Opsional, tampil di surat A4)
            </Label>
            <textarea
              id="q-notes"
              rows={2}
              placeholder="Misal: Harga sewaktu-waktu dapat berubah mengikuti kebijakan Pertamina."
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/10"
              {...register("termsNotes")}
            />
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
                  : "Terbitkan Penawaran"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

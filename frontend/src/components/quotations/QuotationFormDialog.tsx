"use client";

import { useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { useFieldArray, useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { FileText, Plus, Trash2 } from "lucide-react";
import { apiFetch, ApiError } from "@/lib/api";
import { formatRupiah } from "@/lib/format";
import type {
  QuotationDetail,
  QuotationFormOptions,
  UpsertQuotationPayload,
} from "@/types/quotations";
import {
  EnterpriseDialogBody,
  EnterpriseDialogFooter,
  EnterpriseDialogHeader,
  FieldGroup,
  FormSection,
  InputWithAdornment,
  ToggleSwitch,
  enterpriseInputClass,
  enterpriseSelectClass,
  enterpriseTextareaClass,
} from "@/components/layout/FormPrimitives";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";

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
  if (!y || !m || !d) return isoDate;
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
    setValue(
      `items.${index}.ppnRate`,
      prod.isTaxable ? (options?.defaultPpnRate ?? 11) : 0
    );
  };

  const applyValidDays = (days: number) => {
    const base = getValues("quotationDate") || todayIso();
    setValue("validUntil", addDaysIso(base, days), { shouldDirty: true });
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

  const docNoBadge = isEdit
    ? existingDetail?.quotationNo ?? "..."
    : options?.nextQuotationNoPreview ?? "Auto-Number";

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        showCloseButton={false}
        className="flex max-h-[92dvh] flex-col gap-0 overflow-hidden p-0 sm:max-w-3xl 3xl:max-w-4xl"
      >
        <form
          onSubmit={handleSubmit(onSubmit)}
          className="flex min-h-0 flex-1 flex-col"
          noValidate
        >
          <EnterpriseDialogHeader
            icon={FileText}
            tone={isEdit ? "blue" : "slate"}
            title={isEdit ? "Edit Penawaran Harga (SPH)" : "Buat Penawaran Harga (SPH)"}
            subtitle="Identitas customer dan produk di-snapshot otomatis agar arsip surat resmi tetap konsisten untuk audit."
            badge={docNoBadge}
            badgeTone="blue"
          />

          <EnterpriseDialogBody>
            {errors.root && (
              <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-700">
                {errors.root.message}
              </div>
            )}

            {/* Section 1: Tujuan & Masa Berlaku */}
            <FormSection
              step={1}
              title="Tujuan Surat & Masa Berlaku"
              description="Atur penerima penawaran, perihal resmi, dan masa berlaku harga"
              actions={
                <div className="flex flex-wrap items-center gap-1">
                  {[
                    { label: "+7 Hr", days: 7 },
                    { label: "+14 Hr", days: 14 },
                    { label: "+30 Hr", days: 30 },
                  ].map((preset) => (
                    <button
                      key={preset.label}
                      type="button"
                      onClick={() => applyValidDays(preset.days)}
                      className="rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-[10.5px] font-semibold text-slate-600 transition hover:border-slate-300 hover:bg-slate-100 hover:text-slate-900"
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
              }
            >
              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-12">
                <FieldGroup
                  htmlFor="q-customer"
                  label="Customer Tujuan"
                  required
                  error={errors.customerId?.message}
                  className="sm:col-span-6"
                >
                  <select
                    id="q-customer"
                    className={enterpriseSelectClass}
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
                </FieldGroup>

                <FieldGroup
                  htmlFor="q-date"
                  label="Tanggal Surat"
                  required
                  error={errors.quotationDate?.message}
                  className="sm:col-span-3"
                >
                  <input
                    id="q-date"
                    type="date"
                    className={`${enterpriseInputClass} erp-num`}
                    {...register("quotationDate")}
                  />
                </FieldGroup>

                <FieldGroup
                  htmlFor="q-valid"
                  label="Berlaku Sampai"
                  className="sm:col-span-3"
                >
                  <input
                    id="q-valid"
                    type="date"
                    className={`${enterpriseInputClass} erp-num`}
                    {...register("validUntil")}
                  />
                </FieldGroup>
              </div>

              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-12">
                <FieldGroup
                  htmlFor="q-subject"
                  label="Perihal Surat"
                  required
                  error={errors.subject?.message}
                  className="sm:col-span-6"
                >
                  <input
                    id="q-subject"
                    className={enterpriseInputClass}
                    {...register("subject")}
                  />
                </FieldGroup>

                <FieldGroup
                  htmlFor="q-region"
                  label="Area / Wilayah Pengiriman"
                  required
                  error={errors.regionNote?.message}
                  className="sm:col-span-6"
                >
                  <input
                    id="q-region"
                    placeholder="wilayah Bangka / Pangkalpinang"
                    className={enterpriseInputClass}
                    {...register("regionNote")}
                  />
                </FieldGroup>
              </div>
            </FormSection>

            {/* Section 2: Rincian Harga Produk BBM */}
            <FormSection
              step={2}
              title="Rincian Penawaran Produk BBM"
              description="Harga otomatis terisi dari Master Produk dan dapat disesuaikan khusus untuk mitra ini"
              actions={
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleAddLine}
                  className="h-8 gap-1 rounded-xl border-slate-300 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Tambah Item
                </Button>
              }
            >
              {errors.items?.root && (
                <p className="text-xs font-medium text-rose-600">
                  {errors.items.root.message}
                </p>
              )}

              <div className="space-y-3">
                {fields.map((field, index) => {
                  const row = watchedItems?.[index];
                  const currentTerm = row?.paymentTerm ?? "COD";
                  const isInclusive = Boolean(row?.isTaxInclusive);
                  const price = Number(row?.pricePerLiter) || 0;
                  const rate = Number(row?.ppnRate) || 0;
                  const estDpp = isInclusive
                    ? Math.round(price / (1 + rate / 100))
                    : price;
                  const estFinal = isInclusive
                    ? price
                    : Math.round(price * (1 + rate / 100));
                  const rowErr = errors.items?.[index];

                  return (
                    <div
                      key={field.id}
                      className="rounded-xl border border-slate-200/90 bg-slate-50/55 p-3.5"
                    >
                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
                        <FieldGroup
                          label="Produk BBM"
                          error={rowErr?.productId?.message}
                          className="sm:col-span-5"
                        >
                          <select
                            className={`${enterpriseSelectClass} h-9 text-xs`}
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
                        </FieldGroup>

                        <FieldGroup
                          label="Harga / Liter"
                          error={rowErr?.pricePerLiter?.message}
                          className="sm:col-span-4"
                        >
                          <InputWithAdornment prefix="Rp">
                            <input
                              type="number"
                              step="1"
                              min={1}
                              className="erp-num h-full w-full bg-transparent px-2.5 text-xs font-bold text-slate-900 focus:outline-none"
                              {...register(`items.${index}.pricePerLiter`, {
                                setValueAs: (v) =>
                                  v === "" || Number.isNaN(Number(v)) ? 0 : Number(v),
                              })}
                            />
                          </InputWithAdornment>
                        </FieldGroup>

                        <FieldGroup
                          label="Tarif PPN"
                          error={rowErr?.ppnRate?.message}
                          className="sm:col-span-3"
                        >
                          <InputWithAdornment suffix="%">
                            <input
                              type="number"
                              step="0.5"
                              min={0}
                              max={100}
                              className="erp-num h-full w-full bg-transparent px-2.5 text-xs font-bold text-slate-900 focus:outline-none"
                              {...register(`items.${index}.ppnRate`, {
                                setValueAs: (v) =>
                                  v === "" || Number.isNaN(Number(v)) ? 0 : Number(v),
                              })}
                            />
                          </InputWithAdornment>
                        </FieldGroup>
                      </div>

                      <div className="mt-3 grid grid-cols-1 items-end gap-3 sm:grid-cols-12">
                        {/* Segmented COD / TEMPO + Hari */}
                        <div className="space-y-1.5 sm:col-span-6">
                          <span className="block text-[11px] font-semibold text-slate-600">
                            Termin Pembayaran
                          </span>
                          <div className="flex flex-wrap items-center gap-2">
                            <div className="inline-flex rounded-xl border border-slate-200 bg-white p-0.5 text-xs font-bold">
                              {(["COD", "TEMPO"] as const).map((term) => (
                                <button
                                  key={term}
                                  type="button"
                                  onClick={() => {
                                    setValue(`items.${index}.paymentTerm`, term, {
                                      shouldDirty: true,
                                    });
                                    if (term === "TEMPO" && (row?.tempoDays ?? 0) <= 0) {
                                      setValue(`items.${index}.tempoDays`, 14, {
                                        shouldDirty: true,
                                      });
                                    }
                                    if (term === "COD") {
                                      setValue(`items.${index}.tempoDays`, 0, {
                                        shouldDirty: true,
                                      });
                                    }
                                  }}
                                  className={`rounded-lg px-3 py-1.5 text-[11px] transition ${
                                    currentTerm === term
                                      ? "bg-slate-900 text-white shadow-2xs"
                                      : "text-slate-600 hover:text-slate-900"
                                  }`}
                                >
                                  {term}
                                </button>
                              ))}
                            </div>

                            {currentTerm === "TEMPO" && (
                              <div className="w-28">
                                <InputWithAdornment suffix="Hr">
                                  <input
                                    type="number"
                                    min={1}
                                    max={365}
                                    placeholder="14"
                                    aria-label="Hari Tempo"
                                    className="erp-num h-full w-full bg-transparent px-2 text-xs font-bold text-slate-900 focus:outline-none"
                                    {...register(`items.${index}.tempoDays`, {
                                      setValueAs: (v) =>
                                        v === "" || Number.isNaN(Number(v))
                                          ? 14
                                          : Number(v),
                                    })}
                                  />
                                </InputWithAdornment>
                              </div>
                            )}
                          </div>
                        </div>

                        {/* Switch Tax Inclusive */}
                        <div className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-3 py-2 sm:col-span-6">
                          <div className="min-w-0">
                            <p className="text-[11px] font-bold text-slate-800">
                              Harga Termasuk PPN
                            </p>
                            <p className="text-[10px] text-slate-500">
                              {isInclusive
                                ? "Mode Inclusive (sudah PPN)"
                                : "Mode Exclusive (belum PPN)"}
                            </p>
                          </div>
                          <ToggleSwitch
                            checked={isInclusive}
                            tone="blue"
                            ariaLabel="Harga termasuk PPN"
                            onChange={(next) =>
                              setValue(`items.${index}.isTaxInclusive`, next, {
                                shouldDirty: true,
                              })
                            }
                          />
                        </div>
                      </div>

                      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-200/70 pt-2 text-[11px]">
                        <span className="erp-num text-slate-500">
                          Est. DPP:{" "}
                          <strong className="text-slate-800">
                            {formatRupiah(estDpp)}/L
                          </strong>{" "}
                          &middot; Final Incl. PPN:{" "}
                          <strong className="text-blue-700">
                            {formatRupiah(estFinal)}/L
                          </strong>
                        </span>

                        {fields.length > 1 && (
                          <button
                            type="button"
                            onClick={() => remove(index)}
                            className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold text-rose-600 transition hover:bg-rose-50"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            Hapus
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </FormSection>

            {/* Section 3: Syarat & Ketentuan */}
            <FormSection
              step={3}
              title="Syarat & Ketentuan Pengiriman"
              description="Ditampilkan otomatis pada daftar syarat & ketentuan di surat penawaran A4"
            >
              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                <FieldGroup
                  htmlFor="q-minorder"
                  label="Minimal Pemesanan"
                  error={errors.minOrderLiter?.message}
                >
                  <InputWithAdornment suffix="Liter">
                    <input
                      id="q-minorder"
                      type="number"
                      step="500"
                      min={100}
                      className="erp-num h-full w-full bg-transparent px-3 text-sm font-bold text-slate-900 focus:outline-none"
                      {...register("minOrderLiter", {
                        setValueAs: (v) =>
                          v === "" || Number.isNaN(Number(v)) ? 5000 : Number(v),
                      })}
                    />
                  </InputWithAdornment>
                </FieldGroup>

                <FieldGroup
                  htmlFor="q-leadtime"
                  label="Lead Time Setelah PO Diterima"
                  error={errors.leadTimeDays?.message}
                >
                  <InputWithAdornment suffix="Hari Kerja">
                    <input
                      id="q-leadtime"
                      type="number"
                      min={0}
                      max={60}
                      className="erp-num h-full w-full bg-transparent px-3 text-sm font-bold text-slate-900 focus:outline-none"
                      {...register("leadTimeDays", {
                        setValueAs: (v) =>
                          v === "" || Number.isNaN(Number(v)) ? 2 : Number(v),
                      })}
                    />
                  </InputWithAdornment>
                </FieldGroup>
              </div>

              <FieldGroup
                htmlFor="q-notes"
                label="Catatan Tambahan (Opsional)"
                hint="Tampil di poin terakhir Syarat & Ketentuan cetakan A4"
              >
                <textarea
                  id="q-notes"
                  rows={2}
                  placeholder="Misal: Harga sewaktu-waktu dapat berubah mengikuti kebijakan Pertamina."
                  className={enterpriseTextareaClass}
                  {...register("termsNotes")}
                />
              </FieldGroup>
            </FormSection>
          </EnterpriseDialogBody>

          <EnterpriseDialogFooter
            leftSlot={
              <span className="erp-num">
                <strong className="text-slate-800">{fields.length}</strong> item produk
                BBM ditawarkan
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
                  : "Terbitkan Penawaran"}
            </Button>
          </EnterpriseDialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

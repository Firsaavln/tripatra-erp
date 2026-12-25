"use client";

import { useEffect, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { useFieldArray, useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import {
  CheckCheck,
  CheckSquare,
  Plus,
  Receipt,
  Square,
  Trash2,
  Truck,
} from "lucide-react";
import { apiFetch, ApiError } from "@/lib/api";
import { formatDateId, formatLiter, formatRupiah } from "@/lib/format";
import type {
  InvoiceDetail,
  InvoiceFormOptions,
  UnbilledDeliveryOrderOption,
  UpsertInvoicePayload,
} from "@/types/invoices";
import {
  EnterpriseDialogBody,
  EnterpriseDialogFooter,
  EnterpriseDialogHeader,
  FieldGroup,
  FormSection,
  InputWithAdornment,
  SegmentedControl,
  enterpriseInputClass,
  enterpriseSelectClass,
} from "@/components/layout/FormPrimitives";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";

const lineSchema = z.object({
  deliveryOrderId: z.number().int().nullable(),
  productId: z.number().int().min(1, "Pilih produk BBM."),
  descriptionSnapshot: z.string().trim().min(2, "Deskripsi wajib diisi.").max(250),
  qtyLiter: z.number().min(0.01, "Volume harus > 0."),
  inputPrice: z.number().min(0.01, "Harga harus > 0."),
});

const invoiceSchema = z.object({
  invoiceDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Tanggal invoice wajib diisi."),
  dueDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Jatuh tempo wajib diisi."),
  customerId: z.number().int().min(1, "Pilih customer tujuan."),
  quotationId: z.number().int().nullable(),
  poNo: z.string().trim().max(80),
  paymentMethod: z.string().trim().min(2, "Metode pembayaran wajib diisi.").max(120),
  taxMode: z.enum(["inclusive", "exclusive"]),
  ppnRate: z.number().min(0).max(100),
  notes: z.string().trim().max(1000),
  items: z.array(lineSchema).min(1, "Minimal harus ada 1 item tagihan."),
});

type InvoiceFormValues = z.infer<typeof invoiceSchema>;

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

export function InvoiceFormDialog({
  open,
  onOpenChange,
  invoiceId,
  onSaved,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  invoiceId: number | null;
  onSaved: () => void;
}) {
  const isEdit = Boolean(invoiceId);

  const {
    register,
    control,
    handleSubmit,
    reset,
    setValue,
    getValues,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<InvoiceFormValues>({
    resolver: zodResolver(invoiceSchema),
    defaultValues: {
      invoiceDate: todayIso(),
      dueDate: todayIso(),
      customerId: 0,
      quotationId: null,
      poNo: "",
      paymentMethod: "Cash On Delivery / Transfer Via Bank",
      taxMode: "inclusive",
      ppnRate: 11,
      notes: "",
      items: [],
    },
  });

  const { fields, append, remove, replace } = useFieldArray({
    control,
    name: "items",
  });

  const watchedDate = useWatch({ control, name: "invoiceDate" });
  const watchedCustomerId = useWatch({ control, name: "customerId" });
  const watchedTaxMode = useWatch({ control, name: "taxMode" });
  const watchedPpnRate = useWatch({ control, name: "ppnRate" }) ?? 11;
  const watchedItems = useWatch({ control, name: "items" });

  const { data: options } = useQuery({
    queryKey: ["invoice-form-options", watchedDate, invoiceId],
    queryFn: () => {
      const qs = new URLSearchParams({ invoiceDate: watchedDate || todayIso() });
      if (invoiceId) qs.set("excludeInvoiceId", String(invoiceId));
      return apiFetch<InvoiceFormOptions>(`/invoices/form-options?${qs.toString()}`);
    },
    enabled: open,
  });

  const { data: existingDetail } = useQuery({
    queryKey: ["invoice-detail", invoiceId],
    queryFn: () => apiFetch<InvoiceDetail>(`/invoices/${invoiceId}`),
    enabled: open && Boolean(invoiceId),
  });

  useEffect(() => {
    if (!open || !options) return;

    if (isEdit) {
      if (!existingDetail) return;
      reset({
        invoiceDate: existingDetail.invoiceDate,
        dueDate: existingDetail.dueDate,
        customerId: existingDetail.customerId,
        quotationId: existingDetail.quotationId,
        poNo: existingDetail.poNo ?? "",
        paymentMethod: existingDetail.paymentMethod,
        taxMode: existingDetail.taxMode,
        ppnRate: existingDetail.ppnRate,
        notes: existingDetail.notes ?? "",
        items: existingDetail.items.map((item) => ({
          deliveryOrderId: item.deliveryOrderId,
          productId: item.productId,
          descriptionSnapshot: item.descriptionSnapshot,
          qtyLiter: item.qtyLiter,
          inputPrice: item.inputPricePreview,
        })),
      });
      return;
    }

    const today = todayIso();
    const firstCust = options.customers[0];
    const firstProd =
      options.products.find((p) => p.code === "SOLAR-IND") ?? options.products[0];
    const tempoDays =
      firstCust?.defaultPaymentTerm === "TEMPO" ? firstCust.defaultTempoDays || 14 : 0;

    reset({
      invoiceDate: today,
      dueDate: addDaysIso(today, tempoDays),
      customerId: firstCust?.id ?? 0,
      quotationId: null,
      poNo: "",
      paymentMethod:
        firstCust?.defaultPaymentTerm === "TEMPO"
          ? `Tempo ${tempoDays} Hari / Transfer Via Bank`
          : "Cash On Delivery / Transfer Via Bank",
      taxMode: "inclusive",
      ppnRate: options.defaultPpnRate,
      notes: "",
      items: firstProd
        ? [
            {
              deliveryOrderId: null,
              productId: firstProd.id,
              descriptionSnapshot: firstProd.name,
              qtyLiter: 5000,
              inputPrice: firstProd.defaultPrice,
            },
          ]
        : [],
    });
  }, [open, isEdit, existingDetail, options, reset]);

  const customerUnbilledDos = useMemo(() => {
    if (!options || !watchedCustomerId) return [];
    return options.unbilledDeliveryOrders.filter(
      (d) => d.customerId === watchedCustomerId
    );
  }, [options, watchedCustomerId]);

  const selectedDoIds = useMemo(() => {
    const set = new Set<number>();
    (watchedItems ?? []).forEach((item) => {
      if (item.deliveryOrderId) set.add(item.deliveryOrderId);
    });
    return set;
  }, [watchedItems]);

  const liveTotals = useMemo(() => {
    const items = watchedItems ?? [];
    const divisor = 1 + (Number(watchedPpnRate) || 0) / 100;

    if (watchedTaxMode === "inclusive") {
      const sumGross = items.reduce(
        (acc, it) =>
          acc + Math.round((Number(it.qtyLiter) || 0) * (Number(it.inputPrice) || 0)),
        0
      );
      const dpp = divisor > 0 ? Math.round(sumGross / divisor) : sumGross;
      const ppn = Math.max(0, sumGross - dpp);
      return { dpp, ppn, total: sumGross };
    }

    const sumDpp = items.reduce(
      (acc, it) =>
        acc + Math.round((Number(it.qtyLiter) || 0) * (Number(it.inputPrice) || 0)),
      0
    );
    const ppn = Math.round(sumDpp * ((Number(watchedPpnRate) || 0) / 100));
    return { dpp: sumDpp, ppn, total: sumDpp + ppn };
  }, [watchedItems, watchedTaxMode, watchedPpnRate]);

  const handleCustomerChange = (customerId: number) => {
    const cust = options?.customers.find((c) => c.id === customerId);
    if (!cust) return;
    const invDate = getValues("invoiceDate") || todayIso();
    const tempoDays =
      cust.defaultPaymentTerm === "TEMPO" ? cust.defaultTempoDays || 14 : 0;

    setValue("dueDate", addDaysIso(invDate, tempoDays));
    setValue(
      "paymentMethod",
      cust.defaultPaymentTerm === "TEMPO"
        ? `Tempo ${tempoDays} Hari / Transfer Via Bank`
        : "Cash On Delivery / Transfer Via Bank"
    );

    const remaining = getValues("items").filter((i) => !i.deliveryOrderId);
    if (remaining.length !== getValues("items").length) {
      replace(remaining);
    }
  };

  const applyQuickDueDays = (days: number) => {
    const invDate = getValues("invoiceDate") || todayIso();
    setValue("dueDate", addDaysIso(invDate, days), { shouldDirty: true });
    setValue(
      "paymentMethod",
      days === 0
        ? "Cash On Delivery / Transfer Via Bank"
        : `Tempo ${days} Hari / Transfer Via Bank`,
      { shouldDirty: true }
    );
  };

  const handleToggleDo = (doOpt: UnbilledDeliveryOrderOption) => {
    const current = getValues("items");
    const existingIdx = current.findIndex((i) => i.deliveryOrderId === doOpt.id);

    if (existingIdx >= 0) {
      remove(existingIdx);
      return;
    }

    const nextLine = {
      deliveryOrderId: doOpt.id,
      productId: doOpt.productId,
      descriptionSnapshot: `${doOpt.fuelTypeSnapshot} — DO ${doOpt.doNo} (${doOpt.plateNumberSnapshot})`,
      qtyLiter: doOpt.qtyLiter,
      inputPrice: doOpt.suggestedUnitPrice,
    };

    if (current.length === 1 && !current[0].deliveryOrderId && !isEdit) {
      replace([nextLine]);
    } else {
      append(nextLine);
    }

    if (!getValues("poNo") && doOpt.poNo) {
      setValue("poNo", doOpt.poNo);
    }
    if (!getValues("quotationId") && doOpt.quotationId) {
      setValue("quotationId", doOpt.quotationId);
    }
  };

  const handleSelectAllDos = () => {
    if (customerUnbilledDos.length === 0) return;
    const allLines = customerUnbilledDos.map((doOpt) => ({
      deliveryOrderId: doOpt.id,
      productId: doOpt.productId,
      descriptionSnapshot: `${doOpt.fuelTypeSnapshot} — DO ${doOpt.doNo} (${doOpt.plateNumberSnapshot})`,
      qtyLiter: doOpt.qtyLiter,
      inputPrice: doOpt.suggestedUnitPrice,
    }));
    const manualLines = getValues("items").filter(
      (i) => !i.deliveryOrderId && (isEdit || selectedDoIds.size > 0)
    );
    replace([...manualLines, ...allLines]);

    const firstWithPo = customerUnbilledDos.find((d) => d.poNo);
    if (!getValues("poNo") && firstWithPo?.poNo) {
      setValue("poNo", firstWithPo.poNo);
    }
  };

  const handleProductChange = (index: number, productId: number) => {
    const prod = options?.products.find((p) => p.id === productId);
    if (!prod) return;
    setValue(`items.${index}.inputPrice`, prod.defaultPrice);
    if (!getValues(`items.${index}.deliveryOrderId`)) {
      setValue(`items.${index}.descriptionSnapshot`, prod.name);
    }
  };

  const handleAddManualLine = () => {
    const prod = options?.products[0];
    if (!prod) return;
    append({
      deliveryOrderId: null,
      productId: prod.id,
      descriptionSnapshot: prod.name,
      qtyLiter: 1000,
      inputPrice: prod.defaultPrice,
    });
  };

  const onSubmit = async (values: InvoiceFormValues) => {
    const payload: UpsertInvoicePayload = {
      invoiceDate: values.invoiceDate,
      dueDate: values.dueDate,
      customerId: values.customerId,
      quotationId: values.quotationId,
      poNo: values.poNo ? values.poNo.toUpperCase() : null,
      paymentMethod: values.paymentMethod,
      taxMode: values.taxMode,
      ppnRate: values.ppnRate,
      notes: values.notes || null,
      items: values.items.map((item) => ({
        deliveryOrderId: item.deliveryOrderId,
        productId: item.productId,
        descriptionSnapshot: item.descriptionSnapshot,
        qtyLiter: item.qtyLiter,
        inputPrice: item.inputPrice,
      })),
    };

    try {
      if (isEdit && invoiceId) {
        await apiFetch<InvoiceDetail>(`/invoices/${invoiceId}`, {
          method: "PUT",
          body: JSON.stringify(payload),
        });
        toast.success("Invoice berhasil diperbarui.");
      } else {
        const created = await apiFetch<InvoiceDetail>("/invoices", {
          method: "POST",
          body: JSON.stringify(payload),
        });
        toast.success(`Invoice ${created.invoiceNo} berhasil diterbitkan.`);
      }
      onSaved();
      onOpenChange(false);
    } catch (err) {
      const message =
        err instanceof ApiError ? err.message : "Gagal menyimpan invoice.";
      setError("root", { message });
      toast.error(message);
    }
  };

  const docNoBadge = isEdit
    ? existingDetail?.invoiceNo ?? "..."
    : options?.nextInvoiceNoPreview ?? "Auto-Number";

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        showCloseButton={false}
        className="flex max-h-[92dvh] flex-col gap-0 overflow-hidden p-0 sm:max-w-4xl 3xl:max-w-5xl"
      >
        <form
          onSubmit={handleSubmit(onSubmit)}
          className="flex min-h-0 flex-1 flex-col"
          noValidate
        >
          <EnterpriseDialogHeader
            icon={Receipt}
            tone={isEdit ? "blue" : "slate"}
            title={isEdit ? "Edit Invoice Tagihan" : "Terbitkan Invoice Baru"}
            subtitle="Tarik satu atau beberapa Delivery Order belum ditagih, lalu hitung DPP, PPN 11%, dan Terbilang otomatis."
            badge={docNoBadge}
            badgeTone="blue"
          />

          <EnterpriseDialogBody>
            {errors.root && (
              <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-700">
                {errors.root.message}
              </div>
            )}

            {/* Section 1: Customer & Jadwal Tagihan */}
            <FormSection
              step={1}
              title="Customer & Jadwal Jatuh Tempo"
              description="Tanggal jatuh tempo otomatis menyesuaikan termin default customer"
              actions={
                <div className="flex flex-wrap items-center gap-1">
                  {[
                    { label: "COD", days: 0 },
                    { label: "+7 Hr", days: 7 },
                    { label: "+14 Hr", days: 14 },
                    { label: "+30 Hr", days: 30 },
                  ].map((preset) => (
                    <button
                      key={preset.label}
                      type="button"
                      onClick={() => applyQuickDueDays(preset.days)}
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
                  htmlFor="inv-cust"
                  label="Customer Tertagih"
                  required
                  error={errors.customerId?.message}
                  className="sm:col-span-6"
                >
                  <select
                    id="inv-cust"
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
                  htmlFor="inv-date"
                  label="Tanggal Invoice"
                  required
                  error={errors.invoiceDate?.message}
                  className="sm:col-span-3"
                >
                  <input
                    id="inv-date"
                    type="date"
                    className={`${enterpriseInputClass} erp-num`}
                    {...register("invoiceDate")}
                  />
                </FieldGroup>

                <FieldGroup
                  htmlFor="inv-due"
                  label="Jatuh Tempo"
                  required
                  error={errors.dueDate?.message}
                  className="sm:col-span-3"
                >
                  <input
                    id="inv-due"
                    type="date"
                    className={`${enterpriseInputClass} erp-num`}
                    {...register("dueDate")}
                  />
                </FieldGroup>
              </div>
            </FormSection>

            {/* Section 2: Skema Pajak & Referensi */}
            <FormSection
              step={2}
              title="Skema Pajak (PPN) & Referensi"
              description="Pilih apakah harga per liter sudah termasuk PPN atau belum"
            >
              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-12">
                <div className="space-y-1.5 sm:col-span-8">
                  <span className="block text-xs font-semibold text-slate-700">
                    Mode Perhitungan Pajak
                  </span>
                  <SegmentedControl
                    value={watchedTaxMode ?? "inclusive"}
                    onChange={(next) =>
                      setValue("taxMode", next, { shouldDirty: true })
                    }
                    options={[
                      {
                        value: "inclusive",
                        label: "Harga Termasuk PPN (Inclusive)",
                        description: "DPP dihitung mundur dari harga kontrak",
                      },
                      {
                        value: "exclusive",
                        label: "Harga Belum PPN (Exclusive)",
                        description: "PPN ditambahkan di atas harga DPP",
                      },
                    ]}
                  />
                </div>

                <FieldGroup
                  htmlFor="inv-ppn"
                  label="Tarif PPN"
                  error={errors.ppnRate?.message}
                  className="sm:col-span-4"
                >
                  <InputWithAdornment suffix="%">
                    <input
                      id="inv-ppn"
                      type="number"
                      step="0.5"
                      min={0}
                      max={100}
                      className="erp-num h-full w-full bg-transparent px-3 text-sm font-bold text-slate-900 focus:outline-none"
                      {...register("ppnRate", {
                        setValueAs: (v) =>
                          v === "" || Number.isNaN(Number(v)) ? 0 : Number(v),
                      })}
                    />
                  </InputWithAdornment>
                </FieldGroup>
              </div>

              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-12">
                <FieldGroup
                  htmlFor="inv-po"
                  label="No. PO Customer"
                  className="sm:col-span-4"
                >
                  <input
                    id="inv-po"
                    placeholder="PO-2026-001"
                    className={`${enterpriseInputClass} erp-num uppercase`}
                    {...register("poNo")}
                  />
                </FieldGroup>

                <FieldGroup
                  htmlFor="inv-method"
                  label="Metode Pembayaran"
                  required
                  error={errors.paymentMethod?.message}
                  className="sm:col-span-8"
                >
                  <input
                    id="inv-method"
                    className={enterpriseInputClass}
                    {...register("paymentMethod")}
                  />
                </FieldGroup>
              </div>
            </FormSection>

            {/* Section 3: Tarik Multi-DO & Rincian Item */}
            <FormSection
              step={3}
              title="Rincian Item & Tarik Multi-DO"
              description={`Harga satuan mengikuti mode ${
                watchedTaxMode === "inclusive" ? "Termasuk PPN" : "Belum PPN"
              }`}
              actions={
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleAddManualLine}
                  className="h-8 gap-1 rounded-xl border-slate-300 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Item Manual
                </Button>
              }
            >
              {/* Panel Tarik DO Belum Ditagih */}
              {customerUnbilledDos.length > 0 && (
                <div className="rounded-xl border border-blue-200/90 bg-blue-50/50 p-3.5">
                  <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold text-blue-900">
                      <Truck className="h-4 w-4 text-blue-600" />
                      DO Belum Ditagih ({customerUnbilledDos.length} tersedia)
                    </span>
                    <button
                      type="button"
                      onClick={handleSelectAllDos}
                      className="inline-flex items-center gap-1 rounded-lg bg-white px-2.5 py-1 text-[11px] font-semibold text-blue-700 ring-1 ring-inset ring-blue-200 transition hover:bg-blue-50"
                    >
                      <CheckCheck className="h-3.5 w-3.5" />
                      Tarik Semua DO
                    </button>
                  </div>

                  <div className="erp-scroll grid max-h-44 grid-cols-1 gap-2 overflow-y-auto pr-1 sm:grid-cols-2">
                    {customerUnbilledDos.map((doOpt) => {
                      const checked = selectedDoIds.has(doOpt.id);
                      return (
                        <button
                          key={doOpt.id}
                          type="button"
                          onClick={() => handleToggleDo(doOpt)}
                          className={`flex items-start gap-2.5 rounded-xl border p-2.5 text-left transition ${
                            checked
                              ? "border-blue-600 bg-white ring-2 ring-blue-500/15"
                              : "border-slate-200/90 bg-white/85 hover:border-blue-300"
                          }`}
                        >
                          {checked ? (
                            <CheckSquare className="mt-0.5 h-4 w-4 shrink-0 text-blue-600" />
                          ) : (
                            <Square className="mt-0.5 h-4 w-4 shrink-0 text-slate-300" />
                          )}
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center justify-between gap-2">
                              <span className="erp-num truncate text-xs font-bold text-slate-900">
                                {doOpt.doNo}
                              </span>
                              <span
                                className={`shrink-0 rounded px-1.5 py-0.5 text-[9px] font-bold uppercase ${
                                  doOpt.status === "delivered"
                                    ? "bg-emerald-50 text-emerald-700"
                                    : "bg-amber-50 text-amber-700"
                                }`}
                              >
                                {doOpt.status === "delivered" ? "Diterima" : "Dikirim"}
                              </span>
                            </div>
                            <p className="mt-0.5 text-[11px] text-slate-600">
                              {formatDateId(doOpt.sentDate)} &middot;{" "}
                              <strong className="erp-num text-slate-800">
                                {formatLiter(doOpt.qtyLiter)}
                              </strong>{" "}
                              &middot; {doOpt.plateNumberSnapshot}
                            </p>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {errors.items?.root && (
                <p className="text-xs font-medium text-rose-600">
                  {errors.items.root.message}
                </p>
              )}

              {/* Daftar Baris Item */}
              <div className="space-y-3">
                {fields.map((field, index) => {
                  const lineVal = watchedItems?.[index];
                  const lineTotal = Math.round(
                    (Number(lineVal?.qtyLiter) || 0) * (Number(lineVal?.inputPrice) || 0)
                  );
                  const lineErr = errors.items?.[index];

                  return (
                    <div
                      key={field.id}
                      className="rounded-xl border border-slate-200/90 bg-slate-50/50 p-3.5"
                    >
                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
                        <FieldGroup
                          label="Produk BBM"
                          className="sm:col-span-3"
                          error={lineErr?.productId?.message}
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
                                {p.name}
                              </option>
                            ))}
                          </select>
                        </FieldGroup>

                        <FieldGroup
                          label="Keterangan di Faktur"
                          className="sm:col-span-4"
                          error={lineErr?.descriptionSnapshot?.message}
                        >
                          <input
                            className={`${enterpriseInputClass} h-9 text-xs`}
                            {...register(`items.${index}.descriptionSnapshot`)}
                          />
                        </FieldGroup>

                        <FieldGroup
                          label="Volume"
                          className="sm:col-span-2"
                          error={lineErr?.qtyLiter?.message}
                        >
                          <InputWithAdornment suffix="L">
                            <input
                              type="number"
                              step="1"
                              min={0.01}
                              className="erp-num h-full w-full bg-transparent px-2.5 text-xs font-bold text-slate-900 focus:outline-none"
                              {...register(`items.${index}.qtyLiter`, {
                                setValueAs: (v) =>
                                  v === "" || Number.isNaN(Number(v)) ? 0 : Number(v),
                              })}
                            />
                          </InputWithAdornment>
                        </FieldGroup>

                        <FieldGroup
                          label="Harga / Liter"
                          className="sm:col-span-3"
                          error={lineErr?.inputPrice?.message}
                        >
                          <InputWithAdornment prefix="Rp">
                            <input
                              type="number"
                              step="1"
                              min={0.01}
                              className="erp-num h-full w-full bg-transparent px-2.5 text-xs font-bold text-slate-900 focus:outline-none"
                              {...register(`items.${index}.inputPrice`, {
                                setValueAs: (v) =>
                                  v === "" || Number.isNaN(Number(v)) ? 0 : Number(v),
                              })}
                            />
                          </InputWithAdornment>
                        </FieldGroup>
                      </div>

                      <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 border-t border-slate-200/70 pt-2 text-[11px]">
                        <div className="flex items-center gap-2">
                          <span className="erp-num text-slate-500">
                            Subtotal Baris:{" "}
                            <strong className="text-slate-900">
                              {formatRupiah(lineTotal)}
                            </strong>
                          </span>
                          {lineVal?.deliveryOrderId ? (
                            <span className="rounded-md bg-blue-50 px-1.5 py-0.5 text-[10px] font-bold text-blue-700 ring-1 ring-inset ring-blue-200/80">
                              Terhubung DO
                            </span>
                          ) : null}
                        </div>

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

              <FieldGroup htmlFor="inv-notes" label="Catatan Faktur (Opsional)">
                <input
                  id="inv-notes"
                  placeholder="Misal: Harap cantumkan nomor invoice pada berita transfer."
                  className={enterpriseInputClass}
                  {...register("notes")}
                />
              </FieldGroup>
            </FormSection>
          </EnterpriseDialogBody>

          {/* Sticky Footer dengan Live Grand Total */}
          <EnterpriseDialogFooter
            leftSlot={
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                <div>
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                    DPP:{" "}
                  </span>
                  <strong className="erp-num text-xs text-slate-700">
                    {formatRupiah(liveTotals.dpp)}
                  </strong>
                </div>
                <div>
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                    PPN {watchedPpnRate}%:{" "}
                  </span>
                  <strong className="erp-num text-xs text-slate-700">
                    {formatRupiah(liveTotals.ppn)}
                  </strong>
                </div>
                <div className="rounded-lg bg-slate-900 px-2.5 py-1 text-white">
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-300">
                    Total:{" "}
                  </span>
                  <strong className="erp-num text-xs font-extrabold">
                    {formatRupiah(liveTotals.total)}
                  </strong>
                </div>
              </div>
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
                  : "Terbitkan Invoice"}
            </Button>
          </EnterpriseDialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

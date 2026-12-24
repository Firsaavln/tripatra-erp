"use client";

import { useEffect, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { useFieldArray, useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { CheckSquare, Plus, Square, Trash2, Truck } from "lucide-react";
import { apiFetch, ApiError } from "@/lib/api";
import { formatDateId, formatLiter, formatRupiah } from "@/lib/format";
import type {
  InvoiceDetail,
  InvoiceFormOptions,
  UnbilledDeliveryOrderOption,
  UpsertInvoicePayload,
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

const lineSchema = z.object({
  deliveryOrderId: z.number().int().nullable(),
  productId: z.number().int().min(1, "Pilih produk BBM."),
  descriptionSnapshot: z.string().trim().min(2, "Deskripsi wajib diisi.").max(250),
  qtyLiter: z.number().min(0.01, "Volume > 0."),
  inputPrice: z.number().min(0, "Harga >= 0."),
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

  // DO belum ditagih milik customer yang sedang dipilih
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

  // Kalkulasi Live DPP, PPN, & Total (selaras dengan InvoiceCalculationService)
  const liveTotals = useMemo(() => {
    const items = watchedItems ?? [];
    const divisor = 1 + (Number(watchedPpnRate) || 0) / 100;

    if (watchedTaxMode === "inclusive") {
      const sumGross = items.reduce(
        (acc, it) => acc + Math.round((Number(it.qtyLiter) || 0) * (Number(it.inputPrice) || 0)),
        0
      );
      const dpp = divisor > 0 ? Math.round(sumGross / divisor) : sumGross;
      const ppn = Math.max(0, sumGross - dpp);
      return { dpp, ppn, total: sumGross };
    }

    const sumDpp = items.reduce(
      (acc, it) => acc + Math.round((Number(it.qtyLiter) || 0) * (Number(it.inputPrice) || 0)),
      0
    );
    const ppn = Math.round(sumDpp * ((Number(watchedPpnRate) || 0) / 100));
    return { dpp: sumDpp, ppn, total: sumDpp + ppn };
  }, [watchedItems, watchedTaxMode, watchedPpnRate]);

  const handleCustomerChange = (customerId: number) => {
    const cust = options?.customers.find((c) => c.id === customerId);
    if (!cust) return;
    const invDate = getValues("invoiceDate") || todayIso();
    const tempoDays = cust.defaultPaymentTerm === "TEMPO" ? cust.defaultTempoDays || 14 : 0;

    setValue("dueDate", addDaysIso(invDate, tempoDays));
    setValue(
      "paymentMethod",
      cust.defaultPaymentTerm === "TEMPO"
        ? `Tempo ${tempoDays} Hari / Transfer Via Bank`
        : "Cash On Delivery / Transfer Via Bank"
    );

    // Bersihkan item yang sebelumnya terikat ke DO milik customer lain
    const remaining = getValues("items").filter((i) => !i.deliveryOrderId);
    if (remaining.length !== getValues("items").length) {
      replace(remaining);
    }
  };

  const handleToggleDo = (doOpt: UnbilledDeliveryOrderOption) => {
    const current = getValues("items");
    const existingIdx = current.findIndex((i) => i.deliveryOrderId === doOpt.id);

    if (existingIdx >= 0) {
      remove(existingIdx);
      return;
    }

    // Jika baris awal masih placeholder manual tanpa DO (1 baris default), gantikan agar rapi
    const nextLine = {
      deliveryOrderId: doOpt.id,
      productId: doOpt.productId,
      descriptionSnapshot: `${doOpt.fuelTypeSnapshot} — DO ${doOpt.doNo} (${doOpt.plateNumberSnapshot})`,
      qtyLiter: doOpt.qtyLiter,
      inputPrice: doOpt.suggestedUnitPrice,
    };

    if (
      current.length === 1 &&
      !current[0].deliveryOrderId &&
      !isEdit
    ) {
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

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92vh] overflow-y-auto rounded-2xl border-slate-200 bg-white sm:max-w-4xl">
        <DialogHeader>
          <div className="flex flex-wrap items-center justify-between gap-2 pr-6">
            <DialogTitle className="text-lg font-bold tracking-tight text-slate-900">
              {isEdit ? "Edit Invoice Tagihan" : "Terbitkan Invoice Baru"}
            </DialogTitle>
            <span className="erp-num rounded-lg border border-blue-200 bg-blue-50 px-2.5 py-1 text-xs font-bold text-blue-700">
              {isEdit
                ? existingDetail?.invoiceNo ?? "..."
                : options?.nextInvoiceNoPreview ?? "Auto-Number"}
            </span>
          </div>
          <DialogDescription className="text-xs text-slate-500">
            Tarik satu atau beberapa Delivery Order yang belum ditagih, lalu hitung DPP,
            PPN 11%, dan Terbilang secara otomatis.
          </DialogDescription>
        </DialogHeader>

        {errors.root && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
            {errors.root.message}
          </div>
        )}

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-5" noValidate>
          {/* Customer, Tanggal & Jatuh Tempo */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-12">
            <div className="space-y-1.5 sm:col-span-6">
              <Label htmlFor="inv-cust" className="text-xs font-semibold text-slate-700">
                Customer Tertagih <span className="text-rose-500">*</span>
              </Label>
              <select
                id="inv-cust"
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
              <Label htmlFor="inv-date" className="text-xs font-semibold text-slate-700">
                Tanggal Invoice <span className="text-rose-500">*</span>
              </Label>
              <Input
                id="inv-date"
                type="date"
                className="erp-num h-10 rounded-xl border-slate-300"
                {...register("invoiceDate")}
              />
            </div>

            <div className="space-y-1.5 sm:col-span-3">
              <Label htmlFor="inv-due" className="text-xs font-semibold text-slate-700">
                Jatuh Tempo <span className="text-rose-500">*</span>
              </Label>
              <Input
                id="inv-due"
                type="date"
                className="erp-num h-10 rounded-xl border-slate-300"
                {...register("dueDate")}
              />
            </div>
          </div>

          {/* PO, Metode Pembayaran & Pajak */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-12">
            <div className="space-y-1.5 sm:col-span-3">
              <Label htmlFor="inv-po" className="text-xs font-semibold text-slate-700">
                No. PO Customer
              </Label>
              <Input
                id="inv-po"
                placeholder="PO-2026-001"
                className="erp-num h-10 rounded-xl border-slate-300 uppercase"
                {...register("poNo")}
              />
            </div>

            <div className="space-y-1.5 sm:col-span-4">
              <Label htmlFor="inv-method" className="text-xs font-semibold text-slate-700">
                Metode Pembayaran
              </Label>
              <Input
                id="inv-method"
                className="h-10 rounded-xl border-slate-300"
                {...register("paymentMethod")}
              />
            </div>

            <div className="space-y-1.5 sm:col-span-3">
              <Label htmlFor="inv-taxmode" className="text-xs font-semibold text-slate-700">
                Skema Harga Pajak
              </Label>
              <select
                id="inv-taxmode"
                className="h-10 w-full rounded-xl border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-900 focus:border-slate-900 focus:outline-none"
                {...register("taxMode")}
              >
                <option value="inclusive">Harga Termasuk PPN (Inclusive)</option>
                <option value="exclusive">Harga Belum PPN (Exclusive)</option>
              </select>
            </div>

            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="inv-ppn" className="text-xs font-semibold text-slate-700">
                PPN (%)
              </Label>
              <Input
                id="inv-ppn"
                type="number"
                step="0.5"
                min={0}
                max={100}
                className="erp-num h-10 rounded-xl border-slate-300"
                {...register("ppnRate", {
                  setValueAs: (v) =>
                    v === "" || Number.isNaN(Number(v)) ? 0 : Number(v),
                })}
              />
            </div>
          </div>

          {/* Panel Tarik Multi-DO Belum Ditagih (Khusus Customer Terpilih) */}
          {customerUnbilledDos.length > 0 && (
            <div className="rounded-2xl border border-blue-200/80 bg-blue-50/45 p-3.5">
              <div className="mb-2 flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-blue-900">
                  <Truck className="h-4 w-4 text-blue-600" />
                  Surat Jalan (DO) Belum Ditagih ({customerUnbilledDos.length} DO tersedia)
                </span>
                <span className="text-[11px] text-blue-700">
                  Klik untuk menarik ke rincian tagihan
                </span>
              </div>

              <div className="grid max-h-40 grid-cols-1 gap-2 overflow-y-auto pr-1 sm:grid-cols-2">
                {customerUnbilledDos.map((doOpt) => {
                  const checked = selectedDoIds.has(doOpt.id);
                  return (
                    <button
                      key={doOpt.id}
                      type="button"
                      onClick={() => handleToggleDo(doOpt)}
                      className={`flex items-start gap-2.5 rounded-xl border p-2.5 text-left transition ${
                        checked
                          ? "border-blue-500 bg-white ring-2 ring-blue-500/15"
                          : "border-slate-200/90 bg-white/80 hover:border-blue-300"
                      }`}
                    >
                      {checked ? (
                        <CheckSquare className="mt-0.5 h-4 w-4 shrink-0 text-blue-600" />
                      ) : (
                        <Square className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
                      )}
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="erp-num truncate text-xs font-bold text-slate-900">
                            {doOpt.doNo}
                          </span>
                          <span
                            className={`rounded px-1.5 py-0.5 text-[9px] font-bold uppercase ${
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

          {/* Daftar Baris Item Tagihan */}
          <div className="space-y-3 rounded-2xl border border-slate-200/90 bg-slate-50/60 p-4">
            <div className="flex items-center justify-between gap-2">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-slate-700">
                  Rincian Item Tagihan
                </p>
                <p className="text-[11px] text-slate-500">
                  Harga satuan mengikuti mode pajak ({watchedTaxMode === "inclusive" ? "Termasuk PPN" : "Belum PPN"})
                </p>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleAddManualLine}
                className="h-8 gap-1 rounded-xl border-slate-300 bg-white text-xs font-semibold"
              >
                <Plus className="h-3.5 w-3.5" />
                Tambah Item Manual
              </Button>
            </div>

            {errors.items?.root && (
              <p className="text-xs font-medium text-rose-600">
                {errors.items.root.message}
              </p>
            )}

            <div className="space-y-2.5">
              {fields.map((field, index) => {
                const lineVal = watchedItems?.[index];
                const lineTotal = Math.round(
                  (Number(lineVal?.qtyLiter) || 0) * (Number(lineVal?.inputPrice) || 0)
                );

                return (
                  <div
                    key={field.id}
                    className="rounded-xl border border-slate-200 bg-white p-3 shadow-2xs"
                  >
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
                      <div className="space-y-1 sm:col-span-3">
                        <Label className="text-[11px] font-semibold text-slate-600">
                          Produk
                        </Label>
                        <select
                          className="h-9 w-full rounded-lg border border-slate-300 bg-white px-2 text-xs font-medium text-slate-900 focus:border-slate-900 focus:outline-none"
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
                      </div>

                      <div className="space-y-1 sm:col-span-4">
                        <Label className="text-[11px] font-semibold text-slate-600">
                          Keterangan di Faktur
                        </Label>
                        <Input
                          className="h-9 rounded-lg border-slate-300 text-xs"
                          {...register(`items.${index}.descriptionSnapshot`)}
                        />
                      </div>

                      <div className="space-y-1 sm:col-span-2">
                        <Label className="text-[11px] font-semibold text-slate-600">
                          Volume (L)
                        </Label>
                        <Input
                          type="number"
                          step="1"
                          min={0.01}
                          className="erp-num h-9 rounded-lg border-slate-300 text-xs"
                          {...register(`items.${index}.qtyLiter`, {
                            setValueAs: (v) =>
                              v === "" || Number.isNaN(Number(v)) ? 0 : Number(v),
                          })}
                        />
                      </div>

                      <div className="space-y-1 sm:col-span-3">
                        <Label className="text-[11px] font-semibold text-slate-600">
                          Harga / L (Rp)
                        </Label>
                        <Input
                          type="number"
                          step="1"
                          min={0}
                          className="erp-num h-9 rounded-lg border-slate-300 text-xs"
                          {...register(`items.${index}.inputPrice`, {
                            setValueAs: (v) =>
                              v === "" || Number.isNaN(Number(v)) ? 0 : Number(v),
                          })}
                        />
                      </div>
                    </div>

                    <div className="mt-2 flex items-center justify-between border-t border-slate-100 pt-2 text-[11px]">
                      <span className="erp-num text-slate-500">
                        Subtotal Baris:{" "}
                        <strong className="text-slate-900">{formatRupiah(lineTotal)}</strong>
                        {lineVal?.deliveryOrderId ? (
                          <span className="ml-2 rounded bg-blue-50 px-1.5 py-0.5 text-[10px] font-semibold text-blue-700">
                            Terhubung DO
                          </span>
                        ) : null}
                      </span>

                      {fields.length > 1 && (
                        <button
                          type="button"
                          onClick={() => remove(index)}
                          className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-medium text-rose-600 hover:bg-rose-50"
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

            {/* Ringkasan Kalkulasi Pajak Live */}
            <div className="grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-white p-3.5 sm:grid-cols-3">
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                  Dasar Pengenaan Pajak (DPP)
                </p>
                <p className="erp-num mt-0.5 text-sm font-bold text-slate-900">
                  {formatRupiah(liveTotals.dpp)}
                </p>
              </div>
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                  PPN ({watchedPpnRate}%)
                </p>
                <p className="erp-num mt-0.5 text-sm font-bold text-slate-900">
                  {formatRupiah(liveTotals.ppn)}
                </p>
              </div>
              <div className="sm:text-right">
                <p className="text-[10px] font-bold uppercase tracking-wider text-blue-700">
                  Grand Total Tagihan
                </p>
                <p className="erp-num mt-0.5 text-base font-extrabold text-slate-900">
                  {formatRupiah(liveTotals.total)}
                </p>
              </div>
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="inv-notes" className="text-xs font-semibold text-slate-700">
              Catatan Faktur (Opsional)
            </Label>
            <Input
              id="inv-notes"
              placeholder="Misal: Harap cantumkan nomor invoice pada berita transfer."
              className="h-10 rounded-xl border-slate-300"
              {...register("notes")}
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
                  : "Terbitkan Invoice"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

"use client";

import { useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { AlertTriangle, FileCheck2, Gauge } from "lucide-react";
import { apiFetch, ApiError } from "@/lib/api";
import { formatLiter, formatNumber } from "@/lib/format";
import type {
  DeliveryOrderFormOptions,
  DeliveryOrderItem,
  UpsertDeliveryOrderPayload,
} from "@/types/delivery-orders";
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

const doSchema = z.object({
  sentDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Tanggal kirim wajib diisi."),
  poNo: z.string().trim().max(80),
  quotationId: z.number().int().min(0),
  customerId: z.number().int().min(1, "Pilih customer tujuan."),
  customerAddress: z.string().trim().max(1000),
  productId: z.number().int().min(1, "Pilih jenis BBM."),
  vehicleId: z.number().int().min(1, "Pilih armada tangki."),
  driverId: z.number().int().min(1, "Pilih pengemudi."),
  qtyLiter: z.number().min(1, "Volume liter harus lebih dari 0.").max(500_000),
  tankHeight: z.string().trim().max(40),
  topSeal: z.string().trim().max(60),
  bottomSeal: z.string().trim().max(60),
  paymentType: z.enum(["TUNAI", "TEMPO"]),
  notes: z.string().trim().max(1000),
});

type DoFormValues = z.infer<typeof doSchema>;

function todayIso(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
}

export function DeliveryOrderFormDialog({
  open,
  onOpenChange,
  deliveryOrder,
  onSaved,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  deliveryOrder: DeliveryOrderItem | null;
  onSaved: () => void;
}) {
  const isEdit = Boolean(deliveryOrder);

  const {
    register,
    control,
    handleSubmit,
    reset,
    setValue,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<DoFormValues>({
    resolver: zodResolver(doSchema),
    defaultValues: {
      sentDate: todayIso(),
      poNo: "",
      quotationId: 0,
      customerId: 0,
      customerAddress: "",
      productId: 0,
      vehicleId: 0,
      driverId: 0,
      qtyLiter: 5000,
      tankHeight: "",
      topSeal: "",
      bottomSeal: "",
      paymentType: "TUNAI",
      notes: "",
    },
  });

  const watchedDate = useWatch({ control, name: "sentDate" });
  const watchedVehicleId = useWatch({ control, name: "vehicleId" });
  const watchedQty = useWatch({ control, name: "qtyLiter" }) || 0;
  const watchedPayType = useWatch({ control, name: "paymentType" });

  const { data: options } = useQuery({
    queryKey: ["do-form-options", watchedDate],
    queryFn: () =>
      apiFetch<DeliveryOrderFormOptions>(
        `/delivery-orders/form-options?sentDate=${encodeURIComponent(watchedDate || todayIso())}`
      ),
    enabled: open,
  });

  useEffect(() => {
    if (!open || !options) return;

    if (deliveryOrder) {
      reset({
        sentDate: deliveryOrder.sentDate,
        poNo: deliveryOrder.poNo ?? "",
        quotationId: deliveryOrder.quotationId ?? 0,
        customerId: deliveryOrder.customerId,
        customerAddress: deliveryOrder.customerAddressSnapshot ?? "",
        productId: deliveryOrder.productId,
        vehicleId: deliveryOrder.vehicleId,
        driverId: deliveryOrder.driverId,
        qtyLiter: deliveryOrder.qtyLiter,
        tankHeight: deliveryOrder.tankHeight ?? "",
        topSeal: deliveryOrder.topSeal ?? "",
        bottomSeal: deliveryOrder.bottomSeal ?? "",
        paymentType: deliveryOrder.paymentType,
        notes: deliveryOrder.notes ?? "",
      });
      return;
    }

    const firstCust = options.customers[0];
    const firstProd =
      options.products.find((p) => p.code === "SOLAR-IND") ?? options.products[0];
    const firstVeh = options.vehicles[0];
    const firstDrv = options.drivers[0];

    reset({
      sentDate: todayIso(),
      poNo: "",
      quotationId: 0,
      customerId: firstCust?.id ?? 0,
      customerAddress: firstCust?.address ?? "",
      productId: firstProd?.id ?? 0,
      vehicleId: firstVeh?.id ?? 0,
      driverId: firstDrv?.id ?? 0,
      qtyLiter: firstVeh?.capacityLiter ?? 5000,
      tankHeight: "",
      topSeal: "",
      bottomSeal: "",
      paymentType: firstCust?.defaultPaymentTerm === "TEMPO" ? "TEMPO" : "TUNAI",
      notes: "",
    });
  }, [open, deliveryOrder, options, reset]);

  const selectedVehicle = options?.vehicles.find((v) => v.id === watchedVehicleId);
  const capacityPct =
    selectedVehicle && selectedVehicle.capacityLiter > 0
      ? Math.round((watchedQty / selectedVehicle.capacityLiter) * 100)
      : 0;
  const isOverCapacity =
    Boolean(selectedVehicle) && watchedQty > (selectedVehicle?.capacityLiter ?? 0);

  const handleQuotationChange = (quotId: number) => {
    if (!quotId || !options) return;
    const q = options.approvedQuotations.find((x) => x.id === quotId);
    if (!q) return;

    setValue("customerId", q.customerId);
    const cust = options.customers.find((c) => c.id === q.customerId);
    if (cust) {
      setValue("customerAddress", cust.address);
    }
    if (q.primaryProductId > 0) {
      setValue("productId", q.primaryProductId);
    }
    setValue("paymentType", q.primaryPaymentTerm === "TEMPO" ? "TEMPO" : "TUNAI");
  };

  const handleCustomerChange = (customerId: number) => {
    const cust = options?.customers.find((c) => c.id === customerId);
    if (!cust) return;
    setValue("customerAddress", cust.address);
    setValue("paymentType", cust.defaultPaymentTerm === "TEMPO" ? "TEMPO" : "TUNAI");
  };

  const onSubmit = async (values: DoFormValues) => {
    const payload: UpsertDeliveryOrderPayload = {
      sentDate: values.sentDate,
      poNo: values.poNo ? values.poNo.toUpperCase() : null,
      quotationId: values.quotationId > 0 ? values.quotationId : null,
      customerId: values.customerId,
      customerAddress: values.customerAddress || null,
      productId: values.productId,
      vehicleId: values.vehicleId,
      driverId: values.driverId,
      qtyLiter: values.qtyLiter,
      tankHeight: values.tankHeight || null,
      topSeal: values.topSeal ? values.topSeal.toUpperCase() : null,
      bottomSeal: values.bottomSeal ? values.bottomSeal.toUpperCase() : null,
      paymentType: values.paymentType,
      notes: values.notes || null,
    };

    try {
      if (isEdit && deliveryOrder) {
        await apiFetch<DeliveryOrderItem>(`/delivery-orders/${deliveryOrder.id}`, {
          method: "PUT",
          body: JSON.stringify(payload),
        });
        toast.success(`Surat Jalan ${deliveryOrder.doNo} berhasil diperbarui.`);
      } else {
        const created = await apiFetch<DeliveryOrderItem>("/delivery-orders", {
          method: "POST",
          body: JSON.stringify(payload),
        });
        toast.success(`Delivery Order ${created.doNo} berhasil diterbitkan.`);
      }
      onSaved();
      onOpenChange(false);
    } catch (err) {
      const message =
        err instanceof ApiError ? err.message : "Gagal menyimpan Delivery Order.";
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
              {isEdit ? "Edit Delivery Order (DO)" : "Terbitkan Delivery Order (DO)"}
            </DialogTitle>
            <span className="erp-num rounded-lg border border-blue-200 bg-blue-50 px-2.5 py-1 text-xs font-bold text-blue-700">
              {isEdit ? deliveryOrder?.doNo : options?.nextDoNoPreview ?? "Auto-Number"}
            </span>
          </div>
          <DialogDescription className="text-xs text-slate-500">
            Pilih SPH disetujui untuk pengisian otomatis, lengkapi tinggi tera &amp; nomor
            segel atas/bawah, serta jenis lembar surat jalan.
          </DialogDescription>
        </DialogHeader>

        {errors.root && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
            {errors.root.message}
          </div>
        )}

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-5" noValidate>
          {/* Referensi SPH Disetujui */}
          {(options?.approvedQuotations.length ?? 0) > 0 && (
            <div className="rounded-2xl border border-blue-200/80 bg-blue-50/50 p-3.5">
              <div className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-blue-800">
                <FileCheck2 className="h-4 w-4 text-blue-600" />
                Tarik Data dari Penawaran Harga (SPH) Disetujui
              </div>
              <select
                aria-label="Referensi SPH Disetujui"
                className="h-10 w-full rounded-xl border border-blue-200 bg-white px-3 text-xs font-medium text-slate-900 focus:border-blue-500 focus:outline-none"
                {...register("quotationId", {
                  setValueAs: (v) => Number(v) || 0,
                  onChange: (e) => handleQuotationChange(Number(e.target.value) || 0),
                })}
              >
                <option value={0}>— Tanpa Referensi SPH (Input Manual) —</option>
                {(options?.approvedQuotations ?? []).map((q) => (
                  <option key={q.id} value={q.id}>
                    {q.quotationNo} — {q.customerName} ({q.primaryPaymentTerm})
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Pilihan Lembar Putih (Tunai) vs Merah (Tempo) */}
          <div className="space-y-2">
            <Label className="text-xs font-semibold text-slate-700">
              Jenis Lembar Surat Jalan <span className="text-rose-500">*</span>
            </Label>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => setValue("paymentType", "TUNAI")}
                className={`flex items-center justify-between rounded-xl border p-3.5 text-left transition ${
                  watchedPayType === "TUNAI"
                    ? "border-sky-500 bg-sky-50/80 ring-2 ring-sky-500/20"
                    : "border-slate-200 bg-white hover:border-slate-300"
                }`}
              >
                <div>
                  <p className="text-xs font-bold text-slate-900">
                    LEMBAR PUTIH — TUNAI (COD)
                  </p>
                  <p className="mt-0.5 text-[11px] text-slate-500">
                    Pembayaran langsung / transfer sebelum bongkar
                  </p>
                </div>
                <span
                  className={`h-4 w-4 rounded-full border-2 ${
                    watchedPayType === "TUNAI"
                      ? "border-sky-600 bg-sky-600"
                      : "border-slate-300 bg-white"
                  }`}
                />
              </button>

              <button
                type="button"
                onClick={() => setValue("paymentType", "TEMPO")}
                className={`flex items-center justify-between rounded-xl border p-3.5 text-left transition ${
                  watchedPayType === "TEMPO"
                    ? "border-rose-500 bg-rose-50/80 ring-2 ring-rose-500/20"
                    : "border-slate-200 bg-white hover:border-slate-300"
                }`}
              >
                <div>
                  <p className="text-xs font-bold text-rose-900">
                    LEMBAR MERAH — TEMPO (KREDIT)
                  </p>
                  <p className="mt-0.5 text-[11px] text-slate-500">
                    Ditagihkan berkala melalui Invoice jatuh tempo
                  </p>
                </div>
                <span
                  className={`h-4 w-4 rounded-full border-2 ${
                    watchedPayType === "TEMPO"
                      ? "border-rose-600 bg-rose-600"
                      : "border-slate-300 bg-white"
                  }`}
                />
              </button>
            </div>
          </div>

          {/* Customer, Tanggal Kirim & No. PO */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-12">
            <div className="space-y-1.5 sm:col-span-6">
              <Label htmlFor="do-cust" className="text-xs font-semibold text-slate-700">
                Customer Tujuan <span className="text-rose-500">*</span>
              </Label>
              <select
                id="do-cust"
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
              <Label htmlFor="do-date" className="text-xs font-semibold text-slate-700">
                Tanggal Kirim <span className="text-rose-500">*</span>
              </Label>
              <Input
                id="do-date"
                type="date"
                className="erp-num h-10 rounded-xl border-slate-300"
                {...register("sentDate")}
              />
              {errors.sentDate && (
                <p className="text-xs text-rose-600">{errors.sentDate.message}</p>
              )}
            </div>

            <div className="space-y-1.5 sm:col-span-3">
              <Label htmlFor="do-po" className="text-xs font-semibold text-slate-700">
                No. PO Customer
              </Label>
              <Input
                id="do-po"
                placeholder="PO-2026-001"
                className="erp-num h-10 rounded-xl border-slate-300 uppercase"
                {...register("poNo")}
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="do-addr" className="text-xs font-semibold text-slate-700">
              Alamat / Lokasi Bongkar Tujuan
            </Label>
            <textarea
              id="do-addr"
              rows={2}
              placeholder="Alamat pengiriman atau lokasi site proyek..."
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/10"
              {...register("customerAddress")}
            />
          </div>

          {/* Detail Muatan, Armada, Supir, Tera & Segel */}
          <div className="space-y-4 rounded-2xl border border-slate-200/90 bg-slate-50/70 p-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-12">
              <div className="space-y-1.5 sm:col-span-7">
                <Label htmlFor="do-prod" className="text-xs font-semibold text-slate-700">
                  Jenis Bahan Bakar (BBM) <span className="text-rose-500">*</span>
                </Label>
                <select
                  id="do-prod"
                  className="h-10 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
                  {...register("productId", { setValueAs: (v) => Number(v) || 0 })}
                >
                  <option value={0}>— Pilih Produk BBM —</option>
                  {(options?.products ?? []).map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({p.code})
                    </option>
                  ))}
                </select>
                {errors.productId && (
                  <p className="text-xs text-rose-600">{errors.productId.message}</p>
                )}
              </div>

              <div className="space-y-1.5 sm:col-span-5">
                <Label htmlFor="do-qty" className="text-xs font-semibold text-slate-700">
                  Volume Muatan (Liter) <span className="text-rose-500">*</span>
                </Label>
                <Input
                  id="do-qty"
                  type="number"
                  step="100"
                  min={1}
                  className="erp-num h-10 rounded-xl border-slate-300 bg-white font-semibold"
                  {...register("qtyLiter", {
                    setValueAs: (v) =>
                      v === "" || Number.isNaN(Number(v)) ? 0 : Number(v),
                  })}
                />
                {errors.qtyLiter && (
                  <p className="text-xs text-rose-600">{errors.qtyLiter.message}</p>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="do-veh" className="text-xs font-semibold text-slate-700">
                  Armada Truk Tangki <span className="text-rose-500">*</span>
                </Label>
                <select
                  id="do-veh"
                  className="h-10 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
                  {...register("vehicleId", { setValueAs: (v) => Number(v) || 0 })}
                >
                  <option value={0}>— Pilih Armada —</option>
                  {(options?.vehicles ?? []).map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.plateNumber} — {v.vehicleType} ({formatNumber(v.capacityLiter)} L)
                    </option>
                  ))}
                </select>
                {errors.vehicleId && (
                  <p className="text-xs text-rose-600">{errors.vehicleId.message}</p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="do-drv" className="text-xs font-semibold text-slate-700">
                  Pengemudi / Supir <span className="text-rose-500">*</span>
                </Label>
                <select
                  id="do-drv"
                  className="h-10 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
                  {...register("driverId", { setValueAs: (v) => Number(v) || 0 })}
                >
                  <option value={0}>— Pilih Pengemudi —</option>
                  {(options?.drivers ?? []).map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name}
                      {d.phone ? ` (${d.phone})` : ""}
                    </option>
                  ))}
                </select>
                {errors.driverId && (
                  <p className="text-xs text-rose-600">{errors.driverId.message}</p>
                )}
              </div>
            </div>

            {/* Tinggi Tera & Segel Atas / Bawah */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div className="space-y-1.5">
                <Label htmlFor="do-height" className="text-xs font-semibold text-slate-700">
                  Tinggi Tera Tangki (T2)
                </Label>
                <Input
                  id="do-height"
                  placeholder="Misal: 145 cm"
                  className="erp-num h-10 rounded-xl border-slate-300 bg-white"
                  {...register("tankHeight")}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="do-topseal" className="text-xs font-semibold text-slate-700">
                  No. Segel Atas
                </Label>
                <Input
                  id="do-topseal"
                  placeholder="TES-A001"
                  className="erp-num h-10 rounded-xl border-slate-300 bg-white uppercase"
                  {...register("topSeal")}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="do-botseal" className="text-xs font-semibold text-slate-700">
                  No. Segel Bawah
                </Label>
                <Input
                  id="do-botseal"
                  placeholder="TES-B001"
                  className="erp-num h-10 rounded-xl border-slate-300 bg-white uppercase"
                  {...register("bottomSeal")}
                />
              </div>
            </div>

            {/* Live Tank Capacity Meter */}
            {selectedVehicle && (
              <div
                className={`rounded-xl border px-3.5 py-2.5 text-xs ${
                  isOverCapacity
                    ? "border-amber-300 bg-amber-50 text-amber-900"
                    : "border-slate-200 bg-white text-slate-700"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 font-semibold">
                    {isOverCapacity ? (
                      <AlertTriangle className="h-4 w-4 text-amber-600" />
                    ) : (
                      <Gauge className="h-4 w-4 text-blue-600" />
                    )}
                    Kapasitas Tangki {selectedVehicle.plateNumber}
                  </span>
                  <span className="erp-num font-bold">
                    {formatLiter(watchedQty)} / {formatLiter(selectedVehicle.capacityLiter)} (
                    {capacityPct}%)
                  </span>
                </div>
                <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                  <div
                    className={`h-full rounded-full transition-all ${
                      isOverCapacity ? "bg-amber-500" : "bg-blue-600"
                    }`}
                    style={{ width: `${Math.min(100, capacityPct)}%` }}
                  />
                </div>
                {isOverCapacity && (
                  <p className="mt-1 text-[11px] font-medium text-amber-800">
                    Perhatian: Volume muatan melebihi kapasitas standar truk tangki ini.
                    Pastikan pengiriman memang menggunakan ritase tambahan.
                  </p>
                )}
              </div>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="do-notes" className="text-xs font-semibold text-slate-700">
              Catatan Operasional (Opsional)
            </Label>
            <Input
              id="do-notes"
              placeholder="Misal: Bongkar di tangki site utama, hubungi kepala proyek saat tiba."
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
                  : "Terbitkan Surat Jalan (DO)"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

"use client";

import { useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import {
  AlertTriangle,
  CheckCircle2,
  FileCheck2,
  Gauge,
  Truck,
} from "lucide-react";
import { apiFetch, ApiError } from "@/lib/api";
import { formatLiter, formatNumber } from "@/lib/format";
import type {
  DeliveryOrderFormOptions,
  DeliveryOrderItem,
  UpsertDeliveryOrderPayload,
} from "@/types/delivery-orders";
import {
  EnterpriseDialogBody,
  EnterpriseDialogFooter,
  EnterpriseDialogHeader,
  FieldGroup,
  FormSection,
  InputWithAdornment,
  enterpriseInputClass,
  enterpriseSelectClass,
  enterpriseTextareaClass,
} from "@/components/layout/FormPrimitives";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";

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
  const isTempo = watchedPayType === "TEMPO";

  const handleQuotationChange = (quotId: number) => {
    if (!quotId || !options) return;
    const q = options.approvedQuotations.find((x) => x.id === quotId);
    if (!q) return;

    setValue("customerId", q.customerId, { shouldDirty: true });
    const cust = options.customers.find((c) => c.id === q.customerId);
    if (cust) {
      setValue("customerAddress", cust.address, { shouldDirty: true });
    }
    if (q.primaryProductId > 0) {
      setValue("productId", q.primaryProductId, { shouldDirty: true });
    }
    setValue(
      "paymentType",
      q.primaryPaymentTerm === "TEMPO" ? "TEMPO" : "TUNAI",
      { shouldDirty: true }
    );
  };

  const handleCustomerChange = (customerId: number) => {
    const cust = options?.customers.find((c) => c.id === customerId);
    if (!cust) return;
    setValue("customerAddress", cust.address, { shouldDirty: true });
    setValue(
      "paymentType",
      cust.defaultPaymentTerm === "TEMPO" ? "TEMPO" : "TUNAI",
      { shouldDirty: true }
    );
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

  const docNoBadge = isEdit
    ? deliveryOrder?.doNo ?? "..."
    : options?.nextDoNoPreview ?? "Auto-Number";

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
            icon={Truck}
            tone={isTempo ? "rose" : isEdit ? "blue" : "slate"}
            title={isEdit ? "Edit Delivery Order (DO)" : "Terbitkan Delivery Order (DO)"}
            subtitle="Pilih SPH disetujui untuk pengisian otomatis, tentukan warna lembar, lalu lengkapi armada, tera & segel."
            badge={docNoBadge}
            badgeTone={isTempo ? "rose" : "blue"}
          />

          <EnterpriseDialogBody>
            {errors.root && (
              <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-700">
                {errors.root.message}
              </div>
            )}

            {/* Quick Autofill dari SPH Disetujui */}
            {(options?.approvedQuotations.length ?? 0) > 0 && (
              <div className="rounded-2xl border border-blue-200/90 bg-blue-50/55 p-3.5 sm:p-4">
                <div className="mb-2 flex items-center gap-1.5 text-xs font-bold text-blue-900">
                  <FileCheck2 className="h-4 w-4 text-blue-600" />
                  Tarik Otomatis dari Penawaran Harga (SPH) Disetujui
                </div>
                <select
                  aria-label="Referensi SPH Disetujui"
                  className={`${enterpriseSelectClass} border-blue-200 text-xs focus:border-blue-600 focus:ring-blue-600/15`}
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

            {/* Section 1: Jenis Lembar & Tujuan Pengiriman */}
            <FormSection
              step={1}
              title="Jenis Lembar & Tujuan Pengiriman"
              description="Lembar Putih untuk pembayaran Tunai/COD dan Lembar Merah untuk penagihan Tempo"
            >
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={() =>
                    setValue("paymentType", "TUNAI", { shouldDirty: true })
                  }
                  className={`flex items-start justify-between gap-3 rounded-xl border p-3.5 text-left transition ${
                    !isTempo
                      ? "border-slate-900 bg-slate-50/90 ring-2 ring-slate-900/10"
                      : "border-slate-200 bg-white hover:border-slate-300"
                  }`}
                >
                  <div className="min-w-0">
                    <span className="inline-block rounded bg-slate-200/80 px-1.5 py-0.5 text-[9.5px] font-extrabold uppercase tracking-wider text-slate-800">
                      Lembar Putih
                    </span>
                    <p className="mt-1 text-xs font-bold text-slate-900">
                      TUNAI / COD
                    </p>
                    <p className="mt-0.5 text-[11px] leading-snug text-slate-500">
                      Pembayaran langsung atau transfer sebelum bongkar
                    </p>
                  </div>
                  {!isTempo && (
                    <CheckCircle2 className="h-4.5 w-4.5 shrink-0 text-slate-900" />
                  )}
                </button>

                <button
                  type="button"
                  onClick={() =>
                    setValue("paymentType", "TEMPO", { shouldDirty: true })
                  }
                  className={`flex items-start justify-between gap-3 rounded-xl border p-3.5 text-left transition ${
                    isTempo
                      ? "border-rose-600 bg-rose-50/60 ring-2 ring-rose-600/15"
                      : "border-slate-200 bg-white hover:border-slate-300"
                  }`}
                >
                  <div className="min-w-0">
                    <span className="inline-block rounded bg-rose-100 px-1.5 py-0.5 text-[9.5px] font-extrabold uppercase tracking-wider text-rose-800">
                      Lembar Merah
                    </span>
                    <p className="mt-1 text-xs font-bold text-rose-950">
                      TEMPO / KREDIT
                    </p>
                    <p className="mt-0.5 text-[11px] leading-snug text-slate-500">
                      Ditagihkan berkala melalui Invoice jatuh tempo
                    </p>
                  </div>
                  {isTempo && (
                    <CheckCircle2 className="h-4.5 w-4.5 shrink-0 text-rose-600" />
                  )}
                </button>
              </div>

              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-12">
                <FieldGroup
                  htmlFor="do-cust"
                  label="Customer Tujuan"
                  required
                  error={errors.customerId?.message}
                  className="sm:col-span-6"
                >
                  <select
                    id="do-cust"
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
                  htmlFor="do-date"
                  label="Tanggal Kirim"
                  required
                  error={errors.sentDate?.message}
                  className="sm:col-span-3"
                >
                  <input
                    id="do-date"
                    type="date"
                    className={`${enterpriseInputClass} erp-num`}
                    {...register("sentDate")}
                  />
                </FieldGroup>

                <FieldGroup
                  htmlFor="do-po"
                  label="No. PO Customer"
                  className="sm:col-span-3"
                >
                  <input
                    id="do-po"
                    placeholder="PO-2026-001"
                    className={`${enterpriseInputClass} erp-num uppercase`}
                    {...register("poNo")}
                  />
                </FieldGroup>
              </div>

              <FieldGroup
                htmlFor="do-addr"
                label="Alamat / Lokasi Bongkar Tujuan"
                hint="Otomatis terisi dari alamat customer — dapat disesuaikan dengan lokasi site proyek"
              >
                <textarea
                  id="do-addr"
                  rows={2}
                  placeholder="Alamat pengiriman atau lokasi site proyek..."
                  className={enterpriseTextareaClass}
                  {...register("customerAddress")}
                />
              </FieldGroup>
            </FormSection>

            {/* Section 2: Muatan BBM, Armada & Pengemudi */}
            <FormSection
              step={2}
              title="Muatan BBM, Armada & Pengemudi"
              description="Pastikan volume muatan sesuai kapasitas tangki armada yang ditugaskan"
              actions={
                <div className="flex flex-wrap items-center gap-1">
                  {selectedVehicle && (
                    <button
                      type="button"
                      onClick={() =>
                        setValue("qtyLiter", selectedVehicle.capacityLiter, {
                          shouldDirty: true,
                          shouldValidate: true,
                        })
                      }
                      className="rounded-lg border border-blue-200 bg-blue-50 px-2 py-1 text-[10.5px] font-semibold text-blue-700 transition hover:bg-blue-100"
                    >
                      Penuh ({formatNumber(selectedVehicle.capacityLiter)} L)
                    </button>
                  )}
                  {[5000, 8000, 10000].map((vol) => (
                    <button
                      key={vol}
                      type="button"
                      onClick={() =>
                        setValue("qtyLiter", vol, {
                          shouldDirty: true,
                          shouldValidate: true,
                        })
                      }
                      className="erp-num rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-[10.5px] font-semibold text-slate-600 transition hover:border-slate-300 hover:bg-slate-100 hover:text-slate-900"
                    >
                      {formatNumber(vol)} L
                    </button>
                  ))}
                </div>
              }
            >
              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-12">
                <FieldGroup
                  htmlFor="do-prod"
                  label="Jenis Bahan Bakar (BBM)"
                  required
                  error={errors.productId?.message}
                  className="sm:col-span-7"
                >
                  <select
                    id="do-prod"
                    className={enterpriseSelectClass}
                    {...register("productId", { setValueAs: (v) => Number(v) || 0 })}
                  >
                    <option value={0}>— Pilih Produk BBM —</option>
                    {(options?.products ?? []).map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} ({p.code})
                      </option>
                    ))}
                  </select>
                </FieldGroup>

                <FieldGroup
                  htmlFor="do-qty"
                  label="Volume Muatan"
                  required
                  error={errors.qtyLiter?.message}
                  className="sm:col-span-5"
                >
                  <InputWithAdornment suffix="Liter">
                    <input
                      id="do-qty"
                      type="number"
                      step="100"
                      min={1}
                      className="erp-num h-full w-full bg-transparent px-3 text-sm font-bold text-slate-900 focus:outline-none"
                      {...register("qtyLiter", {
                        setValueAs: (v) =>
                          v === "" || Number.isNaN(Number(v)) ? 0 : Number(v),
                      })}
                    />
                  </InputWithAdornment>
                </FieldGroup>
              </div>

              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                <FieldGroup
                  htmlFor="do-veh"
                  label="Armada Truk Tangki"
                  required
                  error={errors.vehicleId?.message}
                >
                  <select
                    id="do-veh"
                    className={enterpriseSelectClass}
                    {...register("vehicleId", { setValueAs: (v) => Number(v) || 0 })}
                  >
                    <option value={0}>— Pilih Armada —</option>
                    {(options?.vehicles ?? []).map((v) => (
                      <option key={v.id} value={v.id}>
                        {v.plateNumber} — {v.vehicleType} ({formatNumber(v.capacityLiter)} L)
                      </option>
                    ))}
                  </select>
                </FieldGroup>

                <FieldGroup
                  htmlFor="do-drv"
                  label="Pengemudi / Supir"
                  required
                  error={errors.driverId?.message}
                >
                  <select
                    id="do-drv"
                    className={enterpriseSelectClass}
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
                </FieldGroup>
              </div>

              {/* Live Tank Capacity Meter */}
              {selectedVehicle && (
                <div
                  className={`rounded-xl border px-3.5 py-3 text-xs ${
                    isOverCapacity
                      ? "border-amber-300 bg-amber-50/90 text-amber-950"
                      : "border-slate-200 bg-slate-50/80 text-slate-700"
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 font-semibold">
                      {isOverCapacity ? (
                        <AlertTriangle className="h-4 w-4 text-amber-600" />
                      ) : (
                        <Gauge className="h-4 w-4 text-blue-600" />
                      )}
                      Kapasitas Tangki {selectedVehicle.plateNumber}
                    </span>
                    <span className="erp-num font-bold">
                      {formatLiter(watchedQty)} /{" "}
                      {formatLiter(selectedVehicle.capacityLiter)} ({capacityPct}%)
                    </span>
                  </div>
                  <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-200/80">
                    <div
                      className={`h-full rounded-full transition-all ${
                        isOverCapacity
                          ? "bg-amber-500"
                          : capacityPct >= 95
                            ? "bg-emerald-600"
                            : "bg-blue-600"
                      }`}
                      style={{ width: `${Math.min(100, capacityPct)}%` }}
                    />
                  </div>
                  {isOverCapacity && (
                    <p className="mt-1.5 text-[11px] font-medium text-amber-800">
                      Volume muatan melebihi kapasitas standar truk tangki ini. Pastikan
                      pengiriman memang menggunakan ritase tambahan.
                    </p>
                  )}
                </div>
              )}
            </FormSection>

            {/* Section 3: Verifikasi Tera, Segel & Catatan */}
            <FormSection
              step={3}
              title="Verifikasi Tera (T2), Segel & Catatan Lapangan"
              description="Tercetak tegas pada strip verifikasi Surat Jalan A4 untuk pemeriksaan di lokasi bongkar"
            >
              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
                <FieldGroup htmlFor="do-height" label="Tinggi Tera Tangki (T2)">
                  <input
                    id="do-height"
                    placeholder="Misal: 145 cm"
                    className={`${enterpriseInputClass} erp-num`}
                    {...register("tankHeight")}
                  />
                </FieldGroup>

                <FieldGroup htmlFor="do-topseal" label="No. Segel Atas">
                  <input
                    id="do-topseal"
                    placeholder="TES-A001"
                    className={`${enterpriseInputClass} erp-num uppercase`}
                    {...register("topSeal")}
                  />
                </FieldGroup>

                <FieldGroup htmlFor="do-botseal" label="No. Segel Bawah">
                  <input
                    id="do-botseal"
                    placeholder="TES-B001"
                    className={`${enterpriseInputClass} erp-num uppercase`}
                    {...register("bottomSeal")}
                  />
                </FieldGroup>
              </div>

              <FieldGroup htmlFor="do-notes" label="Catatan Operasional (Opsional)">
                <input
                  id="do-notes"
                  placeholder="Misal: Bongkar di tangki site utama, hubungi kepala proyek saat tiba."
                  className={enterpriseInputClass}
                  {...register("notes")}
                />
              </FieldGroup>
            </FormSection>
          </EnterpriseDialogBody>

          <EnterpriseDialogFooter
            leftSlot={
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={`rounded-md px-2 py-0.5 text-[10.5px] font-bold uppercase ${
                    isTempo
                      ? "bg-rose-50 text-rose-700 ring-1 ring-inset ring-rose-200"
                      : "bg-slate-100 text-slate-700 ring-1 ring-inset ring-slate-200"
                  }`}
                >
                  {isTempo ? "Lembar Merah (Tempo)" : "Lembar Putih (Tunai)"}
                </span>
                <span className="erp-num font-bold text-slate-800">
                  {formatLiter(watchedQty)}
                </span>
                {selectedVehicle && (
                  <span className="erp-num text-slate-500">
                    · {selectedVehicle.plateNumber}
                  </span>
                )}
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
                  : "Terbitkan Surat Jalan (DO)"}
            </Button>
          </EnterpriseDialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

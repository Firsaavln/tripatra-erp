"use client";

import { useEffect } from "react";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { TrendingUp } from "lucide-react";
import { apiFetch, ApiError } from "@/lib/api";
import { formatRupiah } from "@/lib/format";
import type {
  CreateFuelPricePayload,
  FuelPriceHistoryItem,
  ProductItem,
} from "@/types/master";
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

const fuelPriceSchema = z.object({
  productId: z.number().int().min(1, "Pilih produk BBM terlebih dahulu."),
  effectiveDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Tanggal efektif wajib diisi."),
  priceInclTax: z.number().min(1, "Harga per liter harus lebih dari 0."),
  ppnRate: z.number().min(0, "Minimal 0%.").max(100, "Maksimal 100%."),
  notes: z.string().trim().max(500),
});

type FuelPriceFormValues = z.infer<typeof fuelPriceSchema>;

function getPeriodDate(day: 1 | 15): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  return `${y}-${m}-${String(day).padStart(2, "0")}`;
}

export function FuelPriceFormDialog({
  open,
  onOpenChange,
  products,
  defaultProductId,
  onSaved,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  products: ProductItem[];
  defaultProductId?: number;
  onSaved: () => void;
}) {
  const activeProducts = products.filter((p) => p.isActive);

  const {
    register,
    handleSubmit,
    reset,
    control,
    setValue,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<FuelPriceFormValues>({
    resolver: zodResolver(fuelPriceSchema),
    defaultValues: {
      productId: 0,
      effectiveDate: getPeriodDate(new Date().getDate() >= 15 ? 15 : 1),
      priceInclTax: 23200,
      ppnRate: 11,
      notes: "",
    },
  });

  const watchedProductId = useWatch({ control, name: "productId" }) || 0;
  const watchedPrice = useWatch({ control, name: "priceInclTax" }) || 0;
  const watchedPpn = useWatch({ control, name: "ppnRate" }) || 0;

  const selectedProduct = activeProducts.find((p) => p.id === watchedProductId);
  const currentRefPrice = selectedProduct?.defaultPrice ?? 0;
  const priceDelta = watchedPrice - currentRefPrice;

  const divisor = 1 + watchedPpn / 100;
  const liveDpp = divisor > 0 ? Math.round(watchedPrice / divisor) : watchedPrice;
  const livePpnAmount = Math.max(0, watchedPrice - liveDpp);

  useEffect(() => {
    if (!open) return;

    const initialProduct =
      activeProducts.find((p) => p.id === defaultProductId) ??
      activeProducts.find((p) => p.code === "SOLAR-IND") ??
      activeProducts[0];

    reset({
      productId: initialProduct?.id ?? 0,
      effectiveDate: getPeriodDate(new Date().getDate() >= 15 ? 15 : 1),
      priceInclTax: initialProduct?.defaultPrice ?? 23200,
      ppnRate: 11,
      notes: "",
    });
  }, [open, defaultProductId, products, reset]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleProductChange = (nextId: number) => {
    const prod = activeProducts.find((p) => p.id === nextId);
    if (prod && prod.defaultPrice > 0) {
      setValue("priceInclTax", prod.defaultPrice, { shouldDirty: true });
    }
  };

  const onSubmit = async (values: FuelPriceFormValues) => {
    const payload: CreateFuelPricePayload = {
      productId: values.productId,
      effectiveDate: values.effectiveDate,
      priceInclTax: values.priceInclTax,
      ppnRate: values.ppnRate,
      notes: values.notes || null,
    };

    try {
      await apiFetch<FuelPriceHistoryItem>("/master/products/price-histories", {
        method: "POST",
        body: JSON.stringify(payload),
      });
      toast.success("Riwayat harga BBM berhasil dicatat & harga acuan diperbarui.");
      onSaved();
      onOpenChange(false);
    } catch (err) {
      const message =
        err instanceof ApiError ? err.message : "Gagal menyimpan riwayat harga.";
      setError("root", { message });
      toast.error(message);
    }
  };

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
            icon={TrendingUp}
            tone="amber"
            title="Update Harga Acuan BBM"
            subtitle="Catat harga periode berkala (tanggal 1 atau 15). Tanggal efektif terbaru otomatis memperbarui harga acuan & grafik Dashboard."
            badge={selectedProduct?.code ?? "Harga Berkala"}
            badgeTone="amber"
          />

          <EnterpriseDialogBody>
            {errors.root && (
              <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-700">
                {errors.root.message}
              </div>
            )}

            {/* Section 1: Produk & Periode */}
            <FormSection
              step={1}
              title="Produk BBM & Tanggal Efektif"
              description="Pilih produk BBM dan tanggal mulai berlakunya harga baru"
              actions={
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() =>
                      setValue("effectiveDate", getPeriodDate(1), { shouldDirty: true })
                    }
                    className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-[10.5px] font-semibold text-slate-600 transition hover:border-slate-300 hover:bg-slate-100 hover:text-slate-900"
                  >
                    Tgl 1
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setValue("effectiveDate", getPeriodDate(15), { shouldDirty: true })
                    }
                    className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-[10.5px] font-semibold text-slate-600 transition hover:border-slate-300 hover:bg-slate-100 hover:text-slate-900"
                  >
                    Tgl 15
                  </button>
                </div>
              }
            >
              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-12">
                <FieldGroup
                  htmlFor="fp-product"
                  label="Produk BBM"
                  required
                  error={errors.productId?.message}
                  className="sm:col-span-7"
                >
                  <select
                    id="fp-product"
                    className={enterpriseSelectClass}
                    {...register("productId", {
                      setValueAs: (v) => Number(v) || 0,
                      onChange: (e) => handleProductChange(Number(e.target.value) || 0),
                    })}
                  >
                    {activeProducts.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} ({p.code})
                      </option>
                    ))}
                  </select>
                </FieldGroup>

                <FieldGroup
                  htmlFor="fp-date"
                  label="Tanggal Efektif"
                  required
                  error={errors.effectiveDate?.message}
                  className="sm:col-span-5"
                >
                  <input
                    id="fp-date"
                    type="date"
                    className={`${enterpriseInputClass} erp-num`}
                    {...register("effectiveDate")}
                  />
                </FieldGroup>
              </div>
            </FormSection>

            {/* Section 2: Harga Baru & Kalkulasi Pajak */}
            <FormSection
              step={2}
              title="Harga Acuan Baru & Rincian PPN"
              description={
                selectedProduct
                  ? `Harga acuan aktif saat ini: ${formatRupiah(currentRefPrice)} / ${selectedProduct.unit}`
                  : "Masukkan harga inklusif PPN per liter"
              }
            >
              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-12">
                <FieldGroup
                  htmlFor="fp-price"
                  label="Harga Incl. PPN"
                  required
                  error={errors.priceInclTax?.message}
                  className="sm:col-span-8"
                >
                  <InputWithAdornment prefix="Rp" suffix="/ L">
                    <input
                      id="fp-price"
                      type="number"
                      step="1"
                      min={1}
                      className="erp-num h-full w-full bg-transparent px-3 text-sm font-bold text-slate-900 focus:outline-none"
                      {...register("priceInclTax", {
                        setValueAs: (v) =>
                          v === "" || Number.isNaN(Number(v)) ? 0 : Number(v),
                      })}
                    />
                  </InputWithAdornment>
                </FieldGroup>

                <FieldGroup
                  htmlFor="fp-ppn"
                  label="Tarif PPN"
                  error={errors.ppnRate?.message}
                  className="sm:col-span-4"
                >
                  <InputWithAdornment suffix="%">
                    <input
                      id="fp-ppn"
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

              {/* Preview Live Pemecahan DPP, PPN & Selisih */}
              <div className="grid grid-cols-1 gap-3 rounded-xl border border-amber-200/90 bg-amber-50/70 p-3.5 sm:grid-cols-3">
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-wider text-amber-800">
                    Estimasi DPP / L
                  </p>
                  <p className="erp-num mt-0.5 text-sm font-extrabold text-slate-900">
                    {formatRupiah(liveDpp)}
                  </p>
                </div>
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-wider text-amber-800">
                    PPN ({watchedPpn}%)
                  </p>
                  <p className="erp-num mt-0.5 text-sm font-extrabold text-slate-900">
                    {formatRupiah(livePpnAmount)}
                  </p>
                </div>
                <div className="sm:text-right">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-amber-800">
                    Selisih vs Saat Ini
                  </p>
                  <p
                    className={`erp-num mt-0.5 text-sm font-extrabold ${
                      priceDelta > 0
                        ? "text-rose-700"
                        : priceDelta < 0
                          ? "text-emerald-700"
                          : "text-slate-600"
                    }`}
                  >
                    {priceDelta > 0
                      ? `+${formatRupiah(priceDelta)}`
                      : priceDelta < 0
                        ? `-${formatRupiah(Math.abs(priceDelta))}`
                        : "Tetap (Rp 0)"}
                  </p>
                </div>
              </div>

              <FieldGroup
                htmlFor="fp-notes"
                label="Catatan Periode (Opsional)"
                hint="Membantu pelacakan perubahan harga pada histori dan dashboard"
              >
                <input
                  id="fp-notes"
                  placeholder="Misal: Penyesuaian harga Pertamina periode 1 Jan 2027"
                  className={enterpriseInputClass}
                  {...register("notes")}
                />
              </FieldGroup>
            </FormSection>
          </EnterpriseDialogBody>

          <EnterpriseDialogFooter
            leftSlot={
              <span className="erp-num font-semibold text-slate-700">
                Baru: <strong className="text-slate-900">{formatRupiah(watchedPrice)}/L</strong>{" "}
                <span className="text-slate-400">(DPP {formatRupiah(liveDpp)})</span>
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
              disabled={isSubmitting || activeProducts.length === 0}
              className="h-10 w-full rounded-xl bg-slate-900 px-5 text-xs font-semibold text-white hover:bg-slate-800 sm:h-9 sm:w-auto"
            >
              {isSubmitting ? "Menyimpan..." : "Simpan Harga Baru"}
            </Button>
          </EnterpriseDialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

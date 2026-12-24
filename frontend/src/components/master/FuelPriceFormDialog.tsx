"use client";

import { useEffect } from "react";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { apiFetch, ApiError } from "@/lib/api";
import { formatRupiah } from "@/lib/format";
import type {
  CreateFuelPricePayload,
  FuelPriceHistoryItem,
  ProductItem,
} from "@/types/master";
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

  const watchedPrice = useWatch({ control, name: "priceInclTax" }) || 0;
  const watchedPpn = useWatch({ control, name: "ppnRate" }) || 0;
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
      <DialogContent className="rounded-2xl border-slate-200 bg-white sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="text-lg font-bold tracking-tight text-slate-900">
            Update Harga Acuan BBM
          </DialogTitle>
          <DialogDescription className="text-xs text-slate-500">
            Catat harga berkala (tanggal 1 atau 15). Tanggal efektif terbaru otomatis
            memperbarui harga acuan produk dan grafik Executive Dashboard.
          </DialogDescription>
        </DialogHeader>

        {errors.root && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
            {errors.root.message}
          </div>
        )}

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
          <div className="space-y-1.5">
            <Label htmlFor="fp-product" className="text-xs font-semibold text-slate-700">
              Produk BBM <span className="text-rose-500">*</span>
            </Label>
            <select
              id="fp-product"
              className="h-10 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
              {...register("productId", {
                setValueAs: (v) => Number(v) || 0,
              })}
            >
              {activeProducts.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({p.code})
                </option>
              ))}
            </select>
            {errors.productId && (
              <p className="text-xs text-rose-600">{errors.productId.message}</p>
            )}
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <Label htmlFor="fp-date" className="text-xs font-semibold text-slate-700">
                Tanggal Efektif <span className="text-rose-500">*</span>
              </Label>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setValue("effectiveDate", getPeriodDate(1))}
                  className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600 transition hover:bg-slate-200 hover:text-slate-900"
                >
                  Tgl 1
                </button>
                <button
                  type="button"
                  onClick={() => setValue("effectiveDate", getPeriodDate(15))}
                  className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600 transition hover:bg-slate-200 hover:text-slate-900"
                >
                  Tgl 15
                </button>
              </div>
            </div>
            <Input
              id="fp-date"
              type="date"
              className="erp-num h-10 rounded-xl border-slate-300"
              {...register("effectiveDate")}
            />
            {errors.effectiveDate && (
              <p className="text-xs text-rose-600">{errors.effectiveDate.message}</p>
            )}
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="fp-price" className="text-xs font-semibold text-slate-700">
                Harga Incl. PPN (Rp / Liter) <span className="text-rose-500">*</span>
              </Label>
              <Input
                id="fp-price"
                type="number"
                step="1"
                min={1}
                className="erp-num h-10 rounded-xl border-slate-300"
                {...register("priceInclTax", {
                  setValueAs: (v) =>
                    v === "" || Number.isNaN(Number(v)) ? 0 : Number(v),
                })}
              />
              {errors.priceInclTax && (
                <p className="text-xs text-rose-600">{errors.priceInclTax.message}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="fp-ppn" className="text-xs font-semibold text-slate-700">
                Tarif PPN (%)
              </Label>
              <Input
                id="fp-ppn"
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

          {/* Preview Live Pemecahan DPP & PPN */}
          <div className="grid grid-cols-2 gap-3 rounded-xl border border-amber-200/80 bg-amber-50/70 p-3.5">
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-wider text-amber-800">
                Estimasi DPP / Liter
              </p>
              <p className="erp-num mt-0.5 text-sm font-bold text-slate-900">
                {formatRupiah(liveDpp)}
              </p>
            </div>
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-wider text-amber-800">
                Komponen PPN ({watchedPpn}%)
              </p>
              <p className="erp-num mt-0.5 text-sm font-bold text-slate-900">
                {formatRupiah(livePpnAmount)}
              </p>
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="fp-notes" className="text-xs font-semibold text-slate-700">
              Catatan Periode
            </Label>
            <Input
              id="fp-notes"
              placeholder="Misal: Penyesuaian harga Pertamina periode 1 Jan 2027"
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
              disabled={isSubmitting || activeProducts.length === 0}
              className="rounded-xl bg-slate-900 text-white hover:bg-slate-800"
            >
              {isSubmitting ? "Menyimpan..." : "Simpan Harga Baru"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

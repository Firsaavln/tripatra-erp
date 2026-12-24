"use client";

import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { apiFetch, ApiError } from "@/lib/api";
import type { ProductItem, UpsertProductPayload } from "@/types/master";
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

const productSchema = z.object({
  code: z.string().trim().min(2, "Kode minimal 2 karakter.").max(30),
  name: z.string().trim().min(2, "Nama produk wajib diisi.").max(120),
  unit: z.string().trim().min(1, "Satuan wajib diisi.").max(20),
  defaultPrice: z.number().min(0, "Harga tidak boleh negatif."),
  isTaxable: z.boolean(),
  isActive: z.boolean(),
});

type ProductFormValues = z.infer<typeof productSchema>;

export function ProductFormDialog({
  open,
  onOpenChange,
  product,
  onSaved,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  product: ProductItem | null;
  onSaved: () => void;
}) {
  const isEdit = Boolean(product);

  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<ProductFormValues>({
    resolver: zodResolver(productSchema),
    defaultValues: {
      code: "",
      name: "",
      unit: "LITER",
      defaultPrice: 0,
      isTaxable: true,
      isActive: true,
    },
  });

  useEffect(() => {
    if (!open) return;

    if (product) {
      reset({
        code: product.code,
        name: product.name,
        unit: product.unit,
        defaultPrice: product.defaultPrice,
        isTaxable: product.isTaxable,
        isActive: product.isActive,
      });
    } else {
      reset({
        code: "",
        name: "",
        unit: "LITER",
        defaultPrice: 0,
        isTaxable: true,
        isActive: true,
      });
    }
  }, [open, product, reset]);

  const onSubmit = async (values: ProductFormValues) => {
    const payload: UpsertProductPayload = {
      code: values.code.toUpperCase(),
      name: values.name.toUpperCase(),
      unit: values.unit.toUpperCase(),
      defaultPrice: values.defaultPrice,
      isTaxable: values.isTaxable,
      isActive: values.isActive,
    };

    try {
      if (isEdit && product) {
        await apiFetch<ProductItem>(`/master/products/${product.id}`, {
          method: "PUT",
          body: JSON.stringify(payload),
        });
        toast.success(`Produk ${payload.name} berhasil diperbarui.`);
      } else {
        await apiFetch<ProductItem>("/master/products", {
          method: "POST",
          body: JSON.stringify(payload),
        });
        toast.success(`Produk ${payload.name} berhasil ditambahkan.`);
      }
      onSaved();
      onOpenChange(false);
    } catch (err) {
      const message =
        err instanceof ApiError ? err.message : "Gagal menyimpan data produk.";
      setError("root", { message });
      toast.error(message);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="rounded-2xl border-slate-200 bg-white sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="text-lg font-bold tracking-tight text-slate-900">
            {isEdit ? "Edit Produk BBM" : "Tambah Produk BBM"}
          </DialogTitle>
          <DialogDescription className="text-xs text-slate-500">
            Produk ini muncul sebagai pilihan item pada Penawaran Harga, Delivery Order,
            dan Invoice.
          </DialogDescription>
        </DialogHeader>

        {errors.root && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
            {errors.root.message}
          </div>
        )}

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="prod-code" className="text-xs font-semibold text-slate-700">
                Kode Produk <span className="text-rose-500">*</span>
              </Label>
              <Input
                id="prod-code"
                placeholder="SOLAR-IND"
                className="erp-num h-10 rounded-xl border-slate-300 uppercase"
                {...register("code")}
              />
              {errors.code && (
                <p className="text-xs text-rose-600">{errors.code.message}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="prod-unit" className="text-xs font-semibold text-slate-700">
                Satuan <span className="text-rose-500">*</span>
              </Label>
              <Input
                id="prod-unit"
                placeholder="LITER"
                className="h-10 rounded-xl border-slate-300 uppercase"
                {...register("unit")}
              />
              {errors.unit && (
                <p className="text-xs text-rose-600">{errors.unit.message}</p>
              )}
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="prod-name" className="text-xs font-semibold text-slate-700">
              Nama Produk <span className="text-rose-500">*</span>
            </Label>
            <Input
              id="prod-name"
              placeholder="SOLAR INDUSTRI / HSD B50"
              className="h-10 rounded-xl border-slate-300 uppercase"
              {...register("name")}
            />
            {errors.name && (
              <p className="text-xs text-rose-600">{errors.name.message}</p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="prod-price" className="text-xs font-semibold text-slate-700">
              Harga Acuan Default (Rp / Satuan, Incl. PPN)
            </Label>
            <Input
              id="prod-price"
              type="number"
              step="1"
              min={0}
              className="erp-num h-10 rounded-xl border-slate-300"
              {...register("defaultPrice", {
                setValueAs: (v) =>
                  v === "" || Number.isNaN(Number(v)) ? 0 : Number(v),
              })}
            />
            {errors.defaultPrice && (
              <p className="text-xs text-rose-600">{errors.defaultPrice.message}</p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-6 rounded-xl border border-slate-200/80 bg-slate-50/70 px-4 py-3">
            <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-700">
              <input
                type="checkbox"
                className="h-4 w-4 rounded border-slate-300 accent-slate-900"
                {...register("isTaxable")}
              />
              <span>Kena PPN (11%)</span>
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
                  : "Simpan Produk"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

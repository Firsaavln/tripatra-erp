"use client";

import { useEffect } from "react";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { Fuel } from "lucide-react";
import { apiFetch, ApiError } from "@/lib/api";
import { formatRupiah } from "@/lib/format";
import type { ProductItem, UpsertProductPayload } from "@/types/master";
import {
  EnterpriseDialogBody,
  EnterpriseDialogFooter,
  EnterpriseDialogHeader,
  FieldGroup,
  FormSection,
  InputWithAdornment,
  ToggleSwitchCard,
  enterpriseInputClass,
} from "@/components/layout/FormPrimitives";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";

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
    control,
    handleSubmit,
    reset,
    setValue,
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

  const watchedUnit = useWatch({ control, name: "unit" }) || "LITER";
  const watchedPrice = useWatch({ control, name: "defaultPrice" }) || 0;
  const watchedTaxable = useWatch({ control, name: "isTaxable" });
  const watchedActive = useWatch({ control, name: "isActive" });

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

  const estDpp = watchedTaxable ? Math.round(watchedPrice / 1.11) : watchedPrice;
  const estPpn = watchedTaxable ? Math.max(0, watchedPrice - estDpp) : 0;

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
            icon={Fuel}
            tone={isEdit ? "blue" : "slate"}
            title={isEdit ? "Edit Produk BBM" : "Tambah Produk BBM"}
            subtitle="Produk tampil sebagai katalog item pada Penawaran Harga, Delivery Order, dan Invoice."
            badge={isEdit ? product?.code : "Produk Baru"}
            badgeTone={isEdit ? "blue" : "emerald"}
          />

          <EnterpriseDialogBody>
            {errors.root && (
              <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-700">
                {errors.root.message}
              </div>
            )}

            {/* Section 1: Identitas Produk */}
            <FormSection
              step={1}
              title="Identitas Produk BBM"
              description="Kode dan nama otomatis diformat huruf kapital untuk konsistensi dokumen A4"
            >
              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-12">
                <FieldGroup
                  htmlFor="prod-code"
                  label="Kode Produk"
                  required
                  error={errors.code?.message}
                  className="sm:col-span-5"
                >
                  <input
                    id="prod-code"
                    placeholder="SOLAR-IND"
                    className={`${enterpriseInputClass} erp-num uppercase`}
                    {...register("code")}
                  />
                </FieldGroup>

                <FieldGroup
                  htmlFor="prod-unit"
                  label="Satuan"
                  required
                  error={errors.unit?.message}
                  className="sm:col-span-7"
                >
                  <div className="space-y-1.5">
                    <input
                      id="prod-unit"
                      placeholder="LITER"
                      className={`${enterpriseInputClass} uppercase`}
                      {...register("unit")}
                    />
                    <div className="flex flex-wrap gap-1">
                      {["LITER", "DRUM", "KL"].map((u) => (
                        <button
                          key={u}
                          type="button"
                          onClick={() =>
                            setValue("unit", u, {
                              shouldDirty: true,
                              shouldValidate: true,
                            })
                          }
                          className={`rounded-md border px-2 py-0.5 text-[10px] font-bold transition ${
                            watchedUnit.toUpperCase() === u
                              ? "border-slate-900 bg-slate-900 text-white"
                              : "border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100"
                          }`}
                        >
                          {u}
                        </button>
                      ))}
                    </div>
                  </div>
                </FieldGroup>
              </div>

              <FieldGroup
                htmlFor="prod-name"
                label="Nama Produk"
                required
                error={errors.name?.message}
              >
                <input
                  id="prod-name"
                  placeholder="SOLAR INDUSTRI / HSD B50"
                  className={`${enterpriseInputClass} uppercase`}
                  {...register("name")}
                />
              </FieldGroup>
            </FormSection>

            {/* Section 2: Harga Acuan & Status Pajak */}
            <FormSection
              step={2}
              title="Harga Acuan Default & Pajak"
              description="Nilai ini dipakai sebagai harga awal saat membuat SPH atau Invoice baru"
            >
              <FieldGroup
                htmlFor="prod-price"
                label="Harga Acuan Default (Incl. PPN)"
                error={errors.defaultPrice?.message}
              >
                <InputWithAdornment
                  prefix="Rp"
                  suffix={`/ ${watchedUnit.toUpperCase()}`}
                >
                  <input
                    id="prod-price"
                    type="number"
                    step="1"
                    min={0}
                    className="erp-num h-full w-full bg-transparent px-3 text-sm font-bold text-slate-900 focus:outline-none"
                    {...register("defaultPrice", {
                      setValueAs: (v) =>
                        v === "" || Number.isNaN(Number(v)) ? 0 : Number(v),
                    })}
                  />
                </InputWithAdornment>
              </FieldGroup>

              {watchedPrice > 0 && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50/80 px-3.5 py-2.5 text-[11px]">
                  <span className="text-slate-500">
                    Estimasi DPP:{" "}
                    <strong className="erp-num text-slate-900">
                      {formatRupiah(estDpp)}
                    </strong>
                  </span>
                  <span className="text-slate-500">
                    {watchedTaxable ? (
                      <>
                        PPN 11%:{" "}
                        <strong className="erp-num text-blue-700">
                          {formatRupiah(estPpn)}
                        </strong>
                      </>
                    ) : (
                      <strong className="text-slate-700">Non-PPN (0%)</strong>
                    )}
                  </span>
                </div>
              )}

              <div className="space-y-2.5">
                <ToggleSwitchCard
                  title="Objek PPN (11%)"
                  description="Otomatis menerapkan tarif PPN standar pada baris item SPH & Invoice."
                  checked={Boolean(watchedTaxable)}
                  tone="blue"
                  onChange={(next) =>
                    setValue("isTaxable", next, { shouldDirty: true })
                  }
                />

                <ToggleSwitchCard
                  title="Status Produk Aktif"
                  description="Produk nonaktif disembunyikan dari transaksi baru tetapi histori lama tetap aman."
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
              <span className="erp-num font-semibold text-slate-700">
                {formatRupiah(watchedPrice)} / {watchedUnit.toUpperCase()}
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
                  : "Simpan Produk"}
            </Button>
          </EnterpriseDialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

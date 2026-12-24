"use client";

import { useEffect } from "react";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { apiFetch, ApiError } from "@/lib/api";
import type { CustomerItem, UpsertCustomerPayload } from "@/types/master";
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

const customerSchema = z.object({
  code: z.string().trim().min(2, "Kode minimal 2 karakter.").max(30),
  name: z.string().trim().min(2, "Nama perusahaan wajib diisi.").max(150),
  picTitle: z.string().trim().min(1, "Jabatan penerima wajib diisi.").max(80),
  picName: z.string().trim().max(120),
  address: z.string().trim().min(3, "Alamat lengkap wajib diisi.").max(1000),
  npwp: z.string().trim().max(40),
  phone: z.string().trim().max(50),
  email: z
    .string()
    .trim()
    .max(120)
    .refine(
      (val) => val === "" || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val),
      "Format email tidak valid."
    ),
  defaultPaymentTerm: z.enum(["COD", "TEMPO"]),
  defaultTempoDays: z
    .number()
    .int("Harus bilangan bulat.")
    .min(0, "Minimal 0 hari.")
    .max(365, "Maksimal 365 hari."),
  isActive: z.boolean(),
});

type CustomerFormValues = z.infer<typeof customerSchema>;

export function CustomerFormDialog({
  open,
  onOpenChange,
  customer,
  onSaved,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  customer: CustomerItem | null;
  onSaved: () => void;
}) {
  const isEdit = Boolean(customer);

  const {
    register,
    handleSubmit,
    reset,
    control,
    setValue,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<CustomerFormValues>({
    resolver: zodResolver(customerSchema),
    defaultValues: {
      code: "",
      name: "",
      picTitle: "Pimpinan",
      picName: "",
      address: "",
      npwp: "",
      phone: "",
      email: "",
      defaultPaymentTerm: "COD",
      defaultTempoDays: 0,
      isActive: true,
    },
  });

  const paymentTerm = useWatch({ control, name: "defaultPaymentTerm" });

  useEffect(() => {
    if (!open) return;

    if (customer) {
      reset({
        code: customer.code,
        name: customer.name,
        picTitle: customer.picTitle,
        picName: customer.picName ?? "",
        address: customer.address,
        npwp: customer.npwp ?? "",
        phone: customer.phone ?? "",
        email: customer.email ?? "",
        defaultPaymentTerm: customer.defaultPaymentTerm,
        defaultTempoDays: customer.defaultTempoDays,
        isActive: customer.isActive,
      });
      return;
    }

    reset({
      code: "",
      name: "",
      picTitle: "Pimpinan",
      picName: "",
      address: "",
      npwp: "",
      phone: "",
      email: "",
      defaultPaymentTerm: "COD",
      defaultTempoDays: 0,
      isActive: true,
    });

    apiFetch<{ code: string }>("/master/customers/next-code")
      .then((res) => setValue("code", res.code))
      .catch(() => {});
  }, [open, customer, reset, setValue]);

  const onSubmit = async (values: CustomerFormValues) => {
    const payload: UpsertCustomerPayload = {
      code: values.code.toUpperCase(),
      name: values.name,
      picTitle: values.picTitle,
      picName: values.picName || null,
      address: values.address,
      npwp: values.npwp || null,
      phone: values.phone || null,
      email: values.email || null,
      defaultPaymentTerm: values.defaultPaymentTerm,
      defaultTempoDays:
        values.defaultPaymentTerm === "TEMPO" ? values.defaultTempoDays || 14 : 0,
      isActive: values.isActive,
    };

    try {
      if (isEdit && customer) {
        await apiFetch<CustomerItem>(`/master/customers/${customer.id}`, {
          method: "PUT",
          body: JSON.stringify(payload),
        });
        toast.success(`Data customer ${payload.name} berhasil diperbarui.`);
      } else {
        await apiFetch<CustomerItem>("/master/customers", {
          method: "POST",
          body: JSON.stringify(payload),
        });
        toast.success(`Customer ${payload.name} berhasil ditambahkan.`);
      }
      onSaved();
      onOpenChange(false);
    } catch (err) {
      const message =
        err instanceof ApiError
          ? err.message
          : "Gagal menyimpan data customer.";
      setError("root", { message });
      toast.error(message);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto rounded-2xl border-slate-200 bg-white sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle className="text-lg font-bold tracking-tight text-slate-900">
            {isEdit ? "Edit Data Customer" : "Tambah Customer Baru"}
          </DialogTitle>
          <DialogDescription className="text-xs text-slate-500">
            Identitas ini digunakan otomatis sebagai tujuan resmi pada Penawaran Harga,
            Delivery Order, dan Invoice PPN 11%.
          </DialogDescription>
        </DialogHeader>

        {errors.root && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
            {errors.root.message}
          </div>
        )}

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
          {/* Baris 1: Kode & Nama */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="space-y-1.5">
              <Label htmlFor="cust-code" className="text-xs font-semibold text-slate-700">
                Kode Customer <span className="text-rose-500">*</span>
              </Label>
              <Input
                id="cust-code"
                placeholder="CUST-004"
                className="erp-num h-10 rounded-xl border-slate-300 uppercase"
                {...register("code")}
              />
              {errors.code && (
                <p className="text-xs text-rose-600">{errors.code.message}</p>
              )}
            </div>

            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="cust-name" className="text-xs font-semibold text-slate-700">
                Nama Perusahaan / Pembeli <span className="text-rose-500">*</span>
              </Label>
              <Input
                id="cust-name"
                placeholder="PT. CONTOH ENERGI NUSANTARA"
                className="h-10 rounded-xl border-slate-300"
                {...register("name")}
              />
              {errors.name && (
                <p className="text-xs text-rose-600">{errors.name.message}</p>
              )}
            </div>
          </div>

          {/* Baris 2: NPWP & Jabatan Kop */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="cust-npwp" className="text-xs font-semibold text-slate-700">
                NPWP Pembeli
              </Label>
              <Input
                id="cust-npwp"
                placeholder="00.000.000.0-000.000"
                className="erp-num h-10 rounded-xl border-slate-300"
                {...register("npwp")}
              />
            </div>

            <div className="space-y-1.5">
              <Label
                htmlFor="cust-pic-title"
                className="text-xs font-semibold text-slate-700"
              >
                Jabatan Penerima (Kop Surat) <span className="text-rose-500">*</span>
              </Label>
              <Input
                id="cust-pic-title"
                placeholder="Pimpinan / Direktur / Purchasing"
                className="h-10 rounded-xl border-slate-300"
                {...register("picTitle")}
              />
              {errors.picTitle && (
                <p className="text-xs text-rose-600">{errors.picTitle.message}</p>
              )}
            </div>
          </div>

          {/* Baris 3: Alamat */}
          <div className="space-y-1.5">
            <Label htmlFor="cust-address" className="text-xs font-semibold text-slate-700">
              Alamat Lengkap <span className="text-rose-500">*</span>
            </Label>
            <textarea
              id="cust-address"
              rows={3}
              placeholder="Alamat lengkap pengiriman atau penagihan..."
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/10"
              {...register("address")}
            />
            {errors.address && (
              <p className="text-xs text-rose-600">{errors.address.message}</p>
            )}
          </div>

          {/* Baris 4: Kontak PIC */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="space-y-1.5">
              <Label htmlFor="cust-pic-name" className="text-xs font-semibold text-slate-700">
                Nama PIC
              </Label>
              <Input
                id="cust-pic-name"
                placeholder="Nama kontak"
                className="h-10 rounded-xl border-slate-300"
                {...register("picName")}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="cust-phone" className="text-xs font-semibold text-slate-700">
                Telepon / WhatsApp
              </Label>
              <Input
                id="cust-phone"
                placeholder="0812-xxxx-xxxx"
                className="erp-num h-10 rounded-xl border-slate-300"
                {...register("phone")}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="cust-email" className="text-xs font-semibold text-slate-700">
                Email
              </Label>
              <Input
                id="cust-email"
                type="email"
                placeholder="finance@mitra.co.id"
                className="h-10 rounded-xl border-slate-300"
                {...register("email")}
              />
              {errors.email && (
                <p className="text-xs text-rose-600">{errors.email.message}</p>
              )}
            </div>
          </div>

          {/* Baris 5: Termin Pembayaran & Status */}
          <div className="grid grid-cols-1 gap-4 rounded-xl border border-slate-200/80 bg-slate-50/70 p-4 sm:grid-cols-3">
            <div className="space-y-1.5">
              <Label htmlFor="cust-term" className="text-xs font-semibold text-slate-700">
                Termin Default
              </Label>
              <select
                id="cust-term"
                className="h-10 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
                {...register("defaultPaymentTerm")}
              >
                <option value="COD">COD / Tunai (DO Putih)</option>
                <option value="TEMPO">TEMPO (DO Merah)</option>
              </select>
            </div>

            {paymentTerm === "TEMPO" && (
              <div className="space-y-1.5">
                <Label
                  htmlFor="cust-tempo"
                  className="text-xs font-semibold text-slate-700"
                >
                  Jatuh Tempo (Hari)
                </Label>
                <Input
                  id="cust-tempo"
                  type="number"
                  min={1}
                  max={365}
                  className="erp-num h-10 rounded-xl border-slate-300 bg-white"
                  {...register("defaultTempoDays", {
                    setValueAs: (v) =>
                      v === "" || Number.isNaN(Number(v)) ? 14 : Number(v),
                  })}
                />
                {errors.defaultTempoDays && (
                  <p className="text-xs text-rose-600">
                    {errors.defaultTempoDays.message}
                  </p>
                )}
              </div>
            )}

            <div className="flex items-end pb-2">
              <label className="inline-flex cursor-pointer items-center gap-2.5 text-sm font-medium text-slate-700">
                <input
                  type="checkbox"
                  className="h-4 w-4 rounded border-slate-300 accent-slate-900"
                  {...register("isActive")}
                />
                <span>Status Aktif</span>
              </label>
            </div>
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
                  : "Simpan Customer"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

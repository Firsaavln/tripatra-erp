"use client";

import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { apiFetch, ApiError } from "@/lib/api";
import type {
  DriverItem,
  UpsertDriverPayload,
  UpsertVehiclePayload,
  VehicleItem,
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

const vehicleSchema = z.object({
  plateNumber: z.string().trim().min(3, "Nomor polisi minimal 3 karakter.").max(30),
  vehicleType: z.string().trim().min(2, "Jenis armada wajib diisi.").max(60),
  capacityLiter: z.number().min(1, "Kapasitas harus lebih dari 0 liter.").max(500_000),
  isActive: z.boolean(),
});

type VehicleFormValues = z.infer<typeof vehicleSchema>;

export function VehicleFormDialog({
  open,
  onOpenChange,
  vehicle,
  onSaved,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  vehicle: VehicleItem | null;
  onSaved: () => void;
}) {
  const isEdit = Boolean(vehicle);

  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<VehicleFormValues>({
    resolver: zodResolver(vehicleSchema),
    defaultValues: {
      plateNumber: "",
      vehicleType: "TRUK TANGKI",
      capacityLiter: 5000,
      isActive: true,
    },
  });

  useEffect(() => {
    if (!open) return;
    if (vehicle) {
      reset({
        plateNumber: vehicle.plateNumber,
        vehicleType: vehicle.vehicleType,
        capacityLiter: vehicle.capacityLiter,
        isActive: vehicle.isActive,
      });
    } else {
      reset({
        plateNumber: "",
        vehicleType: "TRUK TANGKI",
        capacityLiter: 5000,
        isActive: true,
      });
    }
  }, [open, vehicle, reset]);

  const onSubmit = async (values: VehicleFormValues) => {
    const payload: UpsertVehiclePayload = {
      plateNumber: values.plateNumber.toUpperCase(),
      vehicleType: values.vehicleType.toUpperCase(),
      capacityLiter: values.capacityLiter,
      isActive: values.isActive,
    };

    try {
      if (isEdit && vehicle) {
        await apiFetch<VehicleItem>(`/master/fleet/vehicles/${vehicle.id}`, {
          method: "PUT",
          body: JSON.stringify(payload),
        });
        toast.success(`Armada ${payload.plateNumber} berhasil diperbarui.`);
      } else {
        await apiFetch<VehicleItem>("/master/fleet/vehicles", {
          method: "POST",
          body: JSON.stringify(payload),
        });
        toast.success(`Armada ${payload.plateNumber} berhasil ditambahkan.`);
      }
      onSaved();
      onOpenChange(false);
    } catch (err) {
      const message =
        err instanceof ApiError ? err.message : "Gagal menyimpan data armada.";
      setError("root", { message });
      toast.error(message);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="rounded-2xl border-slate-200 bg-white sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="text-lg font-bold tracking-tight text-slate-900">
            {isEdit ? "Edit Armada Tangki" : "Tambah Armada Tangki"}
          </DialogTitle>
          <DialogDescription className="text-xs text-slate-500">
            Data nomor polisi dan jenis kendaraan dicetak otomatis pada Surat Jalan (DO).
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
              <Label htmlFor="veh-plate" className="text-xs font-semibold text-slate-700">
                Nomor Polisi <span className="text-rose-500">*</span>
              </Label>
              <Input
                id="veh-plate"
                placeholder="BN 8462 PX"
                className="erp-num h-10 rounded-xl border-slate-300 uppercase"
                {...register("plateNumber")}
              />
              {errors.plateNumber && (
                <p className="text-xs text-rose-600">{errors.plateNumber.message}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="veh-cap" className="text-xs font-semibold text-slate-700">
                Kapasitas Tangki (Liter) <span className="text-rose-500">*</span>
              </Label>
              <Input
                id="veh-cap"
                type="number"
                min={1}
                step="100"
                className="erp-num h-10 rounded-xl border-slate-300"
                {...register("capacityLiter", {
                  setValueAs: (v) =>
                    v === "" || Number.isNaN(Number(v)) ? 0 : Number(v),
                })}
              />
              {errors.capacityLiter && (
                <p className="text-xs text-rose-600">{errors.capacityLiter.message}</p>
              )}
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="veh-type" className="text-xs font-semibold text-slate-700">
              Jenis Kendaraan <span className="text-rose-500">*</span>
            </Label>
            <Input
              id="veh-type"
              placeholder="TRUK TANGKI / MOBIL TANGKI 8000L"
              className="h-10 rounded-xl border-slate-300 uppercase"
              {...register("vehicleType")}
            />
            {errors.vehicleType && (
              <p className="text-xs text-rose-600">{errors.vehicleType.message}</p>
            )}
          </div>

          <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 px-4 py-3">
            <label className="inline-flex cursor-pointer items-center gap-2.5 text-xs font-medium text-slate-700">
              <input
                type="checkbox"
                className="h-4 w-4 rounded border-slate-300 accent-slate-900"
                {...register("isActive")}
              />
              <span>Armada aktif dan siap beroperasi</span>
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
                  : "Simpan Armada"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

const driverSchema = z.object({
  name: z.string().trim().min(2, "Nama pengemudi minimal 2 karakter.").max(120),
  phone: z.string().trim().max(40),
  licenseNumber: z.string().trim().max(60),
  isActive: z.boolean(),
});

type DriverFormValues = z.infer<typeof driverSchema>;

export function DriverFormDialog({
  open,
  onOpenChange,
  driver,
  onSaved,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  driver: DriverItem | null;
  onSaved: () => void;
}) {
  const isEdit = Boolean(driver);

  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<DriverFormValues>({
    resolver: zodResolver(driverSchema),
    defaultValues: {
      name: "",
      phone: "",
      licenseNumber: "",
      isActive: true,
    },
  });

  useEffect(() => {
    if (!open) return;
    if (driver) {
      reset({
        name: driver.name,
        phone: driver.phone ?? "",
        licenseNumber: driver.licenseNumber ?? "",
        isActive: driver.isActive,
      });
    } else {
      reset({ name: "", phone: "", licenseNumber: "", isActive: true });
    }
  }, [open, driver, reset]);

  const onSubmit = async (values: DriverFormValues) => {
    const payload: UpsertDriverPayload = {
      name: values.name.toUpperCase(),
      phone: values.phone || null,
      licenseNumber: values.licenseNumber ? values.licenseNumber.toUpperCase() : null,
      isActive: values.isActive,
    };

    try {
      if (isEdit && driver) {
        await apiFetch<DriverItem>(`/master/fleet/drivers/${driver.id}`, {
          method: "PUT",
          body: JSON.stringify(payload),
        });
        toast.success(`Data supir ${payload.name} berhasil diperbarui.`);
      } else {
        await apiFetch<DriverItem>("/master/fleet/drivers", {
          method: "POST",
          body: JSON.stringify(payload),
        });
        toast.success(`Supir ${payload.name} berhasil ditambahkan.`);
      }
      onSaved();
      onOpenChange(false);
    } catch (err) {
      const message =
        err instanceof ApiError ? err.message : "Gagal menyimpan data pengemudi.";
      setError("root", { message });
      toast.error(message);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="rounded-2xl border-slate-200 bg-white sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="text-lg font-bold tracking-tight text-slate-900">
            {isEdit ? "Edit Data Pengemudi" : "Tambah Pengemudi Baru"}
          </DialogTitle>
          <DialogDescription className="text-xs text-slate-500">
            Nama pengemudi akan dipilih pada Surat Jalan (Delivery Order) dan tercetak
            di kolom tanda tangan supir.
          </DialogDescription>
        </DialogHeader>

        {errors.root && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
            {errors.root.message}
          </div>
        )}

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
          <div className="space-y-1.5">
            <Label htmlFor="drv-name" className="text-xs font-semibold text-slate-700">
              Nama Pengemudi <span className="text-rose-500">*</span>
            </Label>
            <Input
              id="drv-name"
              placeholder="ADUL / BUDI SANTOSO"
              className="h-10 rounded-xl border-slate-300 uppercase"
              {...register("name")}
            />
            {errors.name && (
              <p className="text-xs text-rose-600">{errors.name.message}</p>
            )}
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="drv-phone" className="text-xs font-semibold text-slate-700">
                No. Telepon / WhatsApp
              </Label>
              <Input
                id="drv-phone"
                placeholder="0812-xxxx-xxxx"
                className="erp-num h-10 rounded-xl border-slate-300"
                {...register("phone")}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="drv-sim" className="text-xs font-semibold text-slate-700">
                Nomor SIM (B1 / B2)
              </Label>
              <Input
                id="drv-sim"
                placeholder="Opsional"
                className="erp-num h-10 rounded-xl border-slate-300 uppercase"
                {...register("licenseNumber")}
              />
            </div>
          </div>

          <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 px-4 py-3">
            <label className="inline-flex cursor-pointer items-center gap-2.5 text-xs font-medium text-slate-700">
              <input
                type="checkbox"
                className="h-4 w-4 rounded border-slate-300 accent-slate-900"
                {...register("isActive")}
              />
              <span>Pengemudi aktif bertugas</span>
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
                  : "Simpan Pengemudi"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

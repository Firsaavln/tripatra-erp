"use client";

import { useEffect } from "react";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { Truck, UserCheck } from "lucide-react";
import { apiFetch, ApiError } from "@/lib/api";
import { formatLiter, formatNumber } from "@/lib/format";
import type {
  DriverItem,
  UpsertDriverPayload,
  UpsertVehiclePayload,
  VehicleItem,
} from "@/types/master";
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
    control,
    handleSubmit,
    reset,
    setValue,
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

  const watchedPlate = useWatch({ control, name: "plateNumber" }) || "";
  const watchedCap = useWatch({ control, name: "capacityLiter" }) || 0;
  const watchedActive = useWatch({ control, name: "isActive" });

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
            icon={Truck}
            tone={isEdit ? "blue" : "slate"}
            title={isEdit ? "Edit Armada Tangki" : "Tambah Armada Tangki"}
            subtitle="Nomor polisi, jenis armada, dan kapasitas dipakai untuk validasi muatan pada Delivery Order (DO)."
            badge={isEdit ? vehicle?.plateNumber : "Armada Baru"}
            badgeTone={isEdit ? "blue" : "emerald"}
          />

          <EnterpriseDialogBody>
            {errors.root && (
              <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-700">
                {errors.root.message}
              </div>
            )}

            <FormSection
              step={1}
              title="Identitas & Kapasitas Tangki"
              description="Kapasitas menjadi batas acuan meteran muatan saat penerbitan Surat Jalan"
            >
              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                <FieldGroup
                  htmlFor="veh-plate"
                  label="Nomor Polisi"
                  required
                  error={errors.plateNumber?.message}
                >
                  <input
                    id="veh-plate"
                    placeholder="BN 8462 PX"
                    className={`${enterpriseInputClass} erp-num font-bold uppercase`}
                    {...register("plateNumber")}
                  />
                </FieldGroup>

                <FieldGroup
                  htmlFor="veh-cap"
                  label="Kapasitas Tangki"
                  required
                  error={errors.capacityLiter?.message}
                >
                  <InputWithAdornment suffix="Liter">
                    <input
                      id="veh-cap"
                      type="number"
                      min={1}
                      step="100"
                      className="erp-num h-full w-full bg-transparent px-3 text-sm font-bold text-slate-900 focus:outline-none"
                      {...register("capacityLiter", {
                        setValueAs: (v) =>
                          v === "" || Number.isNaN(Number(v)) ? 0 : Number(v),
                      })}
                    />
                  </InputWithAdornment>
                </FieldGroup>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[10.5px] font-semibold text-slate-400">
                  Preset kapasitas:
                </span>
                {[5000, 8000, 10000, 16000].map((vol) => (
                  <button
                    key={vol}
                    type="button"
                    onClick={() =>
                      setValue("capacityLiter", vol, {
                        shouldDirty: true,
                        shouldValidate: true,
                      })
                    }
                    className={`erp-num rounded-md border px-2 py-0.5 text-[10.5px] font-semibold transition ${
                      watchedCap === vol
                        ? "border-slate-900 bg-slate-900 text-white"
                        : "border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100"
                    }`}
                  >
                    {formatNumber(vol)} L
                  </button>
                ))}
              </div>

              <FieldGroup
                htmlFor="veh-type"
                label="Jenis Kendaraan"
                required
                error={errors.vehicleType?.message}
              >
                <div className="space-y-1.5">
                  <input
                    id="veh-type"
                    placeholder="TRUK TANGKI / MOBIL TANGKI 8000L"
                    className={`${enterpriseInputClass} uppercase`}
                    {...register("vehicleType")}
                  />
                  <div className="flex flex-wrap gap-1">
                    {["TRUK TANGKI", "MOBIL TANGKI", "TRUK TANGKI SKID"].map((t) => (
                      <button
                        key={t}
                        type="button"
                        onClick={() =>
                          setValue("vehicleType", t, {
                            shouldDirty: true,
                            shouldValidate: true,
                          })
                        }
                        className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-[10px] font-semibold text-slate-600 transition hover:border-slate-300 hover:bg-slate-100 hover:text-slate-900"
                      >
                        {t}
                      </button>
                    ))}
                  </div>
                </div>
              </FieldGroup>
            </FormSection>

            <FormSection
              step={2}
              title="Status Kesiapan Armada"
              description="Nonaktifkan sementara jika armada sedang perbaikan/docking"
            >
              <ToggleSwitchCard
                title="Armada Aktif & Siap Beroperasi"
                description="Armada nonaktif disembunyikan dari daftar pilihan saat membuat DO baru."
                checked={Boolean(watchedActive)}
                tone="emerald"
                onChange={(next) =>
                  setValue("isActive", next, { shouldDirty: true })
                }
              />
            </FormSection>
          </EnterpriseDialogBody>

          <EnterpriseDialogFooter
            leftSlot={
              <span className="erp-num font-semibold text-slate-700">
                {watchedPlate.trim().toUpperCase() || "NOPOL"} ·{" "}
                {formatLiter(watchedCap)}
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
                  : "Simpan Armada"}
            </Button>
          </EnterpriseDialogFooter>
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
    control,
    handleSubmit,
    reset,
    setValue,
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

  const watchedActive = useWatch({ control, name: "isActive" });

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
      <DialogContent
        showCloseButton={false}
        className="flex max-h-[92dvh] flex-col gap-0 overflow-hidden p-0 sm:max-w-lg"
      >
        <form
          onSubmit={handleSubmit(onSubmit)}
          className="flex min-h-0 flex-1 flex-col"
          noValidate
        >
          <EnterpriseDialogHeader
            icon={UserCheck}
            tone={isEdit ? "blue" : "slate"}
            title={isEdit ? "Edit Data Pengemudi" : "Tambah Pengemudi Baru"}
            subtitle="Nama pengemudi dipilih pada Delivery Order (DO) dan tercetak di kolom tanda tangan supir."
            badge={isEdit ? "Edit Supir" : "Supir Baru"}
            badgeTone={isEdit ? "blue" : "emerald"}
          />

          <EnterpriseDialogBody>
            {errors.root && (
              <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-700">
                {errors.root.message}
              </div>
            )}

            <FormSection
              step={1}
              title="Identitas & Legalitas Pengemudi"
              description="Pastikan nomor kontak aktif untuk koordinasi bongkar muat di lapangan"
            >
              <FieldGroup
                htmlFor="drv-name"
                label="Nama Pengemudi"
                required
                error={errors.name?.message}
              >
                <input
                  id="drv-name"
                  placeholder="ADUL / BUDI SANTOSO"
                  className={`${enterpriseInputClass} uppercase`}
                  {...register("name")}
                />
              </FieldGroup>

              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                <FieldGroup htmlFor="drv-phone" label="No. Telepon / WhatsApp">
                  <input
                    id="drv-phone"
                    placeholder="0812-xxxx-xxxx"
                    className={`${enterpriseInputClass} erp-num`}
                    {...register("phone")}
                  />
                </FieldGroup>

                <FieldGroup htmlFor="drv-sim" label="Nomor SIM (B1 / B2)">
                  <input
                    id="drv-sim"
                    placeholder="Opsional"
                    className={`${enterpriseInputClass} erp-num uppercase`}
                    {...register("licenseNumber")}
                  />
                </FieldGroup>
              </div>
            </FormSection>

            <FormSection
              step={2}
              title="Status Penugasan"
              description="Nonaktifkan bila pengemudi sedang cuti panjang atau sudah tidak aktif"
            >
              <ToggleSwitchCard
                title="Pengemudi Aktif Bertugas"
                description="Hanya pengemudi aktif yang muncul pada dropdown penerbitan Surat Jalan."
                checked={Boolean(watchedActive)}
                tone="emerald"
                onChange={(next) =>
                  setValue("isActive", next, { shouldDirty: true })
                }
              />
            </FormSection>
          </EnterpriseDialogBody>

          <EnterpriseDialogFooter>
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
                  : "Simpan Pengemudi"}
            </Button>
          </EnterpriseDialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

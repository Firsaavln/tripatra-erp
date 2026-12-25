"use client";

import { useEffect } from "react";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { Building2 } from "lucide-react";
import { apiFetch, ApiError } from "@/lib/api";
import type { CustomerItem, UpsertCustomerPayload } from "@/types/master";
import {
  EnterpriseDialogBody,
  EnterpriseDialogFooter,
  EnterpriseDialogHeader,
  FieldGroup,
  FormSection,
  InputWithAdornment,
  SegmentedControl,
  ToggleSwitchCard,
  enterpriseInputClass,
  enterpriseTextareaClass,
} from "@/components/layout/FormPrimitives";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";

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
  const watchedTempoDays = useWatch({ control, name: "defaultTempoDays" }) ?? 0;
  const watchedActive = useWatch({ control, name: "isActive" });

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
      <DialogContent
        showCloseButton={false}
        className="flex max-h-[92dvh] flex-col gap-0 overflow-hidden p-0 sm:max-w-2xl"
      >
        <form
          onSubmit={handleSubmit(onSubmit)}
          className="flex min-h-0 flex-1 flex-col"
          noValidate
        >
          <EnterpriseDialogHeader
            icon={Building2}
            tone={isEdit ? "blue" : "slate"}
            title={isEdit ? "Edit Data Customer" : "Tambah Customer Baru"}
            subtitle="Identitas ini digunakan otomatis sebagai tujuan resmi pada SPH, Delivery Order, dan Invoice PPN 11%."
            badge={isEdit ? customer?.code : "Mitra Baru"}
            badgeTone={isEdit ? "blue" : "emerald"}
          />

          <EnterpriseDialogBody>
            {errors.root && (
              <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-700">
                {errors.root.message}
              </div>
            )}

            {/* Section 1: Identitas & Pajak */}
            <FormSection
              step={1}
              title="Identitas Perusahaan & Pajak"
              description="Kode mitra terisi otomatis dan dapat disesuaikan sesuai standar internal"
            >
              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-12">
                <FieldGroup
                  htmlFor="cust-code"
                  label="Kode Customer"
                  required
                  error={errors.code?.message}
                  className="sm:col-span-4"
                >
                  <input
                    id="cust-code"
                    placeholder="CUST-004"
                    className={`${enterpriseInputClass} erp-num uppercase`}
                    {...register("code")}
                  />
                </FieldGroup>

                <FieldGroup
                  htmlFor="cust-name"
                  label="Nama Perusahaan / Pembeli"
                  required
                  error={errors.name?.message}
                  className="sm:col-span-8"
                >
                  <input
                    id="cust-name"
                    placeholder="PT. CONTOH ENERGI NUSANTARA"
                    className={enterpriseInputClass}
                    {...register("name")}
                  />
                </FieldGroup>
              </div>

              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                <FieldGroup
                  htmlFor="cust-npwp"
                  label="NPWP Pembeli"
                  hint="Tercetak otomatis pada faktur pajak / Invoice"
                >
                  <input
                    id="cust-npwp"
                    placeholder="00.000.000.0-000.000"
                    className={`${enterpriseInputClass} erp-num`}
                    {...register("npwp")}
                  />
                </FieldGroup>

                <FieldGroup
                  htmlFor="cust-pic-title"
                  label="Jabatan Penerima (Kop Surat)"
                  required
                  error={errors.picTitle?.message}
                >
                  <div className="space-y-1.5">
                    <input
                      id="cust-pic-title"
                      placeholder="Pimpinan / Direktur / Purchasing"
                      className={enterpriseInputClass}
                      {...register("picTitle")}
                    />
                    <div className="flex flex-wrap gap-1">
                      {["Pimpinan", "Direktur", "Purchasing"].map((preset) => (
                        <button
                          key={preset}
                          type="button"
                          onClick={() =>
                            setValue("picTitle", preset, {
                              shouldDirty: true,
                              shouldValidate: true,
                            })
                          }
                          className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-[10px] font-semibold text-slate-600 transition hover:border-slate-300 hover:bg-slate-100 hover:text-slate-900"
                        >
                          {preset}
                        </button>
                      ))}
                    </div>
                  </div>
                </FieldGroup>
              </div>
            </FormSection>

            {/* Section 2: Alamat & Kontak PIC */}
            <FormSection
              step={2}
              title="Alamat Pengiriman & Kontak PIC"
              description="Digunakan sebagai default lokasi bongkar dan pengiriman dokumen penagihan"
            >
              <FieldGroup
                htmlFor="cust-address"
                label="Alamat Lengkap"
                required
                error={errors.address?.message}
              >
                <textarea
                  id="cust-address"
                  rows={3}
                  placeholder="Alamat lengkap pengiriman atau penagihan..."
                  className={enterpriseTextareaClass}
                  {...register("address")}
                />
              </FieldGroup>

              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
                <FieldGroup htmlFor="cust-pic-name" label="Nama PIC">
                  <input
                    id="cust-pic-name"
                    placeholder="Nama kontak"
                    className={enterpriseInputClass}
                    {...register("picName")}
                  />
                </FieldGroup>

                <FieldGroup htmlFor="cust-phone" label="Telepon / WhatsApp">
                  <input
                    id="cust-phone"
                    placeholder="0812-xxxx-xxxx"
                    className={`${enterpriseInputClass} erp-num`}
                    {...register("phone")}
                  />
                </FieldGroup>

                <FieldGroup
                  htmlFor="cust-email"
                  label="Email"
                  error={errors.email?.message}
                >
                  <input
                    id="cust-email"
                    type="email"
                    placeholder="finance@mitra.co.id"
                    className={enterpriseInputClass}
                    {...register("email")}
                  />
                </FieldGroup>
              </div>
            </FormSection>

            {/* Section 3: Termin Default & Status */}
            <FormSection
              step={3}
              title="Termin Pembayaran Default & Status"
              description="Menentukan warna lembar Surat Jalan (DO) dan jatuh tempo Invoice secara otomatis"
            >
              <div className="space-y-3.5">
                <div className="space-y-1.5">
                  <span className="block text-xs font-semibold text-slate-700">
                    Skema Termin Default
                  </span>
                  <SegmentedControl
                    value={paymentTerm ?? "COD"}
                    onChange={(next) => {
                      setValue("defaultPaymentTerm", next, { shouldDirty: true });
                      if (next === "TEMPO" && watchedTempoDays <= 0) {
                        setValue("defaultTempoDays", 14, { shouldDirty: true });
                      }
                      if (next === "COD") {
                        setValue("defaultTempoDays", 0, { shouldDirty: true });
                      }
                    }}
                    options={[
                      {
                        value: "COD",
                        label: "COD / Tunai (DO Putih)",
                        description: "Pelunasan langsung saat atau sebelum bongkar",
                      },
                      {
                        value: "TEMPO",
                        label: "TEMPO / Kredit (DO Merah)",
                        description: "Penagihan berkala sesuai hari jatuh tempo",
                      },
                    ]}
                  />
                </div>

                {paymentTerm === "TEMPO" && (
                  <FieldGroup
                    htmlFor="cust-tempo"
                    label="Lama Jatuh Tempo Default"
                    error={errors.defaultTempoDays?.message}
                  >
                    <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                      <div className="sm:w-44">
                        <InputWithAdornment suffix="Hari">
                          <input
                            id="cust-tempo"
                            type="number"
                            min={1}
                            max={365}
                            className="erp-num h-full w-full bg-transparent px-3 text-sm font-bold text-slate-900 focus:outline-none"
                            {...register("defaultTempoDays", {
                              setValueAs: (v) =>
                                v === "" || Number.isNaN(Number(v)) ? 14 : Number(v),
                            })}
                          />
                        </InputWithAdornment>
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        {[7, 14, 30, 45].map((days) => (
                          <button
                            key={days}
                            type="button"
                            onClick={() =>
                              setValue("defaultTempoDays", days, {
                                shouldDirty: true,
                                shouldValidate: true,
                              })
                            }
                            className={`erp-num rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold transition ${
                              watchedTempoDays === days
                                ? "border-slate-900 bg-slate-900 text-white"
                                : "border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100"
                            }`}
                          >
                            {days} Hr
                          </button>
                        ))}
                      </div>
                    </div>
                  </FieldGroup>
                )}

                <ToggleSwitchCard
                  title="Status Mitra Aktif"
                  description="Nonaktifkan bila mitra sudah tidak beroperasi agar tidak muncul pada pilihan transaksi baru."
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
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={`rounded-md px-2 py-0.5 text-[10.5px] font-bold uppercase ${
                    paymentTerm === "TEMPO"
                      ? "bg-rose-50 text-rose-700 ring-1 ring-inset ring-rose-200"
                      : "bg-slate-100 text-slate-700 ring-1 ring-inset ring-slate-200"
                  }`}
                >
                  {paymentTerm === "TEMPO"
                    ? `TEMPO ${watchedTempoDays || 14} Hari`
                    : "COD / Tunai"}
                </span>
                <span className="text-[11px] text-slate-500">
                  {watchedActive ? "Tampil di transaksi baru" : "Disembunyikan dari transaksi"}
                </span>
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
                  : "Simpan Customer"}
            </Button>
          </EnterpriseDialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

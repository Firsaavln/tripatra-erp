"use client";

import { useEffect } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { Building2, Phone, Save, ShieldAlert } from "lucide-react";
import { apiFetch, ApiError } from "@/lib/api";
import { hasPermission } from "@/lib/permissions";
import type { AuthUser } from "@/types/api";
import type {
  CompanySetting,
  UpdateCompanySettingPayload,
} from "@/types/master";
import { PageHeader, SectionCard } from "@/components/layout/PagePrimitives";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";

const settingsSchema = z.object({
  companyName: z.string().trim().min(2, "Nama perusahaan wajib diisi.").max(150),
  tagline: z.string().trim().max(150),
  address: z.string().trim().min(5, "Alamat wajib diisi.").max(500),
  city: z.string().trim().min(2, "Kota wajib diisi.").max(80),
  npwp: z.string().trim().min(5, "NPWP wajib diisi.").max(40),
  phonePrimary: z.string().trim().min(5, "Telepon utama wajib diisi.").max(40),
  phoneSecondary: z.string().trim().max(40),
  complaintPhone: z.string().trim().max(40),
  directorName: z.string().trim().min(2, "Nama direktur wajib diisi.").max(120),
  directorTitle: z.string().trim().min(2, "Jabatan penandatangan wajib diisi.").max(60),
  defaultPpnRate: z.number().min(0, "Minimal 0%.").max(100, "Maksimal 100%."),
});

type SettingsFormValues = z.infer<typeof settingsSchema>;

export default function CompanySettingsPage() {
  const queryClient = useQueryClient();

  const { data: currentUser, isLoading: isAuthLoading } = useQuery({
    queryKey: ["auth-me"],
    queryFn: () => apiFetch<AuthUser>("/auth/me"),
  });

  const canManageCompany = hasPermission(currentUser, "master.company.manage");

  const { data: setting, isLoading } = useQuery({
    queryKey: ["company-settings"],
    queryFn: () => apiFetch<CompanySetting>("/master/company-settings"),
    enabled: canManageCompany,
  });

  const {
    register,
    handleSubmit,
    reset,
    control,
    formState: { errors, isSubmitting, isDirty },
  } = useForm<SettingsFormValues>({
    resolver: zodResolver(settingsSchema),
    defaultValues: {
      companyName: "",
      tagline: "",
      address: "",
      city: "",
      npwp: "",
      phonePrimary: "",
      phoneSecondary: "",
      complaintPhone: "",
      directorName: "",
      directorTitle: "DIREKTUR",
      defaultPpnRate: 11,
    },
  });

  useEffect(() => {
    if (!setting) return;
    reset({
      companyName: setting.companyName,
      tagline: setting.tagline ?? "",
      address: setting.address,
      city: setting.city,
      npwp: setting.npwp,
      phonePrimary: setting.phonePrimary,
      phoneSecondary: setting.phoneSecondary ?? "",
      complaintPhone: setting.complaintPhone ?? "",
      directorName: setting.directorName,
      directorTitle: setting.directorTitle,
      defaultPpnRate: setting.defaultPpnRate,
    });
  }, [setting, reset]);

  const preview = useWatch({ control });

  const onSubmit = async (values: SettingsFormValues) => {
    const payload: UpdateCompanySettingPayload = {
      companyName: values.companyName.toUpperCase(),
      tagline: values.tagline ? values.tagline.toUpperCase() : null,
      address: values.address,
      city: values.city,
      npwp: values.npwp,
      phonePrimary: values.phonePrimary,
      phoneSecondary: values.phoneSecondary || null,
      complaintPhone: values.complaintPhone || null,
      directorName: values.directorName.toUpperCase(),
      directorTitle: values.directorTitle.toUpperCase(),
      defaultPpnRate: values.defaultPpnRate,
    };

    try {
      const updated = await apiFetch<CompanySetting>("/master/company-settings", {
        method: "PUT",
        body: JSON.stringify(payload),
      });
      queryClient.setQueryData(["company-settings"], updated);
      reset({
        companyName: updated.companyName,
        tagline: updated.tagline ?? "",
        address: updated.address,
        city: updated.city,
        npwp: updated.npwp,
        phonePrimary: updated.phonePrimary,
        phoneSecondary: updated.phoneSecondary ?? "",
        complaintPhone: updated.complaintPhone ?? "",
        directorName: updated.directorName,
        directorTitle: updated.directorTitle,
        defaultPpnRate: updated.defaultPpnRate,
      });
      queryClient.invalidateQueries({ queryKey: ["public-branding"] });
      queryClient.invalidateQueries({ queryKey: ["quotation-form-options"] });
      queryClient.invalidateQueries({ queryKey: ["invoice-form-options"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard"] });
      toast.success("Profil perusahaan & kop surat berhasil disimpan.");
    } catch (err) {
      toast.error(
        err instanceof ApiError
          ? err.message
          : "Gagal menyimpan profil perusahaan."
      );
    }
  };

  if (isAuthLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-16 w-full rounded-2xl" />
        <Skeleton className="h-64 w-full rounded-2xl" />
      </div>
    );
  }

  if (!canManageCompany) {
    return (
      <SectionCard>
        <div className="flex flex-col items-center justify-center py-14 text-center">
          <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-50 text-rose-600">
            <ShieldAlert className="h-6 w-6" />
          </div>
          <h2 className="text-base font-bold text-slate-900">Akses Terbatas</h2>
          <p className="mt-1 max-w-md text-xs leading-relaxed text-slate-500">
            Role akun Anda tidak memiliki izin <strong>Kelola Profil Perusahaan</strong>.
            Hubungi Superadmin jika Anda perlu mengubah kop surat, NPWP, atau tarif PPN default.
          </p>
        </div>
      </SectionCard>
    );
  }

  if (isLoading) {
    return (
      <div className="space-y-5">
        <Skeleton className="h-10 w-64 rounded-xl" />
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <Skeleton className="h-[520px] rounded-2xl lg:col-span-7" />
          <Skeleton className="h-[360px] rounded-2xl lg:col-span-5" />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5 3xl:space-y-6">
      <PageHeader
        title="Profil Perusahaan & Kop Surat"
        subtitle="Identitas resmi untuk kop cetakan A4 Penawaran Harga (SPH), Delivery Order (DO), Invoice, dan tarif PPN default"
      />

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 3xl:gap-6">
        {/* Kiri: Form Konfigurasi (7 Kolom) */}
        <SectionCard
          className="lg:col-span-7"
          title="Identitas Legal & Kontak Operasional"
          subtitle="Perubahan langsung diterapkan ke seluruh dokumen baru dan branding aplikasi"
        >
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-5" noValidate>
            <fieldset disabled={!canManageCompany} className="space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="co-name" className="text-xs font-semibold text-slate-700">
                    Nama Resmi Perusahaan <span className="text-rose-500">*</span>
                  </Label>
                  <Input
                    id="co-name"
                    className="h-10 rounded-xl border-slate-300 uppercase"
                    {...register("companyName")}
                  />
                  {errors.companyName && (
                    <p className="text-xs text-rose-600">{errors.companyName.message}</p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="co-tag" className="text-xs font-semibold text-slate-700">
                    Tagline Kop Surat
                  </Label>
                  <Input
                    id="co-tag"
                    className="h-10 rounded-xl border-slate-300 uppercase"
                    {...register("tagline")}
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="co-addr" className="text-xs font-semibold text-slate-700">
                  Alamat Kantor / Pool <span className="text-rose-500">*</span>
                </Label>
                <textarea
                  id="co-addr"
                  rows={2}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/10 disabled:bg-slate-50"
                  {...register("address")}
                />
                {errors.address && (
                  <p className="text-xs text-rose-600">{errors.address.message}</p>
                )}
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div className="space-y-1.5">
                  <Label htmlFor="co-city" className="text-xs font-semibold text-slate-700">
                    Kota (Tanggal Surat) <span className="text-rose-500">*</span>
                  </Label>
                  <Input
                    id="co-city"
                    className="h-10 rounded-xl border-slate-300"
                    {...register("city")}
                  />
                  {errors.city && (
                    <p className="text-xs text-rose-600">{errors.city.message}</p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="co-npwp" className="text-xs font-semibold text-slate-700">
                    NPWP Perusahaan <span className="text-rose-500">*</span>
                  </Label>
                  <Input
                    id="co-npwp"
                    className="erp-num h-10 rounded-xl border-slate-300"
                    {...register("npwp")}
                  />
                  {errors.npwp && (
                    <p className="text-xs text-rose-600">{errors.npwp.message}</p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="co-ppn" className="text-xs font-semibold text-slate-700">
                    Tarif PPN Default (%)
                  </Label>
                  <Input
                    id="co-ppn"
                    type="number"
                    step="0.5"
                    min={0}
                    max={100}
                    className="erp-num h-10 rounded-xl border-slate-300"
                    {...register("defaultPpnRate", {
                      setValueAs: (v) =>
                        v === "" || Number.isNaN(Number(v)) ? 0 : Number(v),
                    })}
                  />
                  {errors.defaultPpnRate && (
                    <p className="text-xs text-rose-600">{errors.defaultPpnRate.message}</p>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div className="space-y-1.5">
                  <Label htmlFor="co-tel1" className="text-xs font-semibold text-slate-700">
                    Telepon Utama <span className="text-rose-500">*</span>
                  </Label>
                  <Input
                    id="co-tel1"
                    className="erp-num h-10 rounded-xl border-slate-300"
                    {...register("phonePrimary")}
                  />
                  {errors.phonePrimary && (
                    <p className="text-xs text-rose-600">{errors.phonePrimary.message}</p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="co-tel2" className="text-xs font-semibold text-slate-700">
                    Telepon Sekunder
                  </Label>
                  <Input
                    id="co-tel2"
                    className="erp-num h-10 rounded-xl border-slate-300"
                    {...register("phoneSecondary")}
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="co-comp" className="text-xs font-semibold text-slate-700">
                    Layanan Pengaduan
                  </Label>
                  <Input
                    id="co-comp"
                    className="erp-num h-10 rounded-xl border-slate-300"
                    {...register("complaintPhone")}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 rounded-xl border border-slate-200/80 bg-slate-50/70 p-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="co-dir" className="text-xs font-semibold text-slate-700">
                    Nama Penandatangan <span className="text-rose-500">*</span>
                  </Label>
                  <Input
                    id="co-dir"
                    className="h-10 rounded-xl border-slate-300 bg-white uppercase"
                    {...register("directorName")}
                  />
                  {errors.directorName && (
                    <p className="text-xs text-rose-600">{errors.directorName.message}</p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="co-title" className="text-xs font-semibold text-slate-700">
                    Jabatan Penandatangan <span className="text-rose-500">*</span>
                  </Label>
                  <Input
                    id="co-title"
                    className="h-10 rounded-xl border-slate-300 bg-white uppercase"
                    {...register("directorTitle")}
                  />
                  {errors.directorTitle && (
                    <p className="text-xs text-rose-600">{errors.directorTitle.message}</p>
                  )}
                </div>
              </div>
            </fieldset>

            <div className="flex items-center justify-end gap-2 border-t border-slate-100 pt-4">
              <Button
                type="submit"
                disabled={isSubmitting || !isDirty}
                className="h-10 gap-2 rounded-xl bg-slate-900 px-5 text-xs font-semibold text-white hover:bg-slate-800"
              >
                <Save className="h-4 w-4" />
                {isSubmitting ? "Menyimpan..." : "Simpan Perubahan"}
              </Button>
            </div>
          </form>
        </SectionCard>

        {/* Kanan: Live Preview Kop Surat & Tanda Tangan (5 Kolom) */}
        <SectionCard
          className="lg:col-span-5"
          title="Pratinjau Kop Surat A4"
          subtitle="Simulasi header dokumen Penawaran, DO, dan Invoice"
        >
          <div className="space-y-5 rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
            {/* Header Kop */}
            <div className="border-b-2 border-slate-900 pb-4">
              <div className="flex items-start gap-3">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/images/logo-icon.png"
                  alt="Logo Perusahaan"
                  className="h-12 w-12 shrink-0 object-contain"
                />

                <div className="min-w-0">
                  <p className="text-sm font-extrabold tracking-tight text-slate-900">
                    {preview.companyName || "PT. TRIPATRA ENERGI SANJAYA"}
                  </p>
                  {preview.tagline && (
                    <p className="text-[10px] font-bold tracking-widest text-blue-700">
                      {preview.tagline}
                    </p>
                  )}
                  <p className="mt-1 text-[11px] leading-snug text-slate-600">
                    {preview.address || "Alamat perusahaan"}
                  </p>
                </div>
              </div>

              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2.5 text-[10px] text-slate-600">
                <span className="erp-num inline-flex items-center gap-1">
                  <Phone className="h-3 w-3 text-slate-400" />
                  {preview.phonePrimary}
                  {preview.phoneSecondary ? ` / ${preview.phoneSecondary}` : ""}
                </span>
                <span className="erp-num font-semibold text-slate-700">
                  NPWP: {preview.npwp}
                </span>
              </div>
            </div>

            {/* Simulasi Footer Tanda Tangan */}
            <div className="flex items-end justify-between gap-4 pt-2 text-[11px]">
              <div className="space-y-1 text-slate-500">
                <p className="inline-flex items-center gap-1 font-medium text-slate-700">
                  <Building2 className="h-3.5 w-3.5 text-slate-400" />
                  PPN Default: <span className="erp-num">{preview.defaultPpnRate ?? 11}%</span>
                </p>
                {preview.complaintPhone && (
                  <p className="erp-num text-[10px]">
                    Pengaduan: {preview.complaintPhone}
                  </p>
                )}
              </div>

              <div className="text-right">
                <p className="text-[10px] text-slate-500">
                  {preview.city || "Pangkalpinang"}, 24 Des 2026
                </p>
                <div className="my-5 ml-auto h-px w-36 bg-slate-200" />
                <p className="font-bold text-slate-900">
                  {preview.directorName || "ULFIN SANJAYA, S.H."}
                </p>
                <p className="text-[10px] font-semibold tracking-wider text-slate-500">
                  {preview.directorTitle || "DIREKTUR"}
                </p>
              </div>
            </div>
          </div>
        </SectionCard>
      </div>
    </div>
  );
}

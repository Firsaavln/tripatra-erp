/* eslint-disable @next/next/no-img-element */
"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import {
  ArrowRight,
  Building2,
  Eye,
  EyeOff,
  FileText,
  Lock,
  Receipt,
  ShieldCheck,
  Truck,
} from "lucide-react";
import { apiFetch, ApiError } from "@/lib/api";
import type { AuthUser, CompanyBranding } from "@/types/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const loginSchema = z.object({
  email: z
    .string()
    .trim()
    .min(1, "Email perusahaan wajib diisi.")
    .email("Format email tidak valid."),
  password: z.string().min(1, "Password wajib diisi."),
});

type LoginFormValues = z.infer<typeof loginSchema>;

export default function LoginPage() {
  const router = useRouter();
  const [showPassword, setShowPassword] = useState(false);

  const { data: branding } = useQuery({
    queryKey: ["public-branding"],
    queryFn: () => apiFetch<CompanyBranding>("/reporting/branding"),
  });

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: "", password: "" },
  });

  const onSubmit = async (values: LoginFormValues) => {
    try {
      const user = await apiFetch<AuthUser>("/auth/login", {
        method: "POST",
        body: JSON.stringify(values),
      });
      toast.success(`Selamat datang, ${user.name}`);
      router.replace("/dashboard");
    } catch (err) {
      const message =
        err instanceof ApiError
          ? err.message
          : "Tidak dapat terhubung ke server API.";
      setError("root", { message });
      toast.error(message);
    }
  };

  const companyName = branding?.companyName ?? "PT. TRIPATRA ENERGI SANJAYA";
  const tagline = branding?.tagline ?? "POOL KONSUMEN & TRANSPORTIR";

  return (
    <div className="min-h-screen bg-[#F8FAFC]">
      <div className="mx-auto grid min-h-screen max-w-[1920px] grid-cols-1 lg:grid-cols-12">
        {/* Panel Kiri: Showcase Identitas Perusahaan (Desktop & TV) */}
        <section className="relative hidden flex-col justify-between overflow-hidden border-r border-slate-200/90 bg-white p-10 xl:p-14 3xl:p-20 lg:col-span-6 lg:flex xl:col-span-7">
          {/* Aksen latar arsitektural sangat halus (mengikuti palet logo Tripatra) */}
          <div
            className="pointer-events-none absolute inset-0"
            style={{
              backgroundImage:
                "radial-gradient(#cbd5e1 1px, transparent 1px), radial-gradient(circle at 92% 8%, rgba(37, 99, 235, 0.08), transparent 42%), radial-gradient(circle at 6% 92%, rgba(239, 68, 68, 0.06), transparent 40%)",
              backgroundSize: "24px 24px, 100% 100%, 100% 100%",
              opacity: 0.75,
            }}
          />

          {/* Top Bar Status Sistem */}
          <div className="relative z-10 flex items-center justify-between gap-4">
            <span className="inline-flex items-center gap-2 rounded-full border border-blue-200/80 bg-blue-50/90 px-3.5 py-1.5 text-xs font-semibold text-blue-700 shadow-2xs">
              <span className="h-2 w-2 rounded-full bg-blue-600" />
              Enterprise Fuel Distribution &amp; Billing ERP
            </span>
            <span className="erp-num rounded-full border border-slate-200 bg-white/90 px-3 py-1 text-[11px] font-semibold text-slate-500">
              Internal Portal
            </span>
          </div>

          {/* Centerpiece: Full Logo Besar + Identitas Perusahaan */}
          <div className="relative z-10 my-auto py-8">
            <div className="flex flex-col items-start gap-6 xl:flex-row xl:items-center">
              <div className="flex h-40 w-40 shrink-0 items-center justify-center rounded-3xl border border-slate-200/90 bg-white p-3.5 shadow-[0_12px_32px_rgba(15,23,42,0.07)] 3xl:h-52 3xl:w-52 3xl:p-5">
                <img
                  src="/images/logo-full.png"
                  alt={companyName}
                  className="h-full w-full object-contain"
                />
              </div>

              <div className="min-w-0 space-y-2.5">
                <div className="flex items-center gap-1.5">
                  <span className="h-1 w-8 rounded-full bg-red-600" />
                  <span className="h-1 w-12 rounded-full bg-blue-700" />
                  <span className="h-1 w-6 rounded-full bg-sky-400" />
                </div>

                <h1 className="text-2xl font-extrabold leading-tight tracking-tight text-slate-900 xl:text-3xl 3xl:text-4xl">
                  {companyName}
                </h1>

                <p className="text-xs font-bold uppercase tracking-[0.2em] text-blue-700 xl:text-sm 3xl:text-base">
                  {tagline}
                </p>

                <p className="max-w-lg pt-1 text-sm leading-relaxed text-slate-600 3xl:text-base">
                  Sistem terpadu untuk pengendalian Penawaran Harga BBM berkala,
                  Delivery Order armada tangki, faktur PPN 11%, hingga pemantauan
                  arus kas &amp; piutang perusahaan.
                </p>
              </div>
            </div>

            {/* 3 Pilar Modul Inti */}
            <div className="mt-10 grid grid-cols-3 gap-4 3xl:gap-5">
              <div className="group rounded-2xl border border-slate-200/90 bg-white/95 p-4 shadow-[0_2px_8px_rgba(15,23,42,0.03)] transition hover:border-blue-200 hover:shadow-md 3xl:p-5">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-50 text-amber-600 ring-1 ring-amber-200/70">
                  <FileText className="h-4 w-4" />
                </div>
                <p className="mt-3 text-xs font-bold text-slate-900 3xl:text-sm">
                  Penawaran Harga (SPH)
                </p>
                <p className="mt-1 text-[11px] leading-relaxed text-slate-500 3xl:text-xs">
                  Harga acuan tgl 1 &amp; 15, cetak A4 ber-watermark &amp; cap resmi.
                </p>
              </div>

              <div className="group rounded-2xl border border-slate-200/90 bg-white/95 p-4 shadow-[0_2px_8px_rgba(15,23,42,0.03)] transition hover:border-sky-200 hover:shadow-md 3xl:p-5">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-sky-50 text-sky-600 ring-1 ring-sky-200/70">
                  <Truck className="h-4 w-4" />
                </div>
                <p className="mt-3 text-xs font-bold text-slate-900 3xl:text-sm">
                  Delivery Order (DO)
                </p>
                <p className="mt-1 text-[11px] leading-relaxed text-slate-500 3xl:text-xs">
                  Kontrol armada, segel tangki, lembar Putih Tunai &amp; Merah Tempo.
                </p>
              </div>

              <div className="group rounded-2xl border border-slate-200/90 bg-white/95 p-4 shadow-[0_2px_8px_rgba(15,23,42,0.03)] transition hover:border-emerald-200 hover:shadow-md 3xl:p-5">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 ring-1 ring-emerald-200/70">
                  <Receipt className="h-4 w-4" />
                </div>
                <p className="mt-3 text-xs font-bold text-slate-900 3xl:text-sm">
                  Invoice &amp; PPN 11%
                </p>
                <p className="mt-1 text-[11px] leading-relaxed text-slate-500 3xl:text-xs">
                  Perhitungan DPP/PPN presisi, Terbilang otomatis &amp; pelunasan.
                </p>
              </div>
            </div>
          </div>

          {/* Footer Legal Perusahaan */}
          <div className="relative z-10 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200/80 pt-5 text-xs text-slate-500">
            <span className="inline-flex max-w-lg items-center gap-2 truncate">
              <Building2 className="h-3.5 w-3.5 shrink-0 text-slate-400" />
              <span className="truncate">
                {branding?.address ?? "Pangkalpinang, Kepulauan Bangka Belitung"}
              </span>
            </span>
            <span className="erp-num font-semibold text-slate-600">
              NPWP: {branding?.npwp ?? "43.671.347.3-304.000"}
            </span>
          </div>
        </section>

        {/* Panel Kanan: Form Login (Semua Perangkat) */}
        <section className="relative flex flex-col justify-center bg-gradient-to-b from-slate-50 to-slate-100/70 px-4 py-10 sm:px-8 md:px-12 lg:col-span-6 xl:col-span-5">
          <div className="mx-auto w-full max-w-[440px] 3xl:max-w-[480px]">
            {/* Brand Header Besar Khusus Mobile & Tablet */}
            <div className="mb-7 flex flex-col items-center text-center lg:hidden">
              <div className="flex h-32 w-32 items-center justify-center rounded-3xl border border-slate-200/90 bg-white p-3 shadow-sm sm:h-36 sm:w-36">
                <img
                  src="/images/logo-full.png"
                  alt={companyName}
                  className="h-full w-full object-contain"
                />
              </div>
              <h1 className="mt-4 text-xl font-extrabold tracking-tight text-slate-900 sm:text-2xl">
                {companyName}
              </h1>
              <p className="mt-1 text-[11px] font-bold uppercase tracking-[0.18em] text-blue-700">
                {tagline}
              </p>
            </div>

            {/* Kartu Login Clean dengan Aksen Triwarna Logo */}
            <div className="overflow-hidden rounded-3xl border border-slate-200/90 bg-white shadow-[0_12px_36px_rgba(15,23,42,0.06)]">
              <div className="h-1.5 w-full bg-gradient-to-r from-red-600 via-blue-700 to-sky-400" />

              <div className="p-6 sm:p-8 3xl:p-9">
                {/* Header Kartu */}
                <div className="mb-6 flex items-center gap-3.5 border-b border-slate-100 pb-5">
                  <div className="hidden h-14 w-14 shrink-0 items-center justify-center rounded-2xl border border-slate-200/80 bg-slate-50/70 p-1.5 lg:flex">
                    <img
                      src="/images/logo-full.png"
                      alt={companyName}
                      className="h-full w-full object-contain"
                    />
                  </div>
                  <div>
                    <h2 className="text-xl font-bold tracking-tight text-slate-900 3xl:text-2xl">
                      Masuk ke Sistem ERP
                    </h2>
                    <p className="mt-0.5 text-xs text-slate-500 3xl:text-sm">
                      Gunakan akun internal perusahaan yang terotorisasi.
                    </p>
                  </div>
                </div>

                {errors.root && (
                  <div className="mb-5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
                    {errors.root.message}
                  </div>
                )}

                <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
                  <div className="space-y-1.5">
                    <Label
                      htmlFor="email"
                      className="text-xs font-semibold text-slate-700 3xl:text-sm"
                    >
                      Email Perusahaan
                    </Label>
                    <Input
                      id="email"
                      type="email"
                      autoComplete="username"
                      placeholder="admin@tripatra.co.id"
                      className="h-11 rounded-xl border-slate-300 bg-slate-50/50 text-sm transition focus:bg-white focus-visible:ring-blue-700 3xl:h-12"
                      {...register("email")}
                    />
                    {errors.email && (
                      <p className="text-xs font-medium text-rose-600">
                        {errors.email.message}
                      </p>
                    )}
                  </div>

                  <div className="space-y-1.5">
                    <Label
                      htmlFor="password"
                      className="text-xs font-semibold text-slate-700 3xl:text-sm"
                    >
                      Password
                    </Label>
                    <div className="relative">
                      <Input
                        id="password"
                        type={showPassword ? "text" : "password"}
                        autoComplete="current-password"
                        placeholder="Masukkan password Anda"
                        className="h-11 rounded-xl border-slate-300 bg-slate-50/50 pr-11 text-sm transition focus:bg-white focus-visible:ring-blue-700 3xl:h-12"
                        {...register("password")}
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((prev) => !prev)}
                        tabIndex={-1}
                        className="absolute top-1.5 right-1.5 flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 transition hover:bg-slate-200/70 hover:text-slate-700 3xl:top-2"
                        aria-label={showPassword ? "Sembunyikan password" : "Lihat password"}
                      >
                        {showPassword ? (
                          <EyeOff className="h-4 w-4" />
                        ) : (
                          <Eye className="h-4 w-4" />
                        )}
                      </button>
                    </div>
                    {errors.password && (
                      <p className="text-xs font-medium text-rose-600">
                        {errors.password.message}
                      </p>
                    )}
                  </div>

                  <Button
                    type="submit"
                    disabled={isSubmitting}
                    className="mt-2 h-11 w-full gap-2 rounded-xl bg-slate-900 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-800 3xl:h-12 3xl:text-base"
                  >
                    {isSubmitting ? (
                      "Memverifikasi Sesi..."
                    ) : (
                      <>
                        <span>Masuk ke Dashboard</span>
                        <ArrowRight className="h-4 w-4" />
                      </>
                    )}
                  </Button>
                </form>

                {/* Trust Footer */}
                <div className="mt-6 flex items-center justify-between border-t border-slate-100 pt-4 text-[11px] text-slate-500">
                  <span className="inline-flex items-center gap-1.5">
                    <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
                    HttpOnly Cookie Auth
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <Lock className="h-3.5 w-3.5 text-slate-400" />
                    Rate-Limit 5x/mnt
                  </span>
                </div>
              </div>
            </div>

            <p className="mt-6 text-center text-xs text-slate-500">
              &copy; {new Date().getFullYear()} {companyName} &middot; Sistem ERP Internal
            </p>
          </div>
        </section>
      </div>
    </div>
  );
}

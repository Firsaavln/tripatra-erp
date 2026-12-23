"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import {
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

  return (
    <div className="min-h-screen bg-[#F8FAFC]">
      <div className="mx-auto grid min-h-screen max-w-[1920px] grid-cols-1 lg:grid-cols-12">
        {/* Panel Kiri: Clean Architectural Overview (Desktop & TV) */}
        <section className="relative hidden flex-col justify-between overflow-hidden border-r border-slate-200/80 bg-white p-10 xl:p-14 3xl:p-20 lg:col-span-6 lg:flex xl:col-span-7">
          {/* Pola latar sangat halus */}
          <div
            className="pointer-events-none absolute inset-0 opacity-70"
            style={{
              backgroundImage:
                "radial-gradient(circle at 85% 15%, rgba(37, 99, 235, 0.06), transparent 45%), radial-gradient(circle at 12% 88%, rgba(245, 158, 11, 0.06), transparent 45%)",
            }}
          />

          {/* Brand Header */}
          <div className="relative z-10 flex items-center gap-3.5">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-slate-900 text-sm font-extrabold tracking-tight text-white shadow-sm">
              TES
            </div>
            <div>
              <p className="text-sm font-bold tracking-tight text-slate-900 3xl:text-base">
                {branding?.companyName ?? "PT. TRIPATRA ENERGI SANJAYA"}
              </p>
              <p className="text-[11px] font-medium uppercase tracking-widest text-slate-500">
                {branding?.tagline ?? "POOL KONSUMEN & TRANSPORTIR"}
              </p>
            </div>
          </div>

          {/* Core Value Proposition */}
          <div className="relative z-10 max-w-xl space-y-6 3xl:max-w-2xl">
            <span className="inline-flex items-center gap-2 rounded-full border border-blue-200/80 bg-blue-50/80 px-3 py-1 text-xs font-semibold text-blue-700">
              <span className="h-1.5 w-1.5 rounded-full bg-blue-600" />
              Enterprise Fuel Distribution &amp; Billing ERP
            </span>

            <h1 className="text-3xl font-bold leading-[1.2] tracking-tight text-slate-900 xl:text-4xl 3xl:text-5xl">
              Operasional Distribusi BBM &amp; Penagihan yang Jelas, Cepat, dan Teraudit.
            </h1>

            <p className="text-sm leading-relaxed text-slate-600 3xl:text-base">
              Kelola siklus bisnis dari Penawaran Harga berkala, Surat Jalan (Delivery Order),
              Faktur PPN 11%, pemantauan piutang, hingga laporan Excel multi-sheet dalam
              satu sistem terpadu yang konsisten di setiap perangkat.
            </p>

            <div className="grid grid-cols-3 gap-4 pt-2">
              <div className="rounded-xl border border-slate-200/90 bg-slate-50/70 p-4">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-50 text-amber-600 ring-1 ring-amber-200/70">
                  <FileText className="h-4 w-4" />
                </div>
                <p className="mt-3 text-xs font-semibold text-slate-900 3xl:text-sm">
                  Penawaran (SPH)
                </p>
                <p className="mt-1 text-[11px] leading-relaxed text-slate-500">
                  Update harga tgl 1 &amp; 15, cetak kop resmi A4
                </p>
              </div>

              <div className="rounded-xl border border-slate-200/90 bg-slate-50/70 p-4">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-sky-50 text-sky-600 ring-1 ring-sky-200/70">
                  <Truck className="h-4 w-4" />
                </div>
                <p className="mt-3 text-xs font-semibold text-slate-900 3xl:text-sm">
                  Delivery Order
                </p>
                <p className="mt-1 text-[11px] leading-relaxed text-slate-500">
                  Armada, segel, lembar Putih Tunai &amp; Merah Tempo
                </p>
              </div>

              <div className="rounded-xl border border-slate-200/90 bg-slate-50/70 p-4">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600 ring-1 ring-emerald-200/70">
                  <Receipt className="h-4 w-4" />
                </div>
                <p className="mt-3 text-xs font-semibold text-slate-900 3xl:text-sm">
                  Invoice &amp; PPN
                </p>
                <p className="mt-1 text-[11px] leading-relaxed text-slate-500">
                  Kalkulasi DPP/PPN presisi, Terbilang &amp; Pelunasan
                </p>
              </div>
            </div>
          </div>

          {/* Footer Legal */}
          <div className="relative z-10 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-5 text-xs text-slate-500">
            <p className="max-w-md truncate">
              {branding?.address ?? "Pangkalpinang, Kepulauan Bangka Belitung"}
            </p>
            <p className="erp-num text-slate-400">
              NPWP: {branding?.npwp ?? "43.671.347.3-304.000"}
            </p>
          </div>
        </section>

        {/* Panel Kanan: Clean Login Card (Semua Perangkat) */}
        <section className="flex flex-col justify-center px-4 py-10 sm:px-8 md:px-12 lg:col-span-6 xl:col-span-5">
          <div className="mx-auto w-full max-w-[420px] 3xl:max-w-[460px]">
            {/* Brand Header Khusus Mobile & Tablet */}
            <div className="mb-8 flex items-center justify-center gap-3 lg:hidden">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-900 text-xs font-extrabold text-white shadow-sm">
                TES
              </div>
              <div className="leading-tight">
                <p className="text-sm font-bold text-slate-900">
                  {branding?.companyName ?? "PT. TRIPATRA ENERGI SANJAYA"}
                </p>
                <p className="text-xs text-slate-500">Tripatra ERP Suite</p>
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-[0_4px_20px_rgba(15,23,42,0.04)] sm:p-8">
              <div className="mb-6">
                <h2 className="text-xl font-bold tracking-tight text-slate-900 3xl:text-2xl">
                  Masuk ke Sistem ERP
                </h2>
                <p className="mt-1 text-xs text-slate-500 3xl:text-sm">
                  Silakan masuk menggunakan akun internal perusahaan Anda.
                </p>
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
                    className="text-xs font-semibold text-slate-700"
                  >
                    Email Perusahaan
                  </Label>
                  <Input
                    id="email"
                    type="email"
                    autoComplete="username"
                    placeholder="admin@tripatra.co.id"
                    className="h-11 rounded-xl border-slate-300 bg-white text-sm focus-visible:ring-slate-900"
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
                    className="text-xs font-semibold text-slate-700"
                  >
                    Password
                  </Label>
                  <div className="relative">
                    <Input
                      id="password"
                      type={showPassword ? "text" : "password"}
                      autoComplete="current-password"
                      placeholder="Masukkan password"
                      className="h-11 rounded-xl border-slate-300 bg-white pr-11 text-sm focus-visible:ring-slate-900"
                      {...register("password")}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      tabIndex={-1}
                      className="absolute top-1.5 right-1.5 flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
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
                  className="mt-2 h-11 w-full rounded-xl bg-slate-900 text-sm font-semibold text-white shadow-xs transition hover:bg-slate-800"
                >
                  {isSubmitting ? "Memverifikasi Sesi..." : "Masuk ke Dashboard"}
                </Button>
              </form>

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

            <p className="mt-6 text-center text-xs text-slate-400">
              &copy; {new Date().getFullYear()}{" "}
              {branding?.companyName ?? "PT. Tripatra Energi Sanjaya"}
            </p>
          </div>
        </section>
      </div>
    </div>
  );
}

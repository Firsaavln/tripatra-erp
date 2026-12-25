"use client";

import { useEffect, useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import {
  CheckCircle2,
  Eye,
  EyeOff,
  ShieldAlert,
  Sparkles,
  UserPlus,
  UserRoundCog,
} from "lucide-react";
import { apiFetch, ApiError } from "@/lib/api";
import type {
  CreateUserPayload,
  RoleItem,
  UpdateUserPayload,
  UserItem,
} from "@/types/users";
import {
  EnterpriseDialogBody,
  EnterpriseDialogFooter,
  EnterpriseDialogHeader,
  FieldGroup,
  FormSection,
  ToggleSwitchCard,
  enterpriseInputClass,
} from "@/components/layout/FormPrimitives";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";

const userSchema = z.object({
  name: z.string().trim().min(2, "Nama minimal 2 karakter.").max(120),
  email: z.string().trim().email("Format email tidak valid.").max(150),
  password: z.string().max(100),
  role: z.string().trim().min(2, "Pilih role pengguna."),
  isActive: z.boolean(),
  reason: z.string().trim().max(500),
});

type UserFormValues = z.infer<typeof userSchema>;

function generateStrongPassword(): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789@#!";
  const arr = new Uint32Array(12);
  window.crypto.getRandomValues(arr);
  return Array.from(arr, (n) => chars[n % chars.length]).join("");
}

export function UserFormDialog({
  open,
  onOpenChange,
  user,
  roles,
  actorRole,
  actorUserId,
  onSaved,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  user: UserItem | null;
  roles: RoleItem[];
  actorRole: string;
  actorUserId: number;
  onSaved: () => void;
}) {
  const isEdit = Boolean(user);
  const isSelf = Boolean(user && user.id === actorUserId);
  const [showPwd, setShowPwd] = useState(false);

  const assignableRoles = roles.filter(
    (r) => actorRole === "superadmin" || r.code !== "superadmin"
  );

  const {
    register,
    control,
    handleSubmit,
    reset,
    setError,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<UserFormValues>({
    resolver: zodResolver(userSchema),
    defaultValues: {
      name: "",
      email: "",
      password: "",
      role: "operasional",
      isActive: true,
      reason: "",
    },
  });

  const watchedRole = useWatch({ control, name: "role" });
  const watchedActive = useWatch({ control, name: "isActive" });

  useEffect(() => {
    if (!open) return;
    if (user) {
      reset({
        name: user.name,
        email: user.email,
        password: "",
        role: user.role,
        isActive: user.isActive,
        reason: "",
      });
    } else {
      const defaultRole =
        assignableRoles.find((r) => r.code === "operasional")?.code ??
        assignableRoles[0]?.code ??
        "viewer";
      reset({
        name: "",
        email: "",
        password: "",
        role: defaultRole,
        isActive: true,
        reason: "",
      });
    }
  }, [open, user, reset]); // eslint-disable-line react-hooks/exhaustive-deps

  const securityChanged =
    isEdit && user ? user.role !== watchedRole || user.isActive !== watchedActive : false;

  const onSubmit = async (values: UserFormValues) => {
    if (!isEdit && values.password.length < 8) {
      setError("password", { message: "Password minimal 8 karakter." });
      return;
    }

    try {
      if (isEdit && user) {
        const payload: UpdateUserPayload = {
          name: values.name,
          email: values.email.toLowerCase(),
          role: values.role,
          isActive: values.isActive,
          reason: values.reason || null,
        };
        await apiFetch<UserItem>(`/users/${user.id}`, {
          method: "PUT",
          body: JSON.stringify(payload),
        });
        toast.success(
          securityChanged
            ? `User ${values.name} diperbarui & sesi lama otomatis dicabut.`
            : `Profil user ${values.name} berhasil diperbarui.`
        );
      } else {
        const payload: CreateUserPayload = {
          name: values.name,
          email: values.email.toLowerCase(),
          password: values.password,
          role: values.role,
          isActive: values.isActive,
        };
        await apiFetch<UserItem>("/users", {
          method: "POST",
          body: JSON.stringify(payload),
        });
        toast.success(`Akun ${values.name} berhasil dibuat.`);
      }
      onSaved();
      handleOpenChange(false);
    } catch (err) {
      const message =
        err instanceof ApiError ? err.message : "Gagal menyimpan data user.";
      setError("root", { message });
      toast.error(message);
    }
  };

  const handleOpenChange = (nextOpen: boolean) => {
    if (!nextOpen) setShowPwd(false);
    onOpenChange(nextOpen);
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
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
            icon={isEdit ? UserRoundCog : UserPlus}
            tone={isEdit ? "blue" : "slate"}
            title={isEdit ? "Edit Akun Pengguna" : "Tambah Akun Pengguna Baru"}
            subtitle={
              isEdit
                ? "Perubahan role atau status aktif langsung mencabut sesi aktif user dan tercatat di Audit Log."
                : "Buat akun internal baru dengan role sesuai pembagian wewenang divisi."
            }
            badge={isEdit ? `Sesi v${user?.tokenVersion ?? 1}` : "Akun Baru"}
            badgeTone={isEdit ? "blue" : "emerald"}
          />

          <EnterpriseDialogBody>
            {errors.root && (
              <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-700">
                {errors.root.message}
              </div>
            )}

            {/* Section 1: Identitas & Kredensial */}
            <FormSection
              step={1}
              title="Identitas & Kredensial Login"
              description="Email digunakan sebagai kredensial login resmi ke Tripatra ERP"
            >
              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                <FieldGroup
                  htmlFor="usr-name"
                  label="Nama Lengkap"
                  required
                  error={errors.name?.message}
                >
                  <input
                    id="usr-name"
                    placeholder="Contoh: Budi Santoso"
                    className={enterpriseInputClass}
                    {...register("name")}
                  />
                </FieldGroup>

                <FieldGroup
                  htmlFor="usr-email"
                  label="Email Login"
                  required
                  error={errors.email?.message}
                >
                  <input
                    id="usr-email"
                    type="email"
                    placeholder="budi@tripatra.co.id"
                    className={enterpriseInputClass}
                    {...register("email")}
                  />
                </FieldGroup>
              </div>

              {!isEdit && (
                <FieldGroup
                  htmlFor="usr-pwd"
                  label="Password Awal"
                  required
                  hint="Minimal 8 karakter — gunakan tombol Buat Otomatis untuk password kuat"
                  error={errors.password?.message}
                >
                  <div className="flex flex-col gap-2 sm:flex-row">
                    <div className="relative flex-1">
                      <input
                        id="usr-pwd"
                        type={showPwd ? "text" : "password"}
                        placeholder="Minimal 8 karakter kombinasi huruf & angka"
                        className={`${enterpriseInputClass} pr-10`}
                        {...register("password")}
                      />
                      <button
                        type="button"
                        onClick={() => setShowPwd((v) => !v)}
                        className="absolute top-2.5 right-3 text-slate-400 hover:text-slate-700"
                        aria-label="Tampilkan password"
                      >
                        {showPwd ? (
                          <EyeOff className="h-4 w-4" />
                        ) : (
                          <Eye className="h-4 w-4" />
                        )}
                      </button>
                    </div>
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => {
                        setValue("password", generateStrongPassword(), {
                          shouldValidate: true,
                          shouldDirty: true,
                        });
                        setShowPwd(true);
                      }}
                      className="h-10 shrink-0 gap-1.5 rounded-xl border-slate-300 bg-white px-3.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      <Sparkles className="h-3.5 w-3.5 text-blue-600" />
                      Buat Otomatis
                    </Button>
                  </div>
                </FieldGroup>
              )}
            </FormSection>

            {/* Section 2: Pemilihan Role (Interactive Role Cards) */}
            <FormSection
              step={2}
              title="Role & Matriks Wewenang"
              description={
                isSelf
                  ? "Role akun sendiri terkunci untuk mencegah self-lockout"
                  : "Pilih satu role yang paling sesuai dengan tanggung jawab harian staf"
              }
            >
              <input type="hidden" {...register("role")} />
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                {assignableRoles.map((r) => {
                  const selected = watchedRole === r.code;
                  return (
                    <button
                      key={r.code}
                      type="button"
                      disabled={isSelf}
                      onClick={() =>
                        setValue("role", r.code, {
                          shouldValidate: true,
                          shouldDirty: true,
                        })
                      }
                      className={`flex flex-col justify-between gap-2 rounded-xl border p-3.5 text-left transition ${
                        selected
                          ? "border-blue-600 bg-blue-50/45 ring-2 ring-blue-600/15"
                          : "border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50/60"
                      } disabled:cursor-not-allowed disabled:opacity-60`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="text-xs font-bold text-slate-900">
                              {r.name}
                            </span>
                            {!r.isSystem && (
                              <span className="rounded bg-violet-100 px-1.5 py-0.5 text-[9px] font-bold uppercase text-violet-700">
                                Custom
                              </span>
                            )}
                          </div>
                          <p className="mt-1 line-clamp-2 text-[11px] leading-relaxed text-slate-500">
                            {r.description || "Custom role organisasi."}
                          </p>
                        </div>
                        {selected && (
                          <CheckCircle2 className="h-4.5 w-4.5 shrink-0 text-blue-600" />
                        )}
                      </div>

                      <div className="flex items-center justify-between border-t border-slate-100 pt-2 text-[10.5px]">
                        <code className="erp-num text-slate-400">{r.code}</code>
                        <span className="erp-num font-bold text-blue-700">
                          {r.permissions.length} izin aktif
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
              {errors.role && (
                <p className="text-[11px] font-medium text-rose-600">
                  {errors.role.message}
                </p>
              )}
            </FormSection>

            {/* Section 3: Status & Audit */}
            <FormSection
              step={3}
              title="Status Akses & Jejak Audit"
              description="Kendali aktivasi akun dan catatan keamanan"
            >
              <ToggleSwitchCard
                title="Status Akun Aktif"
                description="Menonaktifkan akun langsung memutus akses login dari semua perangkat secara real-time."
                checked={Boolean(watchedActive)}
                disabled={isSelf}
                tone="emerald"
                onChange={(next) =>
                  setValue("isActive", next, { shouldDirty: true })
                }
              />

              {isEdit && (
                <FieldGroup
                  htmlFor="usr-reason"
                  label="Alasan Perubahan (Audit Log)"
                  hint="Tercatat permanen pada tab CCTV Audit Log"
                >
                  <input
                    id="usr-reason"
                    placeholder="Contoh: Mutasi divisi ke Finance / Resign per tanggal ..."
                    className={enterpriseInputClass}
                    {...register("reason")}
                  />
                </FieldGroup>
              )}

              {securityChanged && (
                <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50/90 px-3.5 py-3 text-xs leading-relaxed text-amber-900">
                  <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                  <span>
                    <strong>Kill-Switch Aktif:</strong> Versi token sesi user ini akan
                    otomatis dinaikkan sehingga langsung keluar dari seluruh perangkat.
                  </span>
                </div>
              )}
            </FormSection>
          </EnterpriseDialogBody>

          <EnterpriseDialogFooter
            leftSlot={
              isEdit ? (
                <span>
                  Perubahan tercatat otomatis pada <strong>CCTV Audit Log</strong>
                </span>
              ) : (
                <span>Pastikan email &amp; password awal disampaikan secara aman</span>
              )
            }
          >
            <Button
              type="button"
              variant="outline"
              onClick={() => handleOpenChange(false)}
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
                  : "Buat Akun"}
            </Button>
          </EnterpriseDialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

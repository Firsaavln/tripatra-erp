"use client";

import { useEffect, useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { Eye, EyeOff, ShieldAlert } from "lucide-react";
import { apiFetch, ApiError } from "@/lib/api";
import type {
  CreateUserPayload,
  RoleItem,
  UpdateUserPayload,
  UserItem,
} from "@/types/users";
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

const userSchema = z.object({
  name: z.string().trim().min(2, "Nama minimal 2 karakter.").max(120),
  email: z.string().trim().email("Format email tidak valid.").max(150),
  password: z.string().max(100),
  role: z.string().trim().min(2, "Pilih role pengguna."),
  isActive: z.boolean(),
  reason: z.string().trim().max(500),
});

type UserFormValues = z.infer<typeof userSchema>;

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

  const selectedRoleInfo = roles.find((r) => r.code === watchedRole);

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
      onOpenChange(false);
    } catch (err) {
      const message =
        err instanceof ApiError ? err.message : "Gagal menyimpan data user.";
      setError("root", { message });
      toast.error(message);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92vh] overflow-y-auto rounded-2xl border-slate-200 bg-white sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="text-lg font-bold tracking-tight text-slate-900">
            {isEdit ? "Edit Akun Pengguna" : "Tambah Akun Pengguna Baru"}
          </DialogTitle>
          <DialogDescription className="text-xs text-slate-500">
            {isEdit
              ? "Perubahan role atau status aktif langsung mencabut sesi aktif user dan tercatat permanen di Audit Log."
              : "Buat akun staf baru dengan role sesuai pemisahan wewenang divisi."}
          </DialogDescription>
        </DialogHeader>

        {errors.root && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
            {errors.root.message}
          </div>
        )}

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
          <div className="space-y-1.5">
            <Label htmlFor="usr-name" className="text-xs font-semibold text-slate-700">
              Nama Lengkap <span className="text-rose-500">*</span>
            </Label>
            <Input
              id="usr-name"
              placeholder="Contoh: Budi Santoso"
              className="h-10 rounded-xl border-slate-300"
              {...register("name")}
            />
            {errors.name && (
              <p className="text-xs text-rose-600">{errors.name.message}</p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="usr-email" className="text-xs font-semibold text-slate-700">
              Email Login <span className="text-rose-500">*</span>
            </Label>
            <Input
              id="usr-email"
              type="email"
              placeholder="budi@tripatra.co.id"
              className="h-10 rounded-xl border-slate-300"
              {...register("email")}
            />
            {errors.email && (
              <p className="text-xs text-rose-600">{errors.email.message}</p>
            )}
          </div>

          {!isEdit && (
            <div className="space-y-1.5">
              <Label htmlFor="usr-pwd" className="text-xs font-semibold text-slate-700">
                Password Awal <span className="text-rose-500">*</span>
              </Label>
              <div className="relative">
                <Input
                  id="usr-pwd"
                  type={showPwd ? "text" : "password"}
                  placeholder="Minimal 8 karakter kombinasi huruf & angka"
                  className="h-10 rounded-xl border-slate-300 pr-10"
                  {...register("password")}
                />
                <button
                  type="button"
                  onClick={() => setShowPwd((v) => !v)}
                  className="absolute top-2.5 right-3 text-slate-400 hover:text-slate-700"
                  aria-label="Tampilkan password"
                >
                  {showPwd ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
              {errors.password && (
                <p className="text-xs text-rose-600">{errors.password.message}</p>
              )}
            </div>
          )}

          <div className="space-y-1.5">
            <Label htmlFor="usr-role" className="text-xs font-semibold text-slate-700">
              Role &amp; Hak Akses <span className="text-rose-500">*</span>
            </Label>
            <select
              id="usr-role"
              disabled={isSelf}
              className="h-10 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm font-medium text-slate-900 focus:border-slate-900 focus:outline-none disabled:bg-slate-100 disabled:text-slate-500"
              {...register("role")}
            >
              {assignableRoles.map((r) => (
                <option key={r.code} value={r.code}>
                  {r.name} ({r.permissions.length} izin)
                </option>
              ))}
            </select>
            {selectedRoleInfo && (
              <p className="rounded-lg bg-slate-50 px-3 py-2 text-[11px] leading-relaxed text-slate-600">
                {selectedRoleInfo.description || "Custom role organisasi."}
              </p>
            )}
            {isSelf && (
              <p className="text-[11px] text-amber-700">
                Role akun sendiri terkunci untuk mencegah self-lockout.
              </p>
            )}
          </div>

          <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5">
            <div>
              <p className="text-xs font-semibold text-slate-800">Status Akun Aktif</p>
              <p className="text-[11px] text-slate-500">
                Menonaktifkan akun langsung memutus akses login dari semua perangkat.
              </p>
            </div>
            <input
              type="checkbox"
              disabled={isSelf}
              className="h-4 w-4 rounded accent-slate-900 disabled:opacity-50"
              {...register("isActive")}
            />
          </div>

          {isEdit && (
            <div className="space-y-1.5">
              <Label htmlFor="usr-reason" className="text-xs font-semibold text-slate-700">
                Alasan Perubahan (Tercatat di Audit Log)
              </Label>
              <Input
                id="usr-reason"
                placeholder="Misal: Mutasi divisi ke Finance / Resign per tanggal ..."
                className="h-10 rounded-xl border-slate-300"
                {...register("reason")}
              />
            </div>
          )}

          {securityChanged && (
            <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50/80 px-3 py-2.5 text-[11px] text-amber-900">
              <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
              <span>
                <strong>Kill-Switch Aktif:</strong> Token sesi user ini akan otomatis
                dinaikkan versinya sehingga langsung keluar dari semua sesi aktif.
              </span>
            </div>
          )}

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
                  : "Buat Akun"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

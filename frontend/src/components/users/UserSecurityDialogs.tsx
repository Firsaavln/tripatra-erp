"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Eye, EyeOff, KeyRound, LogOut } from "lucide-react";
import { apiFetch, ApiError } from "@/lib/api";
import type {
  ResetUserPasswordPayload,
  RevokeSessionPayload,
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

function ResetPasswordForm({
  user,
  onClose,
  onDone,
}: {
  user: UserItem;
  onClose: () => void;
  onDone: () => void;
}) {
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [reason, setReason] = useState("");
  const [showPwd, setShowPwd] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword.length < 8) {
      toast.error("Password baru minimal 8 karakter.");
      return;
    }
    if (newPassword !== confirmPassword) {
      toast.error("Konfirmasi password tidak cocok.");
      return;
    }

    setIsSaving(true);
    try {
      const payload: ResetUserPasswordPayload = {
        newPassword,
        reason: reason.trim() || null,
      };
      await apiFetch(`/users/${user.id}/reset-password`, {
        method: "POST",
        body: JSON.stringify(payload),
      });
      toast.success(
        `Password ${user.name} berhasil di-reset & semua sesi lama telah dicabut.`
      );
      onDone();
      onClose();
    } catch (err) {
      toast.error(
        err instanceof ApiError ? err.message : "Gagal mereset password."
      );
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="space-y-1.5">
        <Label htmlFor="rst-pwd" className="text-xs font-semibold text-slate-700">
          Password Baru <span className="text-rose-500">*</span>
        </Label>
        <div className="relative">
          <Input
            id="rst-pwd"
            type={showPwd ? "text" : "password"}
            required
            minLength={8}
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            placeholder="Minimal 8 karakter"
            className="h-10 rounded-xl border-slate-300 pr-10"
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
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="rst-confirm" className="text-xs font-semibold text-slate-700">
          Konfirmasi Password Baru <span className="text-rose-500">*</span>
        </Label>
        <Input
          id="rst-confirm"
          type={showPwd ? "text" : "password"}
          required
          minLength={8}
          value={confirmPassword}
          onChange={(e) => setConfirmPassword(e.target.value)}
          placeholder="Ulangi password baru"
          className="h-10 rounded-xl border-slate-300"
        />
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="rst-reason" className="text-xs font-semibold text-slate-700">
          Alasan Reset (Tercatat di Audit Log)
        </Label>
        <Input
          id="rst-reason"
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          placeholder="Misal: Permintaan staf lupa password / rotasi berkala"
          className="h-10 rounded-xl border-slate-300"
        />
      </div>

      <DialogFooter className="gap-2 pt-2">
        <Button
          type="button"
          variant="outline"
          onClick={onClose}
          className="rounded-xl border-slate-300"
        >
          Batal
        </Button>
        <Button
          type="submit"
          disabled={isSaving}
          className="rounded-xl bg-slate-900 text-white hover:bg-slate-800"
        >
          {isSaving ? "Memproses..." : "Reset Password & Cabut Sesi"}
        </Button>
      </DialogFooter>
    </form>
  );
}

export function ResetPasswordDialog({
  user,
  onOpenChange,
  onDone,
}: {
  user: UserItem | null;
  onOpenChange: (open: boolean) => void;
  onDone: () => void;
}) {
  return (
    <Dialog open={Boolean(user)} onOpenChange={onOpenChange}>
      <DialogContent className="rounded-2xl border-slate-200 bg-white sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-base font-bold text-slate-900">
            <KeyRound className="h-4 w-4 text-blue-600" />
            Reset Password Pengguna
          </DialogTitle>
          <DialogDescription className="text-xs text-slate-500">
            {user ? `${user.name} (${user.email})` : ""}
          </DialogDescription>
        </DialogHeader>

        {user && (
          <ResetPasswordForm
            key={user.id}
            user={user}
            onClose={() => onOpenChange(false)}
            onDone={onDone}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}

function RevokeSessionForm({
  user,
  onClose,
  onDone,
}: {
  user: UserItem;
  onClose: () => void;
  onDone: () => void;
}) {
  const [reason, setReason] = useState("");
  const [isSaving, setIsSaving] = useState(false);

  const handleConfirm = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    try {
      const payload: RevokeSessionPayload = {
        reason: reason.trim() || null,
      };
      await apiFetch(`/users/${user.id}/revoke-session`, {
        method: "POST",
        body: JSON.stringify(payload),
      });
      toast.success(`Seluruh sesi login ${user.name} berhasil dicabut.`);
      onDone();
      onClose();
    } catch (err) {
      toast.error(
        err instanceof ApiError ? err.message : "Gagal mencabut sesi user."
      );
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <form onSubmit={handleConfirm} className="space-y-4">
      <div className="space-y-1.5">
        <Label htmlFor="rev-reason" className="text-xs font-semibold text-slate-700">
          Alasan Pencabutan Sesi (Audit Log)
        </Label>
        <Input
          id="rev-reason"
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          placeholder="Misal: Perangkat kantor hilang / indikasi akses tidak wajar"
          className="h-10 rounded-xl border-slate-300"
        />
      </div>

      <DialogFooter className="gap-2">
        <Button
          type="button"
          variant="outline"
          onClick={onClose}
          className="rounded-xl border-slate-300"
        >
          Batal
        </Button>
        <Button
          type="submit"
          disabled={isSaving}
          className="rounded-xl bg-rose-600 text-white hover:bg-rose-700"
        >
          {isSaving ? "Mencabut..." : "Ya, Paksa Logout Sekarang"}
        </Button>
      </DialogFooter>
    </form>
  );
}

export function RevokeSessionDialog({
  user,
  onOpenChange,
  onDone,
}: {
  user: UserItem | null;
  onOpenChange: (open: boolean) => void;
  onDone: () => void;
}) {
  return (
    <Dialog open={Boolean(user)} onOpenChange={onOpenChange}>
      <DialogContent className="rounded-2xl border-slate-200 bg-white sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-base font-bold text-slate-900">
            <LogOut className="h-4 w-4 text-rose-600" />
            Paksa Logout (Kill-Switch Sesi)
          </DialogTitle>
          <DialogDescription className="text-xs leading-relaxed text-slate-600">
            Menjalankan kill-switch akan menaikkan versi token{" "}
            <strong className="text-slate-900">{user?.name}</strong> (v
            {user?.tokenVersion ?? 1} ke v{(user?.tokenVersion ?? 1) + 1}) sehingga
            seluruh perangkat yang sedang login langsung tertolak otomatis.
          </DialogDescription>
        </DialogHeader>

        {user && (
          <RevokeSessionForm
            key={user.id}
            user={user}
            onClose={() => onOpenChange(false)}
            onDone={onDone}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}

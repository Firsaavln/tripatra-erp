"use client";

import { useState } from "react";
import { toast } from "sonner";
import {
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  LogOut,
  ShieldAlert,
  Sparkles,
} from "lucide-react";
import { apiFetch, ApiError } from "@/lib/api";
import type {
  ResetUserPasswordPayload,
  RevokeSessionPayload,
  UserItem,
} from "@/types/users";
import {
  EnterpriseDialogBody,
  EnterpriseDialogFooter,
  EnterpriseDialogHeader,
  FieldGroup,
  enterpriseInputClass,
} from "@/components/layout/FormPrimitives";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";

function generateStrongPassword(): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789@#!";
  const arr = new Uint32Array(12);
  window.crypto.getRandomValues(arr);
  return Array.from(arr, (n) => chars[n % chars.length]).join("");
}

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

  const isLengthValid = newPassword.length >= 8;
  const isMatched = confirmPassword.length > 0 && newPassword === confirmPassword;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isLengthValid) {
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
    <form onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col">
      <EnterpriseDialogHeader
        icon={KeyRound}
        tone="blue"
        title="Reset Password Pengguna"
        subtitle={`${user.name} (${user.email})`}
        badge={`v${user.tokenVersion} → v${user.tokenVersion + 1}`}
        badgeTone="blue"
      />

      <EnterpriseDialogBody>
        <div className="space-y-4 rounded-2xl border border-slate-200/90 bg-white p-4 sm:p-5">
          <FieldGroup
            htmlFor="rst-pwd"
            label="Password Baru"
            required
            hint="Minimal 8 karakter kombinasi huruf & angka"
          >
            <div className="flex flex-col gap-2 sm:flex-row">
              <div className="relative flex-1">
                <input
                  id="rst-pwd"
                  type={showPwd ? "text" : "password"}
                  required
                  minLength={8}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Minimal 8 karakter"
                  className={`${enterpriseInputClass} pr-10`}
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
                  const pwd = generateStrongPassword();
                  setNewPassword(pwd);
                  setConfirmPassword(pwd);
                  setShowPwd(true);
                }}
                className="h-10 shrink-0 gap-1.5 rounded-xl border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700"
              >
                <Sparkles className="h-3.5 w-3.5 text-blue-600" />
                Otomatis
              </Button>
            </div>
          </FieldGroup>

          <FieldGroup htmlFor="rst-confirm" label="Konfirmasi Password Baru" required>
            <input
              id="rst-confirm"
              type={showPwd ? "text" : "password"}
              required
              minLength={8}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Ulangi password baru"
              className={enterpriseInputClass}
            />
            {confirmPassword.length > 0 && (
              <p
                className={`flex items-center gap-1 text-[11px] font-semibold ${
                  isMatched ? "text-emerald-700" : "text-rose-600"
                }`}
              >
                {isMatched && <CheckCircle2 className="h-3.5 w-3.5" />}
                {isMatched ? "Konfirmasi password cocok" : "Password belum cocok"}
              </p>
            )}
          </FieldGroup>

          <FieldGroup
            htmlFor="rst-reason"
            label="Alasan Reset (Audit Log)"
            hint="Opsional — membantu penelusuran riwayat keamanan"
          >
            <input
              id="rst-reason"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Misal: Permintaan staf lupa password / rotasi berkala"
              className={enterpriseInputClass}
            />
          </FieldGroup>
        </div>
      </EnterpriseDialogBody>

      <EnterpriseDialogFooter>
        <Button
          type="button"
          variant="outline"
          onClick={onClose}
          className="h-10 w-full rounded-xl border-slate-300 px-4 text-xs font-semibold sm:h-9 sm:w-auto"
        >
          Batal
        </Button>
        <Button
          type="submit"
          disabled={isSaving || !isLengthValid || !isMatched}
          className="h-10 w-full rounded-xl bg-slate-900 px-5 text-xs font-semibold text-white hover:bg-slate-800 sm:h-9 sm:w-auto"
        >
          {isSaving ? "Memproses..." : "Reset Password & Cabut Sesi"}
        </Button>
      </EnterpriseDialogFooter>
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
      <DialogContent
        showCloseButton={false}
        className="flex max-h-[92dvh] flex-col gap-0 overflow-hidden p-0 sm:max-w-lg"
      >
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
    <form onSubmit={handleConfirm} className="flex min-h-0 flex-1 flex-col">
      <EnterpriseDialogHeader
        icon={LogOut}
        tone="rose"
        title="Paksa Logout (Kill-Switch Sesi)"
        subtitle={`${user.name} (${user.email})`}
        badge="Aksi Kritis"
        badgeTone="rose"
      />

      <EnterpriseDialogBody>
        <div className="space-y-4 rounded-2xl border border-slate-200/90 bg-white p-4 sm:p-5">
          <div className="flex items-start gap-3 rounded-xl border border-rose-200 bg-rose-50/80 p-3.5 text-xs leading-relaxed text-rose-900">
            <ShieldAlert className="mt-0.5 h-4.5 w-4.5 shrink-0 text-rose-600" />
            <div className="space-y-1.5">
              <p>
                Seluruh perangkat yang sedang login atas nama{" "}
                <strong>{user.name}</strong> akan langsung ditolak otomatis pada
                request berikutnya.
              </p>
              <div className="erp-num inline-flex items-center gap-1.5 rounded-lg bg-white/80 px-2.5 py-1 text-[11px] font-bold text-rose-700 ring-1 ring-inset ring-rose-200">
                <span>Token v{user.tokenVersion}</span>
                <ArrowRight className="h-3 w-3" />
                <span>Token v{user.tokenVersion + 1}</span>
              </div>
            </div>
          </div>

          <FieldGroup
            htmlFor="rev-reason"
            label="Alasan Pencabutan Sesi (Audit Log)"
            hint="Tercatat permanen pada CCTV Audit Log"
          >
            <input
              id="rev-reason"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Misal: Perangkat kantor hilang / indikasi akses tidak wajar"
              className={enterpriseInputClass}
            />
          </FieldGroup>
        </div>
      </EnterpriseDialogBody>

      <EnterpriseDialogFooter>
        <Button
          type="button"
          variant="outline"
          onClick={onClose}
          className="h-10 w-full rounded-xl border-slate-300 px-4 text-xs font-semibold sm:h-9 sm:w-auto"
        >
          Batal
        </Button>
        <Button
          type="submit"
          disabled={isSaving}
          className="h-10 w-full rounded-xl bg-rose-600 px-5 text-xs font-semibold text-white hover:bg-rose-700 sm:h-9 sm:w-auto"
        >
          {isSaving ? "Mencabut..." : "Ya, Paksa Logout Sekarang"}
        </Button>
      </EnterpriseDialogFooter>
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
      <DialogContent
        showCloseButton={false}
        className="flex max-h-[92dvh] flex-col gap-0 overflow-hidden p-0 sm:max-w-lg"
      >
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

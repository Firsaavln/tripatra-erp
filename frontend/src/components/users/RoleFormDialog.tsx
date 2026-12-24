"use client";

import { useMemo, useState } from "react";
import { toast } from "sonner";
import { CheckSquare, ShieldCheck, Square } from "lucide-react";
import { apiFetch, ApiError } from "@/lib/api";
import type {
  PermissionItem,
  RoleItem,
  UpsertRolePayload,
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

function isCriticalPermission(code: string): boolean {
  return (
    code.endsWith(".void") ||
    code.endsWith(".delete") ||
    code.endsWith(".cancel") ||
    code.includes("governance.roles")
  );
}

function RoleEditorForm({
  role,
  allPermissions,
  readOnly,
  onClose,
  onSaved,
}: {
  role: RoleItem | null;
  allPermissions: PermissionItem[];
  readOnly: boolean;
  onClose: () => void;
  onSaved: () => void;
}) {
  const isEdit = Boolean(role);
  const isSuperadmin = role?.code === "superadmin";
  const locked = readOnly || isSuperadmin;

  const [code, setCode] = useState(role?.code ?? "");
  const [name, setName] = useState(role?.name ?? "");
  const [description, setDescription] = useState(role?.description ?? "");
  const [selected, setSelected] = useState<Set<string>>(
    () => new Set(role?.permissions ?? ["dashboard.view"])
  );
  const [isSaving, setIsSaving] = useState(false);

  const grouped = useMemo(() => {
    const map = new Map<string, PermissionItem[]>();
    for (const perm of allPermissions) {
      const list = map.get(perm.module) ?? [];
      list.push(perm);
      map.set(perm.module, list);
    }
    return Array.from(map.entries());
  }, [allPermissions]);

  const togglePermission = (permCode: string) => {
    if (locked) return;
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(permCode)) next.delete(permCode);
      else next.add(permCode);
      return next;
    });
  };

  const toggleModuleAll = (perms: PermissionItem[]) => {
    if (locked) return;
    const allChecked = perms.every((p) => selected.has(p.code));
    setSelected((prev) => {
      const next = new Set(prev);
      perms.forEach((p) => {
        if (allChecked) next.delete(p.code);
        else next.add(p.code);
      });
      return next;
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (locked) return;

    const cleanCode = code.trim().toLowerCase().replace(/\s+/g, "_");
    if (!cleanCode || !name.trim()) {
      toast.error("Kode role dan nama role wajib diisi.");
      return;
    }

    setIsSaving(true);
    try {
      const payload: UpsertRolePayload = {
        code: cleanCode,
        name: name.trim(),
        description: description.trim() || null,
        permissions: Array.from(selected),
      };

      if (isEdit && role) {
        await apiFetch<RoleItem>(`/roles/${role.id}`, {
          method: "PUT",
          body: JSON.stringify(payload),
        });
        toast.success(
          `Matriks izin role "${name.trim()}" diperbarui dan langsung berlaku real-time.`
        );
      } else {
        await apiFetch<RoleItem>("/roles", {
          method: "POST",
          body: JSON.stringify(payload),
        });
        toast.success(`Custom Role "${name.trim()}" berhasil dibuat.`);
      }

      onSaved();
      onClose();
    } catch (err) {
      toast.error(
        err instanceof ApiError ? err.message : "Gagal menyimpan role."
      );
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-12">
        <div className="space-y-1.5 sm:col-span-4">
          <Label htmlFor="role-code" className="text-xs font-semibold text-slate-700">
            Kode Role (Slug) <span className="text-rose-500">*</span>
          </Label>
          <Input
            id="role-code"
            value={code}
            disabled={isEdit || locked}
            onChange={(e) =>
              setCode(e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, ""))
            }
            placeholder="finance_junior"
            className="erp-num h-10 rounded-xl border-slate-300 disabled:bg-slate-100"
          />
          <p className="text-[10.5px] text-slate-400">
            Huruf kecil &amp; underscore, tanpa spasi
          </p>
        </div>

        <div className="space-y-1.5 sm:col-span-8">
          <Label htmlFor="role-name" className="text-xs font-semibold text-slate-700">
            Nama Tampilan Role <span className="text-rose-500">*</span>
          </Label>
          <Input
            id="role-name"
            value={name}
            disabled={locked}
            onChange={(e) => setName(e.target.value)}
            placeholder="Contoh: Finance Junior (Tanpa VOID)"
            className="h-10 rounded-xl border-slate-300 disabled:bg-slate-100"
          />
        </div>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="role-desc" className="text-xs font-semibold text-slate-700">
          Deskripsi Wewenang
        </Label>
        <Input
          id="role-desc"
          value={description}
          disabled={locked}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Jelaskan tanggung jawab dan batasan role ini..."
          className="h-10 rounded-xl border-slate-300 disabled:bg-slate-100"
        />
      </div>

      {/* Matriks Izin Per Modul */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs font-bold uppercase tracking-wider text-slate-700">
            Matriks Hak Akses ({selected.size} / {allPermissions.length} izin aktif)
          </p>
          {isSuperadmin && (
            <span className="rounded-md bg-blue-50 px-2 py-0.5 text-[11px] font-semibold text-blue-700">
              Superadmin terkunci 100% akses penuh
            </span>
          )}
        </div>

        <div className="space-y-3">
          {grouped.map(([moduleName, perms]) => {
            const checkedCount = perms.filter((p) => selected.has(p.code)).length;
            const allChecked = checkedCount === perms.length;

            return (
              <div
                key={moduleName}
                className="overflow-hidden rounded-2xl border border-slate-200 bg-slate-50/50"
              >
                <div className="flex items-center justify-between border-b border-slate-200/80 bg-white px-4 py-2.5">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-slate-900">
                      {moduleName}
                    </span>
                    <span className="erp-num rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold text-slate-600">
                      {checkedCount}/{perms.length}
                    </span>
                  </div>

                  {!locked && (
                    <button
                      type="button"
                      onClick={() => toggleModuleAll(perms)}
                      className="text-[11px] font-semibold text-blue-700 hover:underline"
                    >
                      {allChecked ? "Kosongkan Modul" : "Pilih Semua"}
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 gap-2 p-3 sm:grid-cols-2">
                  {perms.map((perm) => {
                    const checked = selected.has(perm.code);
                    const critical = isCriticalPermission(perm.code);
                    return (
                      <button
                        key={perm.code}
                        type="button"
                        disabled={locked}
                        onClick={() => togglePermission(perm.code)}
                        className={`flex items-start gap-2.5 rounded-xl border p-2.5 text-left transition ${
                          checked
                            ? critical
                              ? "border-rose-300 bg-rose-50/70"
                              : "border-blue-300 bg-white ring-1 ring-blue-500/15"
                            : "border-slate-200/80 bg-white/75 hover:border-slate-300"
                        } disabled:cursor-default`}
                      >
                        {checked ? (
                          <CheckSquare
                            className={`mt-0.5 h-4 w-4 shrink-0 ${
                              critical ? "text-rose-600" : "text-blue-600"
                            }`}
                          />
                        ) : (
                          <Square className="mt-0.5 h-4 w-4 shrink-0 text-slate-300" />
                        )}

                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="text-xs font-semibold text-slate-900">
                              {perm.name}
                            </span>
                            {critical && (
                              <span className="rounded bg-rose-100 px-1.5 py-0.5 text-[9px] font-extrabold uppercase text-rose-700">
                                Kritis
                              </span>
                            )}
                          </div>
                          <p className="mt-0.5 text-[10.5px] leading-snug text-slate-500">
                            {perm.description}
                          </p>
                          <p className="erp-num mt-1 text-[9.5px] text-slate-400">
                            {perm.code}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <DialogFooter className="gap-2 pt-2">
        <Button
          type="button"
          variant="outline"
          onClick={onClose}
          className="rounded-xl border-slate-300"
        >
          {locked ? "Tutup" : "Batal"}
        </Button>
        {!locked && (
          <Button
            type="submit"
            disabled={isSaving}
            className="rounded-xl bg-slate-900 text-white hover:bg-slate-800"
          >
            {isSaving
              ? "Menyimpan..."
              : isEdit
                ? "Simpan Matriks Izin"
                : "Buat Custom Role"}
          </Button>
        )}
      </DialogFooter>
    </form>
  );
}

export function RoleFormDialog({
  open,
  onOpenChange,
  role,
  allPermissions,
  readOnly,
  onSaved,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  role: RoleItem | null;
  allPermissions: PermissionItem[];
  readOnly: boolean;
  onSaved: () => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92vh] overflow-y-auto rounded-2xl border-slate-200 bg-white sm:max-w-4xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-lg font-bold tracking-tight text-slate-900">
            <ShieldCheck className="h-5 w-5 text-blue-600" />
            {role
              ? readOnly || role.code === "superadmin"
                ? `Detail Matriks Izin — ${role.name}`
                : `Atur Hak Akses — ${role.name}`
              : "Buat Custom Role Baru"}
          </DialogTitle>
          <DialogDescription className="text-xs text-slate-500">
            Perubahan izin pada role langsung berlaku real-time ke seluruh user
            pada role tersebut dan tercatat di CCTV Audit Log.
          </DialogDescription>
        </DialogHeader>

        {open && (
          <RoleEditorForm
            key={role ? `edit-${role.id}` : "create-new"}
            role={role}
            allPermissions={allPermissions}
            readOnly={readOnly}
            onClose={() => onOpenChange(false)}
            onSaved={onSaved}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}

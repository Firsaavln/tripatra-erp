"use client";

import { useMemo, useState } from "react";
import { toast } from "sonner";
import {
  AlertTriangle,
  CheckCheck,
  ChevronDown,
  ChevronUp,
  Eye,
  Lock,
  RotateCcw,
  Search,
  ShieldCheck,
  X,
} from "lucide-react";
import { apiFetch, ApiError } from "@/lib/api";
import type {
  PermissionItem,
  RoleItem,
  UpsertRolePayload,
} from "@/types/users";
import {
  EnterpriseDialogFooter,
  EnterpriseDialogHeader,
  ToggleSwitch,
  enterpriseInputClass,
} from "@/components/layout/FormPrimitives";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";

type FilterMode = "all" | "active" | "critical";

function isCriticalPermission(code: string): boolean {
  return (
    code.endsWith(".void") ||
    code.endsWith(".delete") ||
    code.endsWith(".cancel") ||
    code.includes("governance.roles") ||
    code === "master.company.manage"
  );
}

function getPermissionBadge(code: string): { label: string; className: string } {
  if (isCriticalPermission(code)) {
    return {
      label: "KRITIS",
      className: "bg-rose-100 text-rose-700 ring-1 ring-inset ring-rose-200",
    };
  }
  if (code.endsWith(".view")) {
    return {
      label: "LIHAT",
      className: "bg-sky-50 text-sky-700 ring-1 ring-inset ring-sky-200/80",
    };
  }
  if (code.endsWith(".export")) {
    return {
      label: "EXPORT",
      className: "bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-200/80",
    };
  }
  return {
    label: "KELOLA",
    className: "bg-indigo-50 text-indigo-700 ring-1 ring-inset ring-indigo-200/80",
  };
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

  const [identityExpandedMobile, setIdentityExpandedMobile] = useState(!isEdit);
  const [activeModule, setActiveModule] = useState<string>("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [filterMode, setFilterMode] = useState<FilterMode>("all");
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

  const criticalActiveCount = useMemo(
    () => Array.from(selected).filter(isCriticalPermission).length,
    [selected]
  );

  const visibleGroups = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return grouped
      .filter(([mod]) => activeModule === "ALL" || mod === activeModule)
      .map(([mod, perms]) => {
        const filtered = perms.filter((p) => {
          if (filterMode === "active" && !selected.has(p.code)) return false;
          if (filterMode === "critical" && !isCriticalPermission(p.code)) return false;
          if (!q) return true;
          return (
            p.name.toLowerCase().includes(q) ||
            p.description.toLowerCase().includes(q) ||
            p.code.toLowerCase().includes(q) ||
            p.module.toLowerCase().includes(q)
          );
        });
        return [mod, filtered, perms] as const;
      })
      .filter(([, filtered]) => filtered.length > 0);
  }, [grouped, activeModule, searchQuery, filterMode, selected]);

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

  const applyViewOnlyPreset = () => {
    if (locked) return;
    setSelected(
      new Set(allPermissions.filter((p) => p.code.endsWith(".view")).map((p) => p.code))
    );
    toast.info("Preset Baca Saja diterapkan (seluruh izin .view aktif).");
  };

  const applySelectAll = () => {
    if (locked) return;
    setSelected(new Set(allPermissions.map((p) => p.code)));
  };

  const applyClearAll = () => {
    if (locked) return;
    setSelected(new Set());
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (locked) return;

    const cleanCode = code.trim().toLowerCase().replace(/\s+/g, "_");
    if (!cleanCode || !name.trim()) {
      setIdentityExpandedMobile(true);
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
      toast.error(err instanceof ApiError ? err.message : "Gagal menyimpan role.");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col">
      {/* Sticky Header */}
      <EnterpriseDialogHeader
        icon={ShieldCheck}
        tone={isSuperadmin ? "slate" : "blue"}
        title={
          role
            ? locked
              ? `Detail Matriks Izin — ${role.name}`
              : `Atur Hak Akses — ${role.name}`
            : "Buat Custom Role Baru"
        }
        subtitle="Perubahan izin langsung berlaku real-time ke seluruh sesi aktif pengguna pada role ini."
        badge={
          isSuperadmin
            ? "Terkunci 100%"
            : readOnly
              ? "Read-Only"
              : isEdit
                ? role?.isSystem
                  ? "Bawaan"
                  : "Custom"
                : "Baru"
        }
        badgeTone={isSuperadmin ? "amber" : isEdit ? "blue" : "emerald"}
      />

      {/* Body Wrapper: Single-Scroll di Mobile/Tablet, Fixed 2-Pane di Desktop (lg+) */}
      <div className="erp-scroll flex min-h-0 flex-1 flex-col overflow-y-auto lg:overflow-hidden">
        {/* Identity Bar (Collapsible di Mobile agar area ceklis super lega) */}
        <div className="shrink-0 border-b border-slate-200/90 bg-slate-50/85 px-4 py-3 sm:px-6">
          <button
            type="button"
            onClick={() => setIdentityExpandedMobile((v) => !v)}
            className="flex w-full items-center justify-between gap-2 text-left lg:hidden"
          >
            <div className="min-w-0">
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Identitas Role
              </p>
              <p className="truncate text-xs font-bold text-slate-900">
                {name.trim() || "Belum diberi nama"}{" "}
                <span className="erp-num font-normal text-slate-500">
                  ({code.trim() || "slug_role"})
                </span>
              </p>
            </div>
            <span className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-600">
              {identityExpandedMobile ? (
                <>
                  Sembunyikan <ChevronUp className="h-3.5 w-3.5" />
                </>
              ) : (
                <>
                  Ubah Info <ChevronDown className="h-3.5 w-3.5" />
                </>
              )}
            </span>
          </button>

          <div
            className={`${
              identityExpandedMobile ? "mt-3 grid" : "hidden"
            } grid-cols-1 gap-3 sm:grid-cols-12 lg:mt-0 lg:grid`}
          >
            <div className="sm:col-span-4 lg:col-span-3">
              <label
                htmlFor="role-code"
                className="mb-1 block text-[11px] font-semibold text-slate-600"
              >
                Kode Role (Slug) <span className="text-rose-500">*</span>
              </label>
              <input
                id="role-code"
                value={code}
                disabled={isEdit || locked}
                onChange={(e) =>
                  setCode(e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, ""))
                }
                placeholder="finance_junior"
                className={`${enterpriseInputClass} erp-num h-9 text-xs`}
              />
            </div>

            <div className="sm:col-span-8 lg:col-span-4">
              <label
                htmlFor="role-name"
                className="mb-1 block text-[11px] font-semibold text-slate-600"
              >
                Nama Tampilan Role <span className="text-rose-500">*</span>
              </label>
              <input
                id="role-name"
                value={name}
                disabled={locked}
                onChange={(e) => setName(e.target.value)}
                placeholder="Finance Junior (Tanpa VOID)"
                className={`${enterpriseInputClass} h-9 text-xs`}
              />
            </div>

            <div className="sm:col-span-12 lg:col-span-5">
              <label
                htmlFor="role-desc"
                className="mb-1 block text-[11px] font-semibold text-slate-600"
              >
                Deskripsi Wewenang
              </label>
              <input
                id="role-desc"
                value={description}
                disabled={locked}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Batasan tanggung jawab divisi..."
                className={`${enterpriseInputClass} h-9 text-xs`}
              />
            </div>
          </div>
        </div>

        {/* 2-Pane Matrix Area */}
        <div className="flex flex-1 flex-col lg:min-h-0 lg:flex-row">
          {/* Left Sidebar (Horizontal Swipe Pills di Mobile, Sidebar Vertikal di Desktop) */}
          <aside className="erp-scroll shrink-0 border-b border-slate-200/90 bg-white px-3 py-2.5 lg:w-64 lg:overflow-y-auto lg:border-r lg:border-b-0 lg:p-4">
            <p className="mb-2 hidden px-2 text-[10px] font-bold uppercase tracking-wider text-slate-400 lg:block">
              Navigasi Modul ({grouped.length})
            </p>

            <div className="flex gap-1.5 overflow-x-auto pb-0.5 lg:flex-col lg:overflow-visible lg:pb-0">
              <button
                type="button"
                onClick={() => setActiveModule("ALL")}
                className={`flex shrink-0 items-center justify-between gap-2 rounded-xl px-3 py-2 text-left text-xs font-semibold transition ${
                  activeModule === "ALL"
                    ? "bg-slate-900 text-white shadow-2xs"
                    : "border border-slate-200/80 text-slate-600 hover:bg-slate-100 lg:border-transparent"
                }`}
              >
                <span>Semua Modul</span>
                <span
                  className={`erp-num rounded-md px-1.5 py-0.5 text-[10px] font-bold ${
                    activeModule === "ALL"
                      ? "bg-white/15 text-white"
                      : "bg-slate-100 text-slate-600"
                  }`}
                >
                  {selected.size}/{allPermissions.length}
                </span>
              </button>

              {grouped.map(([modName, perms]) => {
                const activeCount = perms.filter((p) => selected.has(p.code)).length;
                const hasCrit = perms.some(
                  (p) => selected.has(p.code) && isCriticalPermission(p.code)
                );
                const pct = perms.length
                  ? Math.round((activeCount / perms.length) * 100)
                  : 0;
                const isCurrent = activeModule === modName;

                return (
                  <button
                    key={modName}
                    type="button"
                    onClick={() => setActiveModule(modName)}
                    className={`flex shrink-0 flex-col gap-1.5 rounded-xl px-3 py-2 text-left transition ${
                      isCurrent
                        ? "bg-blue-50 text-blue-900 ring-1 ring-inset ring-blue-200"
                        : "border border-slate-200/80 text-slate-700 hover:bg-slate-100/80 lg:border-transparent"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="flex items-center gap-1.5 truncate text-xs font-semibold">
                        {hasCrit && (
                          <span
                            className="h-1.5 w-1.5 shrink-0 rounded-full bg-rose-500"
                            title="Memiliki izin kritis aktif"
                          />
                        )}
                        <span className="truncate">{modName}</span>
                      </span>
                      <span
                        className={`erp-num shrink-0 text-[10px] font-bold ${
                          activeCount === perms.length
                            ? "text-emerald-700"
                            : activeCount > 0
                              ? "text-blue-700"
                              : "text-slate-400"
                        }`}
                      >
                        {activeCount}/{perms.length}
                      </span>
                    </div>
                    <div className="hidden h-1 w-full overflow-hidden rounded-full bg-slate-200/80 lg:block">
                      <div
                        className={`h-full rounded-full transition-all ${
                          hasCrit
                            ? "bg-rose-500"
                            : activeCount === perms.length
                              ? "bg-emerald-500"
                              : "bg-blue-600"
                        }`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </button>
                );
              })}
            </div>
          </aside>

          {/* Right Workspace: Toolbar + Cards */}
          <div className="flex flex-1 flex-col bg-slate-50/55 lg:min-h-0">
            {/* Search & Quick Presets Toolbar */}
            <div className="flex shrink-0 flex-col gap-2.5 border-b border-slate-200/80 bg-white/95 px-4 py-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:px-5">
              <div className="flex flex-1 flex-col gap-2 sm:min-w-[240px] sm:flex-row sm:items-center">
                <div className="relative flex-1 sm:max-w-xs">
                  <Search className="pointer-events-none absolute top-2.5 left-3 h-3.5 w-3.5 text-slate-400" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Cari izin atau kode..."
                    className="h-9 w-full rounded-xl border border-slate-200 bg-slate-50/80 pr-8 pl-8 text-xs text-slate-900 placeholder:text-slate-400 focus:border-slate-400 focus:bg-white focus:outline-none"
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => setSearchQuery("")}
                      aria-label="Hapus pencarian"
                      className="absolute top-2.5 right-2.5 text-slate-400 hover:text-slate-600"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-3 rounded-xl border border-slate-200 bg-slate-100/80 p-0.5 text-[11px] font-semibold sm:inline-flex">
                  {(
                    [
                      { id: "all", label: "Semua" },
                      { id: "active", label: "Aktif" },
                      { id: "critical", label: "Kritis" },
                    ] as const
                  ).map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setFilterMode(tab.id)}
                      className={`rounded-lg px-2.5 py-1.5 transition sm:py-1 ${
                        filterMode === tab.id
                          ? "bg-white text-slate-900 shadow-2xs"
                          : "text-slate-500 hover:text-slate-800"
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>
              </div>

              {!locked && (
                <div className="flex flex-wrap items-center gap-1.5">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={applyViewOnlyPreset}
                    className="h-8 gap-1 rounded-lg border-slate-200 bg-white px-2.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    <Eye className="h-3.5 w-3.5 text-sky-600" />
                    Baca Saja
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={applySelectAll}
                    className="h-8 gap-1 rounded-lg border-slate-200 bg-white px-2.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    <CheckCheck className="h-3.5 w-3.5 text-emerald-600" />
                    Pilih Semua
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={applyClearAll}
                    className="h-8 gap-1 rounded-lg px-2 text-[11px] font-semibold text-slate-500 hover:text-rose-600"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    Kosongkan
                  </Button>
                </div>
              )}
            </div>

            {/* Permission Switch Cards */}
            <div className="erp-scroll space-y-4 p-4 sm:p-5 lg:min-h-0 lg:flex-1 lg:overflow-y-auto">
              {isSuperadmin && (
                <div className="flex items-start gap-2.5 rounded-xl border border-blue-200 bg-blue-50/80 px-4 py-3 text-xs font-medium text-blue-900">
                  <Lock className="mt-0.5 h-4 w-4 shrink-0 text-blue-600" />
                  <span>
                    Role Superadmin selalu memiliki 100% seluruh izin secara permanen
                    demi keamanan sistem.
                  </span>
                </div>
              )}

              {visibleGroups.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-slate-300 bg-white py-12 text-center">
                  <p className="text-sm font-semibold text-slate-700">
                    Tidak ada izin yang sesuai filter
                  </p>
                  <p className="mt-1 text-xs text-slate-400">
                    Ubah kata kunci pencarian atau pilih tab &ldquo;Semua&rdquo;.
                  </p>
                </div>
              ) : (
                visibleGroups.map(([moduleName, filteredPerms, fullModulePerms]) => {
                  const checkedCount = fullModulePerms.filter((p) =>
                    selected.has(p.code)
                  ).length;
                  const allModuleChecked = checkedCount === fullModulePerms.length;

                  return (
                    <div
                      key={moduleName}
                      className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.03)]"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 bg-slate-50/70 px-4 py-3">
                        <div className="flex items-center gap-2">
                          <h4 className="text-[11px] font-bold uppercase tracking-wider text-slate-800 sm:text-xs">
                            {moduleName}
                          </h4>
                          <span className="erp-num rounded-md bg-white px-2 py-0.5 text-[10px] font-bold text-slate-600 ring-1 ring-inset ring-slate-200">
                            {checkedCount} / {fullModulePerms.length} aktif
                          </span>
                        </div>

                        {!locked && (
                          <button
                            type="button"
                            onClick={() => toggleModuleAll(fullModulePerms)}
                            className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition ${
                              allModuleChecked
                                ? "bg-slate-200/75 text-slate-700 hover:bg-slate-200"
                                : "bg-blue-50 text-blue-700 hover:bg-blue-100"
                            }`}
                          >
                            {allModuleChecked
                              ? "Matikan Modul"
                              : "Aktifkan Semua Modul"}
                          </button>
                        )}
                      </div>

                      <div className="grid grid-cols-1 gap-2.5 p-3 sm:p-3.5 md:grid-cols-2">
                        {filteredPerms.map((perm) => {
                          const checked = selected.has(perm.code);
                          const critical = isCriticalPermission(perm.code);
                          const badge = getPermissionBadge(perm.code);

                          return (
                            <div
                              key={perm.code}
                              onClick={() => togglePermission(perm.code)}
                              className={`flex items-start justify-between gap-3 rounded-xl border p-3.5 transition ${
                                checked
                                  ? critical
                                    ? "border-rose-300 bg-rose-50/55 ring-1 ring-rose-500/15"
                                    : "border-blue-300 bg-blue-50/35 ring-1 ring-blue-500/10"
                                  : "border-slate-200/90 bg-white hover:border-slate-300 hover:bg-slate-50/60"
                              } ${locked ? "cursor-default" : "cursor-pointer"}`}
                            >
                              <div className="min-w-0 flex-1">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <span className="text-xs font-bold text-slate-900">
                                    {perm.name}
                                  </span>
                                  <span
                                    className={`rounded px-1.5 py-0.5 text-[9px] font-extrabold uppercase tracking-wider ${badge.className}`}
                                  >
                                    {badge.label}
                                  </span>
                                </div>
                                <p className="mt-1 text-[11px] leading-relaxed text-slate-500">
                                  {perm.description}
                                </p>
                                <code className="erp-num mt-1.5 inline-block max-w-full truncate rounded bg-slate-100/90 px-1.5 py-0.5 text-[10px] text-slate-500">
                                  {perm.code}
                                </code>
                              </div>

                              <div className="pt-0.5">
                                <ToggleSwitch
                                  checked={checked}
                                  disabled={locked}
                                  tone={critical ? "rose" : "blue"}
                                  ariaLabel={perm.name}
                                  onChange={() => togglePermission(perm.code)}
                                />
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Sticky Footer */}
      <EnterpriseDialogFooter
        leftSlot={
          <div className="flex flex-wrap items-center gap-2">
            <span className="erp-num font-semibold text-slate-700">
              {selected.size} / {allPermissions.length} izin aktif
            </span>
            {criticalActiveCount > 0 && (
              <span className="inline-flex items-center gap-1 rounded-md bg-rose-50 px-2 py-0.5 text-[11px] font-semibold text-rose-700 ring-1 ring-inset ring-rose-200">
                <AlertTriangle className="h-3 w-3" />
                {criticalActiveCount} izin kritis aktif
              </span>
            )}
          </div>
        }
      >
        <Button
          type="button"
          variant="outline"
          onClick={onClose}
          className="h-10 w-full rounded-xl border-slate-300 px-4 text-xs font-semibold sm:h-9 sm:w-auto"
        >
          {locked ? "Tutup" : "Batal"}
        </Button>
        {!locked && (
          <Button
            type="submit"
            disabled={isSaving}
            className="h-10 w-full rounded-xl bg-slate-900 px-5 text-xs font-semibold text-white hover:bg-slate-800 sm:h-9 sm:w-auto"
          >
            {isSaving
              ? "Menyimpan..."
              : isEdit
                ? "Simpan Matriks Izin"
                : "Buat Custom Role"}
          </Button>
        )}
      </EnterpriseDialogFooter>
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
      <DialogContent
        showCloseButton={false}
        className="flex h-[92dvh] max-h-[840px] flex-col gap-0 overflow-hidden p-0 sm:max-w-5xl 3xl:max-w-6xl"
      >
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

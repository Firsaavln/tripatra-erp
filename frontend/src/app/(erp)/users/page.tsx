"use client";

import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  ChevronLeft,
  ChevronRight,
  KeyRound,
  Lock,
  LogOut,
  Pencil,
  Plus,
  Search,
  Shield,
  ShieldCheck,
  Trash2,
  UserCheck,
  Users,
  UserX,
  X,
} from "lucide-react";
import { apiFetch, ApiError } from "@/lib/api";
import { formatNumber } from "@/lib/format";
import { hasPermission } from "@/lib/permissions";
import type { AuthUser } from "@/types/api";
import type {
  RoleItem,
  RolesMatrixResponse,
  UserItem,
  UserListResponse,
} from "@/types/users";
import { PageHeader, SectionCard } from "@/components/layout/PagePrimitives";
import { StatCard } from "@/components/dashboard/StatCard";
import { UserFormDialog } from "@/components/users/UserFormDialog";
import {
  ResetPasswordDialog,
  RevokeSessionDialog,
} from "@/components/users/UserSecurityDialogs";
import { RoleFormDialog } from "@/components/users/RoleFormDialog";
import { AuditLogTab } from "@/components/users/AuditLogTab";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";

type GovernanceTab = "users" | "roles" | "audit";

function roleBadgeClass(code: string): string {
  switch (code) {
    case "superadmin":
      return "bg-slate-900 text-white";
    case "admin":
      return "bg-blue-50 text-blue-700";
    case "finance":
      return "bg-emerald-50 text-emerald-700";
    case "operasional":
      return "bg-amber-50 text-amber-800";
    case "viewer":
      return "bg-slate-100 text-slate-600";
    default:
      return "bg-violet-50 text-violet-700";
  }
}

export default function UsersGovernancePage() {
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState<GovernanceTab>("users");

  // Filter daftar user
  const [searchInput, setSearchInput] = useState("");
  const [appliedSearch, setAppliedSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [page, setPage] = useState(1);

  // State modals
  const [userFormOpen, setUserFormOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<UserItem | null>(null);
  const [resetPwdUser, setResetPwdUser] = useState<UserItem | null>(null);
  const [revokeUser, setRevokeUser] = useState<UserItem | null>(null);

  const [roleDialogOpen, setRoleDialogOpen] = useState(false);
  const [editingRole, setEditingRole] = useState<RoleItem | null>(null);
  const [deletingRole, setDeletingRole] = useState<RoleItem | null>(null);
  const [isDeletingRole, setIsDeletingRole] = useState(false);

  const { data: currentUser } = useQuery({
    queryKey: ["auth-me"],
    queryFn: () => apiFetch<AuthUser>("/auth/me"),
  });

  const canViewUsers = hasPermission(currentUser, "governance.users.view");
  const canManageUsers = hasPermission(currentUser, "governance.users.manage");
  const canManageRoles = hasPermission(currentUser, "governance.roles.manage");
  const canViewAudit = hasPermission(currentUser, "governance.audit.view");

  const { data: usersRes, isLoading: usersLoading } = useQuery({
    queryKey: ["users", appliedSearch, roleFilter, statusFilter, page],
    queryFn: () => {
      const params = new URLSearchParams({
        page: String(page),
        pageSize: "10",
      });
      if (appliedSearch) params.set("q", appliedSearch);
      if (roleFilter) params.set("role", roleFilter);
      if (statusFilter) params.set("isActive", statusFilter);
      return apiFetch<UserListResponse>(`/users?${params.toString()}`);
    },
    enabled: canViewUsers,
  });

  const { data: rolesMatrix, isLoading: rolesLoading } = useQuery({
    queryKey: ["roles-matrix"],
    queryFn: () => apiFetch<RolesMatrixResponse>("/roles"),
    enabled: canViewUsers,
  });

  const refreshGovernance = () => {
    queryClient.invalidateQueries({ queryKey: ["users"] });
    queryClient.invalidateQueries({ queryKey: ["roles-matrix"] });
    queryClient.invalidateQueries({ queryKey: ["audit-logs"] });
    queryClient.invalidateQueries({ queryKey: ["auth-me"] });
  };

  const handleDeleteRole = async () => {
    if (!deletingRole) return;
    setIsDeletingRole(true);
    try {
      await apiFetch(`/roles/${deletingRole.id}`, { method: "DELETE" });
      toast.success(`Custom role "${deletingRole.name}" berhasil dihapus.`);
      setDeletingRole(null);
      refreshGovernance();
    } catch (err) {
      toast.error(
        err instanceof ApiError ? err.message : "Gagal menghapus custom role."
      );
    } finally {
      setIsDeletingRole(false);
    }
  };

  if (currentUser && !canViewUsers && !canViewAudit) {
    return (
      <div className="space-y-5">
        <PageHeader
          title="Manajemen User, RBAC & Audit"
          subtitle="Tata kelola akun internal, matriks hak akses, dan jejak aktivitas sistem"
        />
        <SectionCard>
          <div className="py-12 text-center">
            <Lock className="mx-auto h-9 w-9 text-slate-300" />
            <p className="mt-3 text-sm font-bold text-slate-800">
              Akses Terbatas
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Role Anda ({currentUser.role}) tidak memiliki izin untuk membuka modul
              Tata Kelola &amp; Keamanan.
            </p>
          </div>
        </SectionCard>
      </div>
    );
  }

  const summary = usersRes?.summary ?? {
    total: 0,
    active: 0,
    inactive: 0,
    superadminCount: 0,
    totalRoles: rolesMatrix?.roles.length ?? 0,
  };
  const pagedUsers = usersRes?.data;
  const userItems = pagedUsers?.items ?? [];
  const roles = rolesMatrix?.roles ?? [];
  const allPermissions = rolesMatrix?.allPermissions ?? [];
  const hasUserFilters = Boolean(appliedSearch || roleFilter || statusFilter);

  const effectiveTab: GovernanceTab =
    !canViewUsers && canViewAudit ? "audit" : activeTab;

  return (
    <div className="space-y-5 3xl:space-y-6">
      <PageHeader
        title="Manajemen User, RBAC & Audit"
        subtitle="Kendali akun internal, matriks hak akses per modul, kill-switch sesi instan, dan CCTV Audit Log"
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {effectiveTab === "roles" && canManageRoles && (
              <Button
                onClick={() => {
                  setEditingRole(null);
                  setRoleDialogOpen(true);
                }}
                className="h-9 gap-1.5 rounded-xl bg-slate-900 px-4 text-xs font-semibold text-white hover:bg-slate-800"
              >
                <Plus className="h-4 w-4" />
                Buat Custom Role
              </Button>
            )}
            {effectiveTab === "users" && canManageUsers && (
              <Button
                onClick={() => {
                  setEditingUser(null);
                  setUserFormOpen(true);
                }}
                className="h-9 gap-1.5 rounded-xl bg-slate-900 px-4 text-xs font-semibold text-white hover:bg-slate-800"
              >
                <Plus className="h-4 w-4" />
                Tambah User Baru
              </Button>
            )}
          </div>
        }
      />

      {/* 4 KPI Simetris */}
      {canViewUsers && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4 3xl:gap-6">
          <StatCard
            label="Total Akun Internal"
            value={formatNumber(summary.total)}
            unit="akun"
            tone="slate"
            icon={Users}
            hint={`${summary.superadminCount} akun Superadmin aktif`}
          />
          <StatCard
            label="Akun Aktif"
            value={formatNumber(summary.active)}
            unit="aktif"
            tone="emerald"
            icon={UserCheck}
            hint="Dapat mengakses ERP sesuai role"
          />
          <StatCard
            label="Akun Nonaktif / Terblokir"
            value={formatNumber(summary.inactive)}
            unit="akun"
            tone="rose"
            icon={UserX}
            hint="Sesi diblokir otomatis oleh kill-switch"
          />
          <StatCard
            label="Role & Matriks Izin"
            value={formatNumber(summary.totalRoles)}
            unit="role"
            tone="amber"
            icon={ShieldCheck}
            hint={`${allPermissions.length} izin granular tersedia`}
          />
        </div>
      )}

      {/* Segmented Tab Navigation */}
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 pb-3">
        {canViewUsers && (
          <>
            <button
              type="button"
              onClick={() => setActiveTab("users")}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                effectiveTab === "users"
                  ? "bg-slate-900 text-white shadow-2xs"
                  : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
              }`}
            >
              <Users className="h-3.5 w-3.5" />
              Daftar User
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("roles")}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                effectiveTab === "roles"
                  ? "bg-slate-900 text-white shadow-2xs"
                  : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
              }`}
            >
              <ShieldCheck className="h-3.5 w-3.5" />
              Role &amp; Matriks Hak Akses
            </button>
          </>
        )}
        {canViewAudit && (
          <button
            type="button"
            onClick={() => setActiveTab("audit")}
            className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
              effectiveTab === "audit"
                ? "bg-slate-900 text-white shadow-2xs"
                : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
            }`}
          >
            <Shield className="h-3.5 w-3.5" />
            CCTV Audit Log
          </button>
        )}
      </div>

      {/* TAB 1: DAFTAR USER */}
      {effectiveTab === "users" && canViewUsers && (
        <SectionCard noPadding>
          <div className="flex flex-col gap-3 border-b border-slate-100 p-4 sm:px-5 lg:flex-row lg:items-center lg:justify-between">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                setAppliedSearch(searchInput.trim());
                setPage(1);
              }}
              className="flex flex-1 flex-wrap items-center gap-2"
            >
              <div className="relative min-w-[200px] flex-1 sm:max-w-xs">
                <Search className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-slate-400" />
                <input
                  type="text"
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                  placeholder="Cari nama atau email user..."
                  className="h-9 w-full rounded-xl border border-slate-200 bg-slate-50/70 pr-3 pl-9 text-xs text-slate-900 placeholder:text-slate-400 focus:border-slate-400 focus:bg-white focus:outline-none"
                />
              </div>

              <select
                value={roleFilter}
                onChange={(e) => {
                  setRoleFilter(e.target.value);
                  setPage(1);
                }}
                aria-label="Filter Role"
                className="h-9 rounded-xl border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 focus:border-slate-400 focus:outline-none"
              >
                <option value="">Semua Role</option>
                {roles.map((r) => (
                  <option key={r.code} value={r.code}>
                    {r.name}
                  </option>
                ))}
              </select>

              <select
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(e.target.value);
                  setPage(1);
                }}
                aria-label="Filter Status Akun"
                className="h-9 rounded-xl border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 focus:border-slate-400 focus:outline-none"
              >
                <option value="">Semua Status</option>
                <option value="true">Aktif</option>
                <option value="false">Nonaktif</option>
              </select>

              <Button
                type="submit"
                variant="outline"
                size="sm"
                className="h-9 rounded-xl border-slate-200 bg-white text-xs text-slate-700"
              >
                Cari
              </Button>

              {hasUserFilters && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setSearchInput("");
                    setAppliedSearch("");
                    setRoleFilter("");
                    setStatusFilter("");
                    setPage(1);
                  }}
                  className="h-9 gap-1 rounded-xl text-xs text-slate-500 hover:text-slate-900"
                >
                  <X className="h-3.5 w-3.5" />
                  Reset
                </Button>
              )}
            </form>

            <p className="erp-num text-xs text-slate-500">
              Menampilkan <strong className="text-slate-800">{userItems.length}</strong>{" "}
              dari <strong className="text-slate-800">{pagedUsers?.totalCount ?? 0}</strong>{" "}
              akun
            </p>
          </div>

          {usersLoading ? (
            <div className="space-y-3 p-5">
              {[1, 2, 3].map((i) => (
                <Skeleton key={i} className="h-14 w-full rounded-xl" />
              ))}
            </div>
          ) : userItems.length === 0 ? (
            <div className="px-5 py-12 text-center text-xs text-slate-500">
              Tidak ada akun pengguna yang sesuai filter.
            </div>
          ) : (
            <>
              {/* Mobile Card-List */}
              <div className="divide-y divide-slate-100 md:hidden">
                {userItems.map((u) => {
                  const isSelf = u.id === currentUser?.id;
                  const canTouchTarget =
                    canManageUsers &&
                    (currentUser?.role === "superadmin" || u.role !== "superadmin");

                  return (
                    <div key={u.id} className="space-y-2.5 p-4">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="truncate text-sm font-bold text-slate-900">
                            {u.name}{" "}
                            {isSelf && (
                              <span className="text-[10px] font-semibold text-blue-600">
                                (Anda)
                              </span>
                            )}
                          </p>
                          <p className="truncate text-xs text-slate-500">{u.email}</p>
                        </div>
                        <span
                          className={`shrink-0 rounded-md px-2 py-0.5 text-[10px] font-bold ${
                            u.isActive
                              ? "bg-emerald-50 text-emerald-700"
                              : "bg-rose-50 text-rose-700"
                          }`}
                        >
                          {u.isActive ? "AKTIF" : "NONAKTIF"}
                        </span>
                      </div>

                      <div className="flex items-center justify-between text-xs">
                        <span
                          className={`rounded-md px-2 py-0.5 text-[10px] font-bold ${roleBadgeClass(u.role)}`}
                        >
                          {u.roleName}
                        </span>
                        <span className="erp-num text-[11px] text-slate-400">
                          Sesi v{u.tokenVersion}
                        </span>
                      </div>

                      {canTouchTarget && (
                        <div className="flex flex-wrap justify-end gap-1.5 border-t border-slate-100 pt-2">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => {
                              setEditingUser(u);
                              setUserFormOpen(true);
                            }}
                            className="h-8 gap-1 rounded-lg text-xs"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                            Edit
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => setResetPwdUser(u)}
                            className="h-8 gap-1 rounded-lg text-xs"
                          >
                            <KeyRound className="h-3.5 w-3.5" />
                            Reset
                          </Button>
                          {!isSelf && u.isActive && (
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => setRevokeUser(u)}
                              className="h-8 gap-1 rounded-lg border-rose-200 text-xs text-rose-600"
                            >
                              <LogOut className="h-3.5 w-3.5" />
                              Logout
                            </Button>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Desktop Table */}
              <div className="erp-scroll hidden overflow-x-auto md:block">
                <table className="min-w-full divide-y divide-slate-200/80 text-left text-xs">
                  <thead className="bg-slate-50/90 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                    <tr>
                      <th className="px-5 py-3">Pengguna</th>
                      <th className="px-4 py-3">Role &amp; Wewenang</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3 text-center">Versi Token</th>
                      <th className="px-5 py-3 text-right">Aksi Keamanan</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 bg-white">
                    {userItems.map((u) => {
                      const isSelf = u.id === currentUser?.id;
                      const canTouchTarget =
                        canManageUsers &&
                        (currentUser?.role === "superadmin" || u.role !== "superadmin");

                      return (
                        <tr key={u.id} className="align-middle hover:bg-slate-50/80">
                          <td className="px-5 py-3.5">
                            <p className="font-bold text-slate-900">
                              {u.name}{" "}
                              {isSelf && (
                                <span className="ml-1 rounded bg-blue-50 px-1.5 py-0.5 text-[10px] font-semibold text-blue-700">
                                  Sesi Anda
                                </span>
                              )}
                            </p>
                            <p className="mt-0.5 text-[11px] text-slate-500">
                              {u.email}
                            </p>
                          </td>
                          <td className="px-4 py-3.5 whitespace-nowrap">
                            <span
                              className={`rounded-md px-2.5 py-1 text-[10.5px] font-bold ${roleBadgeClass(u.role)}`}
                            >
                              {u.roleName}
                            </span>
                            <span className="erp-num ml-2 text-[10.5px] text-slate-400">
                              {u.role}
                            </span>
                          </td>
                          <td className="px-4 py-3.5 whitespace-nowrap">
                            <span
                              className={`rounded-md px-2 py-0.5 text-[10px] font-bold ${
                                u.isActive
                                  ? "bg-emerald-50 text-emerald-700"
                                  : "bg-rose-50 text-rose-700"
                              }`}
                            >
                              {u.isActive ? "AKTIF" : "NONAKTIF"}
                            </span>
                          </td>
                          <td className="erp-num px-4 py-3.5 text-center font-semibold text-slate-600">
                            v{u.tokenVersion}
                          </td>
                          <td className="px-5 py-3.5 text-right whitespace-nowrap">
                            {canTouchTarget ? (
                              <div className="inline-flex items-center gap-1">
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => {
                                    setEditingUser(u);
                                    setUserFormOpen(true);
                                  }}
                                  className="h-8 gap-1 rounded-lg px-2 text-xs text-slate-700 hover:bg-slate-100"
                                >
                                  <Pencil className="h-3.5 w-3.5" />
                                  Edit
                                </Button>
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => setResetPwdUser(u)}
                                  className="h-8 gap-1 rounded-lg px-2 text-xs text-blue-700 hover:bg-blue-50"
                                >
                                  <KeyRound className="h-3.5 w-3.5" />
                                  Reset
                                </Button>
                                {!isSelf && u.isActive && (
                                  <Button
                                    variant="ghost"
                                    size="sm"
                                    onClick={() => setRevokeUser(u)}
                                    className="h-8 gap-1 rounded-lg px-2 text-xs text-rose-600 hover:bg-rose-50"
                                    title="Paksa logout dari semua perangkat"
                                  >
                                    <LogOut className="h-3.5 w-3.5" />
                                    Kill-Switch
                                  </Button>
                                )}
                              </div>
                            ) : (
                              <span className="text-[11px] text-slate-400">Terkunci</span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </>
          )}

          {pagedUsers && pagedUsers.totalPages > 1 && (
            <div className="flex items-center justify-between border-t border-slate-100 bg-slate-50/50 px-5 py-3">
              <p className="erp-num text-xs text-slate-500">
                Halaman <strong className="text-slate-800">{pagedUsers.page}</strong> dari{" "}
                <strong className="text-slate-800">{pagedUsers.totalPages}</strong>
              </p>
              <div className="flex items-center gap-1.5">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={pagedUsers.page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="h-8 gap-1 rounded-lg border-slate-200 bg-white text-xs"
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                  Sebelumnya
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={pagedUsers.page >= pagedUsers.totalPages}
                  onClick={() => setPage((p) => p + 1)}
                  className="h-8 gap-1 rounded-lg border-slate-200 bg-white text-xs"
                >
                  Berikutnya
                  <ChevronRight className="h-3.5 w-3.5" />
                </Button>
              </div>
            </div>
          )}
        </SectionCard>
      )}

      {/* TAB 2: ROLE & MATRIKS HAK AKSES */}
      {effectiveTab === "roles" && canViewUsers && (
        <div className="space-y-4">
          {rolesLoading ? (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
              {[1, 2, 3].map((i) => (
                <Skeleton key={i} className="h-44 w-full rounded-2xl" />
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
              {roles.map((r) => (
                <SectionCard key={r.id}>
                  <div className="flex h-full flex-col justify-between gap-4">
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <span
                            className={`inline-block rounded-md px-2 py-0.5 text-[10px] font-bold uppercase ${roleBadgeClass(r.code)}`}
                          >
                            {r.code}
                          </span>
                          <h3 className="mt-1.5 text-sm font-bold text-slate-900">
                            {r.name}
                          </h3>
                        </div>
                        <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600">
                          {r.isSystem ? "Bawaan" : "Custom"}
                        </span>
                      </div>

                      <p className="mt-2 text-xs leading-relaxed text-slate-500">
                        {r.description || "Custom role organisasi."}
                      </p>
                    </div>

                    <div className="space-y-3 border-t border-slate-100 pt-3">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-slate-500">
                          Pengguna:{" "}
                          <strong className="erp-num text-slate-900">
                            {r.userCount}
                          </strong>
                        </span>
                        <span className="text-slate-500">
                          Izin Aktif:{" "}
                          <strong className="erp-num text-blue-700">
                            {r.permissions.length} / {allPermissions.length}
                          </strong>
                        </span>
                      </div>

                      <div className="flex items-center justify-end gap-1.5">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            setEditingRole(r);
                            setRoleDialogOpen(true);
                          }}
                          className="h-8 gap-1.5 rounded-xl border-slate-200 text-xs font-semibold"
                        >
                          <ShieldCheck className="h-3.5 w-3.5 text-blue-600" />
                          {canManageRoles && r.code !== "superadmin"
                            ? "Atur Matriks Izin"
                            : "Lihat Matriks"}
                        </Button>

                        {canManageRoles && !r.isSystem && (
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => setDeletingRole(r)}
                            className="h-8 rounded-xl px-2 text-rose-600 hover:bg-rose-50"
                            aria-label="Hapus custom role"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        )}
                      </div>
                    </div>
                  </div>
                </SectionCard>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 3: CCTV AUDIT LOG */}
      {effectiveTab === "audit" && canViewAudit && <AuditLogTab />}

      {/* MODALS */}
      <UserFormDialog
        open={userFormOpen}
        onOpenChange={setUserFormOpen}
        user={editingUser}
        roles={roles}
        actorRole={currentUser?.role ?? ""}
        actorUserId={currentUser?.id ?? 0}
        onSaved={refreshGovernance}
      />

      <ResetPasswordDialog
        user={resetPwdUser}
        onOpenChange={(open) => !open && setResetPwdUser(null)}
        onDone={refreshGovernance}
      />

      <RevokeSessionDialog
        user={revokeUser}
        onOpenChange={(open) => !open && setRevokeUser(null)}
        onDone={refreshGovernance}
      />

      <RoleFormDialog
        open={roleDialogOpen}
        onOpenChange={setRoleDialogOpen}
        role={editingRole}
        allPermissions={allPermissions}
        readOnly={!canManageRoles}
        onSaved={refreshGovernance}
      />

      {/* Dialog Konfirmasi Hapus Custom Role */}
      <Dialog
        open={Boolean(deletingRole)}
        onOpenChange={(open) => !open && setDeletingRole(null)}
      >
        <DialogContent className="rounded-2xl border-slate-200 bg-white sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="text-base font-bold text-slate-900">
              Hapus Custom Role?
            </DialogTitle>
            <DialogDescription className="text-xs leading-relaxed text-slate-600">
              Custom role <strong className="text-slate-900">{deletingRole?.name}</strong>{" "}
              ({deletingRole?.code}) akan dihapus permanen. Pastikan sudah tidak ada
              user yang memakai role ini.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setDeletingRole(null)}
              className="rounded-xl border-slate-300"
            >
              Batal
            </Button>
            <Button
              type="button"
              disabled={isDeletingRole}
              onClick={handleDeleteRole}
              className="rounded-xl bg-rose-600 text-white hover:bg-rose-700"
            >
              {isDeletingRole ? "Menghapus..." : "Ya, Hapus Role"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

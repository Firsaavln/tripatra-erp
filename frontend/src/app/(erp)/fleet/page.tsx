"use client";

import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  Archive,
  CheckCircle2,
  Fuel,
  Pencil,
  Plus,
  Search,
  ShieldAlert,
  Truck,
  UserCheck,
  Users,
  X,
} from "lucide-react";
import { apiFetch, ApiError } from "@/lib/api";
import { formatLiter, formatNumber } from "@/lib/format";
import { hasPermission } from "@/lib/permissions";
import type { AuthUser } from "@/types/api";
import type {
  DriverItem,
  FleetOverviewResponse,
  VehicleItem,
} from "@/types/master";
import { PageHeader, SectionCard } from "@/components/layout/PagePrimitives";
import { StatCard } from "@/components/dashboard/StatCard";
import {
  DriverFormDialog,
  VehicleFormDialog,
} from "@/components/master/FleetFormDialogs";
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

export default function FleetPage() {
  const queryClient = useQueryClient();

  const [searchInput, setSearchInput] = useState("");
  const [appliedSearch, setAppliedSearch] = useState("");

  const [vehicleDialogOpen, setVehicleDialogOpen] = useState(false);
  const [editingVehicle, setEditingVehicle] = useState<VehicleItem | null>(null);
  const [driverDialogOpen, setDriverDialogOpen] = useState(false);
  const [editingDriver, setEditingDriver] = useState<DriverItem | null>(null);

  const [archiveTarget, setArchiveTarget] = useState<{
    type: "vehicle" | "driver";
    id: number;
    label: string;
  } | null>(null);
  const [isArchiving, setIsArchiving] = useState(false);

  const { data: currentUser, isLoading: isAuthLoading } = useQuery({
    queryKey: ["auth-me"],
    queryFn: () => apiFetch<AuthUser>("/auth/me"),
  });

  const canView = hasPermission(currentUser, "master.fleet.view");
  const canManage = hasPermission(currentUser, "master.fleet.manage");

  const { data, isLoading } = useQuery({
    queryKey: ["fleet", appliedSearch],
    queryFn: () => {
      const qs = appliedSearch ? `?q=${encodeURIComponent(appliedSearch)}` : "";
      return apiFetch<FleetOverviewResponse>(`/master/fleet${qs}`);
    },
    enabled: canView,
  });

  const refreshAll = () => {
    queryClient.invalidateQueries({ queryKey: ["fleet"] });
    queryClient.invalidateQueries({ queryKey: ["delivery-order-form-options"] });
    queryClient.invalidateQueries({ queryKey: ["dashboard"] });
  };

  const handleConfirmArchive = async () => {
    if (!archiveTarget) return;
    setIsArchiving(true);
    try {
      const endpoint =
        archiveTarget.type === "vehicle"
          ? `/master/fleet/vehicles/${archiveTarget.id}`
          : `/master/fleet/drivers/${archiveTarget.id}`;
      await apiFetch<void>(endpoint, { method: "DELETE" });
      toast.success(`${archiveTarget.label} berhasil diarsipkan.`);
      setArchiveTarget(null);
      refreshAll();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Gagal mengarsipkan data.");
    } finally {
      setIsArchiving(false);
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

  if (!canView) {
    return (
      <SectionCard>
        <div className="flex flex-col items-center justify-center py-14 text-center">
          <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-50 text-rose-600">
            <ShieldAlert className="h-6 w-6" />
          </div>
          <h2 className="text-base font-bold text-slate-900">Akses Terbatas</h2>
          <p className="mt-1 max-w-md text-xs leading-relaxed text-slate-500">
            Role akun Anda tidak memiliki izin <strong>Lihat Armada &amp; Supir</strong>.
            Hubungi Superadmin jika Anda memerlukan akses ke modul Armada &amp; Pengemudi.
          </p>
        </div>
      </SectionCard>
    );
  }

  const summary = data?.summary ?? {
    totalVehicles: 0,
    activeVehicles: 0,
    totalCapacityLiter: 0,
    totalDrivers: 0,
    activeDrivers: 0,
  };
  const vehicles = data?.vehicles ?? [];
  const drivers = data?.drivers ?? [];

  return (
    <div className="space-y-5 3xl:space-y-6">
      <PageHeader
        title="Armada & Pengemudi"
        subtitle="Kelola truk tangki, kapasitas angkut liter, dan supir operasional untuk penerbitan Delivery Order"
        actions={
          canManage && (
            <>
              <Button
                variant="outline"
                onClick={() => {
                  setEditingDriver(null);
                  setDriverDialogOpen(true);
                }}
                className="h-9 gap-1.5 rounded-xl border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-700 3xl:h-10 3xl:text-sm"
              >
                <Plus className="h-4 w-4" />
                Tambah Supir
              </Button>
              <Button
                onClick={() => {
                  setEditingVehicle(null);
                  setVehicleDialogOpen(true);
                }}
                className="h-9 gap-1.5 rounded-xl bg-slate-900 px-4 text-xs font-semibold text-white hover:bg-slate-800 3xl:h-10 3xl:text-sm"
              >
                <Plus className="h-4 w-4" />
                Tambah Armada
              </Button>
            </>
          )
        }
      />

      {/* 4 KPI Cards Simetris */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4 3xl:gap-6">
        <StatCard
          label="Total Armada"
          value={formatNumber(summary.totalVehicles)}
          unit="unit"
          tone="slate"
          icon={Truck}
          hint={`${summary.activeVehicles} unit aktif beroperasi`}
        />
        <StatCard
          label="Kapasitas Angkut Aktif"
          value={formatNumber(summary.totalCapacityLiter)}
          unit="L"
          tone="sky"
          icon={Fuel}
          hint="Akumulasi kapasitas tangki aktif"
        />
        <StatCard
          label="Total Pengemudi"
          value={formatNumber(summary.totalDrivers)}
          unit="orang"
          tone="amber"
          icon={Users}
          hint="Terdaftar pada sistem operasional"
        />
        <StatCard
          label="Pengemudi Aktif"
          value={formatNumber(summary.activeDrivers)}
          unit="aktif"
          tone="emerald"
          icon={UserCheck}
          hint="Siap ditugaskan pada Delivery Order"
        />
      </div>

      {/* Bar Pencarian Bersama */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          setAppliedSearch(searchInput.trim());
        }}
        className="flex flex-wrap items-center gap-2 rounded-2xl border border-slate-200/90 bg-white p-3.5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] sm:px-4"
      >
        <div className="relative min-w-[220px] flex-1 sm:max-w-md">
          <Search className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Cari nomor polisi, jenis armada, nama supir, atau no. SIM..."
            className="h-9 w-full rounded-xl border border-slate-200 bg-slate-50/70 pr-3 pl-9 text-xs text-slate-900 placeholder:text-slate-400 focus:border-slate-400 focus:bg-white focus:outline-none 3xl:h-10 3xl:text-sm"
          />
        </div>
        <Button
          type="submit"
          variant="outline"
          size="sm"
          className="h-9 rounded-xl border-slate-200 bg-white text-xs text-slate-700 3xl:h-10 3xl:text-sm"
        >
          Cari
        </Button>
        {appliedSearch && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => {
              setSearchInput("");
              setAppliedSearch("");
            }}
            className="h-9 gap-1 rounded-xl text-xs text-slate-500 hover:text-slate-900"
          >
            <X className="h-3.5 w-3.5" />
            Reset
          </Button>
        )}
      </form>

      {/* Split Simetris 6 + 6 */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 3xl:gap-6">
        {/* Kiri: Daftar Armada Tangki */}
        <SectionCard
          className="lg:col-span-6"
          title="Armada Truk Tangki"
          subtitle="Nomor polisi dan kapasitas tangki per unit"
          actions={
            <span className="erp-num rounded-lg bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-slate-600">
              {vehicles.length} Unit
            </span>
          }
          noPadding
        >
          {isLoading ? (
            <div className="space-y-3 p-4">
              {[1, 2].map((i) => (
                <Skeleton key={i} className="h-16 w-full rounded-xl" />
              ))}
            </div>
          ) : vehicles.length === 0 ? (
            <div className="px-5 py-12 text-center text-xs text-slate-400">
              Tidak ada armada yang sesuai.
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {vehicles.map((v) => (
                <div
                  key={v.id}
                  className="flex flex-col gap-3 p-4 transition hover:bg-slate-50/70 sm:flex-row sm:items-center sm:justify-between sm:px-5"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-sky-50 text-sky-600">
                      <Truck className="h-5 w-5" />
                    </div>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="erp-num text-sm font-bold text-slate-900">
                          {v.plateNumber}
                        </span>
                        <span
                          className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[10px] font-semibold ${
                            v.isActive
                              ? "bg-emerald-50 text-emerald-700"
                              : "bg-slate-100 text-slate-500"
                          }`}
                        >
                          <CheckCircle2 className="h-3 w-3" />
                          {v.isActive ? "Aktif" : "Nonaktif"}
                        </span>
                      </div>
                      <p className="mt-0.5 text-xs text-slate-500">
                        {v.vehicleType} &middot;{" "}
                        <strong className="erp-num text-slate-700">
                          {formatLiter(v.capacityLiter)}
                        </strong>{" "}
                        &middot; <span className="erp-num">{v.deliveryOrdersCount}</span> DO
                      </p>
                    </div>
                  </div>

                  {canManage && (
                    <div className="flex shrink-0 items-center justify-end gap-1">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                          setEditingVehicle(v);
                          setVehicleDialogOpen(true);
                        }}
                        className="h-8 gap-1 rounded-lg px-2.5 text-xs text-slate-700 hover:bg-slate-100"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                        Edit
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() =>
                          setArchiveTarget({
                            type: "vehicle",
                            id: v.id,
                            label: `Armada ${v.plateNumber}`,
                          })
                        }
                        className="h-8 gap-1 rounded-lg px-2.5 text-xs text-rose-600 hover:bg-rose-50"
                      >
                        <Archive className="h-3.5 w-3.5" />
                        Arsip
                      </Button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </SectionCard>

        {/* Kanan: Daftar Pengemudi */}
        <SectionCard
          className="lg:col-span-6"
          title="Daftar Pengemudi (Supir)"
          subtitle="Identitas pengemudi dan informasi kontak lapangan"
          actions={
            <span className="erp-num rounded-lg bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-slate-600">
              {drivers.length} Orang
            </span>
          }
          noPadding
        >
          {isLoading ? (
            <div className="space-y-3 p-4">
              {[1, 2].map((i) => (
                <Skeleton key={i} className="h-16 w-full rounded-xl" />
              ))}
            </div>
          ) : drivers.length === 0 ? (
            <div className="px-5 py-12 text-center text-xs text-slate-400">
              Tidak ada pengemudi yang sesuai.
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {drivers.map((d) => (
                <div
                  key={d.id}
                  className="flex flex-col gap-3 p-4 transition hover:bg-slate-50/70 sm:flex-row sm:items-center sm:justify-between sm:px-5"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-xs font-bold text-amber-700">
                      {d.name.slice(0, 2).toUpperCase()}
                    </div>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="truncate text-sm font-bold text-slate-900">
                          {d.name}
                        </span>
                        <span
                          className={`rounded-md px-2 py-0.5 text-[10px] font-semibold ${
                            d.isActive
                              ? "bg-emerald-50 text-emerald-700"
                              : "bg-slate-100 text-slate-500"
                          }`}
                        >
                          {d.isActive ? "Aktif" : "Nonaktif"}
                        </span>
                      </div>
                      <p className="mt-0.5 text-xs text-slate-500">
                        <span className="erp-num">{d.phone || "No. HP belum diisi"}</span>
                        {d.licenseNumber ? ` · SIM: ${d.licenseNumber}` : ""} &middot;{" "}
                        <span className="erp-num">{d.deliveryOrdersCount}</span> DO
                      </p>
                    </div>
                  </div>

                  {canManage && (
                    <div className="flex shrink-0 items-center justify-end gap-1">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                          setEditingDriver(d);
                          setDriverDialogOpen(true);
                        }}
                        className="h-8 gap-1 rounded-lg px-2.5 text-xs text-slate-700 hover:bg-slate-100"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                        Edit
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() =>
                          setArchiveTarget({
                            type: "driver",
                            id: d.id,
                            label: `Pengemudi ${d.name}`,
                          })
                        }
                        className="h-8 gap-1 rounded-lg px-2.5 text-xs text-rose-600 hover:bg-rose-50"
                      >
                        <Archive className="h-3.5 w-3.5" />
                        Arsip
                      </Button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </SectionCard>
      </div>

      {/* Modals */}
      {canManage && (
        <>
          <VehicleFormDialog
            open={vehicleDialogOpen}
            onOpenChange={setVehicleDialogOpen}
            vehicle={editingVehicle}
            onSaved={refreshAll}
          />
          <DriverFormDialog
            open={driverDialogOpen}
            onOpenChange={setDriverDialogOpen}
            driver={editingDriver}
            onSaved={refreshAll}
          />
        </>
      )}

      <Dialog
        open={Boolean(archiveTarget)}
        onOpenChange={(open) => !open && setArchiveTarget(null)}
      >
        <DialogContent className="rounded-2xl border-slate-200 bg-white sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="text-base font-bold text-slate-900">
              Arsipkan Data Operasional?
            </DialogTitle>
            <DialogDescription className="text-xs leading-relaxed text-slate-600">
              <strong className="text-slate-900">{archiveTarget?.label}</strong> akan
              disembunyikan dari pilihan DO baru tanpa menghapus arsip surat jalan lama.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setArchiveTarget(null)}
              className="rounded-xl border-slate-300"
            >
              Batal
            </Button>
            <Button
              type="button"
              disabled={isArchiving}
              onClick={handleConfirmArchive}
              className="rounded-xl bg-rose-600 text-white hover:bg-rose-700"
            >
              {isArchiving ? "Mengarsipkan..." : "Ya, Arsipkan"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

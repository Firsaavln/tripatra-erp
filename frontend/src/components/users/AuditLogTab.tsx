"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  ChevronLeft,
  ChevronRight,
  Eye,
  Search,
  Shield,
  X,
} from "lucide-react";
import { apiFetch } from "@/lib/api";
import type { PagedResult } from "@/types/master";
import type { AuditLogItem } from "@/types/users";
import { SectionCard } from "@/components/layout/PagePrimitives";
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

function formatDateTimeWib(iso: string): string {
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return iso;
  return (
    new Intl.DateTimeFormat("id-ID", {
      timeZone: "Asia/Jakarta",
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hour12: false,
    }).format(dt) + " WIB"
  );
}

function prettyJson(raw: string | null): string {
  if (!raw) return "-";
  try {
    return JSON.stringify(JSON.parse(raw), null, 2);
  } catch {
    return raw;
  }
}

function actionBadgeTone(action: string): string {
  if (
    action.includes("FAILED") ||
    action.includes("DEACTIVATED") ||
    action.includes("REVOKED") ||
    action.includes("DELETED") ||
    action.includes("VOID")
  ) {
    return "bg-rose-50 text-rose-700";
  }
  if (action.includes("CREATED") || action.includes("SUCCESS")) {
    return "bg-emerald-50 text-emerald-700";
  }
  if (action.includes("RESET") || action.includes("UPDATED")) {
    return "bg-amber-50 text-amber-800";
  }
  return "bg-slate-100 text-slate-700";
}

export function AuditLogTab() {
  const [searchInput, setSearchInput] = useState("");
  const [appliedSearch, setAppliedSearch] = useState("");
  const [moduleFilter, setModuleFilter] = useState("");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [page, setPage] = useState(1);
  const [inspecting, setInspecting] = useState<AuditLogItem | null>(null);

  const { data: paged, isLoading } = useQuery({
    queryKey: ["audit-logs", appliedSearch, moduleFilter, fromDate, toDate, page],
    queryFn: () => {
      const params = new URLSearchParams({
        page: String(page),
        pageSize: "15",
      });
      if (appliedSearch) params.set("q", appliedSearch);
      if (moduleFilter) params.set("module", moduleFilter);
      if (fromDate) params.set("from", fromDate);
      if (toDate) params.set("to", toDate);
      return apiFetch<PagedResult<AuditLogItem>>(
        `/audit-logs?${params.toString()}`
      );
    },
  });

  const items = paged?.items ?? [];
  const hasFilters = Boolean(appliedSearch || moduleFilter || fromDate || toDate);

  return (
    <>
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
                placeholder="Cari aktor, email, referensi, alasan..."
                className="h-9 w-full rounded-xl border border-slate-200 bg-slate-50/70 pr-3 pl-9 text-xs text-slate-900 placeholder:text-slate-400 focus:border-slate-400 focus:bg-white focus:outline-none"
              />
            </div>

            <select
              value={moduleFilter}
              onChange={(e) => {
                setModuleFilter(e.target.value);
                setPage(1);
              }}
              aria-label="Filter Modul Audit"
              className="h-9 rounded-xl border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 focus:border-slate-400 focus:outline-none"
            >
              <option value="">Semua Modul</option>
              <option value="Auth">Auth (Login)</option>
              <option value="Governance">Governance (User &amp; Role)</option>
              <option value="Billing">Billing (Invoice &amp; Bayar)</option>
              <option value="DeliveryOrders">Delivery Orders</option>
              <option value="Reports">Laporan &amp; Export</option>
            </select>

            <input
              type="date"
              value={fromDate}
              onChange={(e) => {
                setFromDate(e.target.value);
                setPage(1);
              }}
              aria-label="Tanggal Mulai"
              className="erp-num h-9 rounded-xl border border-slate-200 bg-white px-3 text-xs text-slate-700 focus:border-slate-400 focus:outline-none"
            />
            <input
              type="date"
              value={toDate}
              onChange={(e) => {
                setToDate(e.target.value);
                setPage(1);
              }}
              aria-label="Tanggal Akhir"
              className="erp-num h-9 rounded-xl border border-slate-200 bg-white px-3 text-xs text-slate-700 focus:border-slate-400 focus:outline-none"
            />

            <Button
              type="submit"
              variant="outline"
              size="sm"
              className="h-9 rounded-xl border-slate-200 bg-white text-xs text-slate-700"
            >
              Cari
            </Button>

            {hasFilters && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => {
                  setSearchInput("");
                  setAppliedSearch("");
                  setModuleFilter("");
                  setFromDate("");
                  setToDate("");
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
            Total <strong className="text-slate-800">{paged?.totalCount ?? 0}</strong> jejak tercatat
          </p>
        </div>

        {isLoading ? (
          <div className="space-y-2.5 p-5">
            {[1, 2, 3, 4].map((i) => (
              <Skeleton key={i} className="h-14 w-full rounded-xl" />
            ))}
          </div>
        ) : items.length === 0 ? (
          <div className="px-5 py-14 text-center">
            <Shield className="mx-auto h-8 w-8 text-slate-300" />
            <p className="mt-2 text-sm font-semibold text-slate-700">
              Belum ada jejak aktivitas yang cocok
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Seluruh login, perubahan akun, matriks role, dan aksi sensitif otomatis
              terekam permanen di sini.
            </p>
          </div>
        ) : (
          <div className="erp-scroll overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200/80 text-left text-xs">
              <thead className="bg-slate-50/90 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-5 py-3">Waktu (WIB)</th>
                  <th className="px-4 py-3">Aktor &amp; Role</th>
                  <th className="px-4 py-3">Modul &amp; Aksi</th>
                  <th className="px-4 py-3">Target / Referensi &amp; Alasan</th>
                  <th className="px-4 py-3">IP</th>
                  <th className="px-5 py-3 text-right">Detail</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {items.map((log) => (
                  <tr key={log.id} className="align-middle hover:bg-slate-50/80">
                    <td className="erp-num px-5 py-3 text-[11px] text-slate-600 whitespace-nowrap">
                      {formatDateTimeWib(log.createdAt)}
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-semibold text-slate-900">{log.actorName}</p>
                      <p className="text-[10.5px] text-slate-500">
                        {log.actorEmail ?? "-"} &middot;{" "}
                        <span className="uppercase">{log.actorRole}</span>
                      </p>
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <span className="mr-1.5 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600">
                        {log.module}
                      </span>
                      <span
                        className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${actionBadgeTone(log.action)}`}
                      >
                        {log.action}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-medium text-slate-800">
                        {log.entityName}
                        {log.entityReference ? ` · ${log.entityReference}` : ""}
                      </p>
                      {log.reason && (
                        <p className="mt-0.5 max-w-md truncate text-[11px] italic text-slate-500">
                          &ldquo;{log.reason}&rdquo;
                        </p>
                      )}
                    </td>
                    <td className="erp-num px-4 py-3 text-[11px] text-slate-500 whitespace-nowrap">
                      {log.ipAddress ?? "-"}
                    </td>
                    <td className="px-5 py-3 text-right whitespace-nowrap">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setInspecting(log)}
                        className="h-7 gap-1 rounded-lg px-2 text-xs text-slate-700 hover:bg-slate-100"
                      >
                        <Eye className="h-3.5 w-3.5" />
                        Inspeksi
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {paged && paged.totalPages > 1 && (
          <div className="flex items-center justify-between border-t border-slate-100 bg-slate-50/50 px-5 py-3">
            <p className="erp-num text-xs text-slate-500">
              Halaman <strong className="text-slate-800">{paged.page}</strong> dari{" "}
              <strong className="text-slate-800">{paged.totalPages}</strong>
            </p>
            <div className="flex items-center gap-1.5">
              <Button
                variant="outline"
                size="sm"
                disabled={paged.page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="h-8 gap-1 rounded-lg border-slate-200 bg-white text-xs"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
                Sebelumnya
              </Button>
              <Button
                variant="outline"
                size="sm"
                disabled={paged.page >= paged.totalPages}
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

      {/* Modal Inspeksi Before / After */}
      <Dialog
        open={Boolean(inspecting)}
        onOpenChange={(open) => !open && setInspecting(null)}
      >
        <DialogContent className="max-h-[90vh] overflow-y-auto rounded-2xl border-slate-200 bg-white sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle className="text-base font-bold text-slate-900">
              Detail Jejak Audit #{inspecting?.id}
            </DialogTitle>
            <DialogDescription className="text-xs text-slate-500">
              {inspecting
                ? `${formatDateTimeWib(inspecting.createdAt)} · ${inspecting.module} · ${inspecting.action}`
                : ""}
            </DialogDescription>
          </DialogHeader>

          {inspecting && (
            <div className="space-y-4 text-xs">
              <div className="grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 sm:grid-cols-2">
                <div>
                  <p className="text-[10px] font-bold uppercase text-slate-500">Aktor</p>
                  <p className="mt-0.5 font-semibold text-slate-900">
                    {inspecting.actorName} ({inspecting.actorRole})
                  </p>
                  <p className="text-[11px] text-slate-500">
                    {inspecting.actorEmail ?? "-"} · IP: {inspecting.ipAddress ?? "-"}
                  </p>
                </div>
                <div>
                  <p className="text-[10px] font-bold uppercase text-slate-500">
                    Objek &amp; Referensi
                  </p>
                  <p className="mt-0.5 font-semibold text-slate-900">
                    {inspecting.entityName}
                    {inspecting.entityId ? ` (ID: ${inspecting.entityId})` : ""}
                  </p>
                  <p className="text-[11px] text-slate-500">
                    {inspecting.entityReference ?? "-"}
                  </p>
                </div>
              </div>

              {inspecting.reason && (
                <div className="rounded-xl border border-amber-200 bg-amber-50/70 px-3.5 py-2.5">
                  <p className="text-[10px] font-bold uppercase text-amber-800">Alasan</p>
                  <p className="mt-0.5 text-slate-800">{inspecting.reason}</p>
                </div>
              )}

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <p className="mb-1 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                    Data Sebelum (Old Values)
                  </p>
                  <pre className="erp-scroll max-h-60 overflow-auto rounded-xl border border-slate-200 bg-slate-950 p-3 font-mono text-[11px] text-slate-200">
                    {prettyJson(inspecting.oldValuesJson)}
                  </pre>
                </div>
                <div>
                  <p className="mb-1 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                    Data Sesudah (New Values)
                  </p>
                  <pre className="erp-scroll max-h-60 overflow-auto rounded-xl border border-slate-200 bg-slate-950 p-3 font-mono text-[11px] text-emerald-300">
                    {prettyJson(inspecting.newValuesJson)}
                  </pre>
                </div>
              </div>
            </div>
          )}

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setInspecting(null)}
              className="rounded-xl border-slate-300"
            >
              Tutup
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

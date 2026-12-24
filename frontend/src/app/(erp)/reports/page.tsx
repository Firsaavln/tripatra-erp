"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  AlertTriangle,
  Building2,
  Clock,
  FileSpreadsheet,
  Lock,
  Receipt,
  Truck,
  Wallet,
} from "lucide-react";
import { apiDownloadFile, apiFetch, ApiError } from "@/lib/api";
import { formatDateId, formatLiter, formatNumber, formatRupiah } from "@/lib/format";
import { hasPermission } from "@/lib/permissions";
import type { AuthUser } from "@/types/api";
import type { BankAccountListResponse } from "@/types/master";
import type {
  ArAgingReportResponse,
  CashflowReportResponse,
  DeliveryOrderReportResponse,
  InvoiceReportResponse,
} from "@/types/reports";
import { PageHeader, SectionCard } from "@/components/layout/PagePrimitives";
import { StatCard } from "@/components/dashboard/StatCard";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";

type ReportTab = "invoices" | "cashflow" | "ar-aging" | "delivery-orders";

function todayIso(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
}

export default function ReportsCenterPage() {
  const [selectedTab, setSelectedTab] = useState<ReportTab>("invoices");
  const [fromDate, setFromDate] = useState("2025-01-01");
  const [toDate, setToDate] = useState(todayIso);
  const [asOfDate, setAsOfDate] = useState(todayIso);

  const [invStatus, setInvStatus] = useState("");
  const [bankFilter, setBankFilter] = useState("");
  const [doPaymentType, setDoPaymentType] = useState("");
  const [doStatus, setDoStatus] = useState("");
  const [isExporting, setIsExporting] = useState(false);

  const { data: currentUser } = useQuery({
    queryKey: ["auth-me"],
    queryFn: () => apiFetch<AuthUser>("/auth/me"),
  });

  const canSalesView = hasPermission(currentUser, "reports.sales.view");
  const canSalesExport = hasPermission(currentUser, "reports.sales.export");
  const canCashView = hasPermission(currentUser, "reports.cashflow.view");
  const canCashExport = hasPermission(currentUser, "reports.cashflow.export");
  const canAgingView = hasPermission(currentUser, "reports.ar_aging.view");
  const canAgingExport = hasPermission(currentUser, "reports.ar_aging.export");
  const canOpsView = hasPermission(currentUser, "reports.operations.view");
  const canOpsExport = hasPermission(currentUser, "reports.operations.export");

  const availableTabs: Array<{ id: ReportTab; label: string; icon: typeof Receipt }> = [
    ...(canSalesView ? [{ id: "invoices" as const, label: "Invoice & PPN 11%", icon: Receipt }] : []),
    ...(canCashView ? [{ id: "cashflow" as const, label: "Kas & Rekonsiliasi Bank", icon: Wallet }] : []),
    ...(canAgingView ? [{ id: "ar-aging" as const, label: "Umur Piutang (Aging)", icon: Clock }] : []),
    ...(canOpsView ? [{ id: "delivery-orders" as const, label: "Operasional DO & Armada", icon: Truck }] : []),
  ];

  const activeTab: ReportTab = availableTabs.some((t) => t.id === selectedTab)
    ? selectedTab
    : (availableTabs[0]?.id ?? "invoices");

  const { data: bankRes } = useQuery({
    queryKey: ["bank-accounts"],
    queryFn: () => apiFetch<BankAccountListResponse>("/master/bank-accounts"),
    enabled: canCashView,
  });

  const { data: invReport, isLoading: invLoading } = useQuery({
    queryKey: ["report-invoices", fromDate, toDate, invStatus],
    queryFn: () => {
      const qs = new URLSearchParams({ from: fromDate, to: toDate });
      if (invStatus) qs.set("status", invStatus);
      return apiFetch<InvoiceReportResponse>(`/reports/invoices?${qs.toString()}`);
    },
    enabled: activeTab === "invoices" && canSalesView,
  });

  const { data: cashReport, isLoading: cashLoading } = useQuery({
    queryKey: ["report-cashflow", fromDate, toDate, bankFilter],
    queryFn: () => {
      const qs = new URLSearchParams({ from: fromDate, to: toDate });
      if (bankFilter) qs.set("bankAccountId", bankFilter);
      return apiFetch<CashflowReportResponse>(`/reports/cashflow?${qs.toString()}`);
    },
    enabled: activeTab === "cashflow" && canCashView,
  });

  const { data: agingReport, isLoading: agingLoading } = useQuery({
    queryKey: ["report-ar-aging", asOfDate],
    queryFn: () =>
      apiFetch<ArAgingReportResponse>(`/reports/ar-aging?asOfDate=${asOfDate}`),
    enabled: activeTab === "ar-aging" && canAgingView,
  });

  const { data: doReport, isLoading: doLoading } = useQuery({
    queryKey: ["report-delivery-orders", fromDate, toDate, doPaymentType, doStatus],
    queryFn: () => {
      const qs = new URLSearchParams({ from: fromDate, to: toDate });
      if (doPaymentType) qs.set("paymentType", doPaymentType);
      if (doStatus) qs.set("status", doStatus);
      return apiFetch<DeliveryOrderReportResponse>(`/reports/delivery-orders?${qs.toString()}`);
    },
    enabled: activeTab === "delivery-orders" && canOpsView,
  });

  const canExportCurrent =
    (activeTab === "invoices" && canSalesExport) ||
    (activeTab === "cashflow" && canCashExport) ||
    (activeTab === "ar-aging" && canAgingExport) ||
    (activeTab === "delivery-orders" && canOpsExport);

  const handleExportExcel = async () => {
    setIsExporting(true);
    try {
      if (activeTab === "invoices") {
        const qs = new URLSearchParams({ from: fromDate, to: toDate });
        if (invStatus) qs.set("status", invStatus);
        await apiDownloadFile(`/reports/invoices/export?${qs.toString()}`, "Laporan-Invoice-PPN.xlsx");
      } else if (activeTab === "cashflow") {
        const qs = new URLSearchParams({ from: fromDate, to: toDate });
        if (bankFilter) qs.set("bankAccountId", bankFilter);
        await apiDownloadFile(`/reports/cashflow/export?${qs.toString()}`, "Laporan-Kas-Bank.xlsx");
      } else if (activeTab === "ar-aging") {
        await apiDownloadFile(`/reports/ar-aging/export?asOfDate=${asOfDate}`, "Laporan-Umur-Piutang.xlsx");
      } else {
        const qs = new URLSearchParams({ from: fromDate, to: toDate });
        if (doPaymentType) qs.set("paymentType", doPaymentType);
        if (doStatus) qs.set("status", doStatus);
        await apiDownloadFile(`/reports/delivery-orders/export?${qs.toString()}`, "Laporan-Delivery-Order.xlsx");
      }
      toast.success("File Excel (.xlsx) berhasil diunduh & tercatat di Audit Log.");
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Gagal mengekspor Excel.");
    } finally {
      setIsExporting(false);
    }
  };

  const applyPreset = (preset: "2y" | "2026" | "2025" | "month") => {
    const today = todayIso();
    if (preset === "2y") {
      setFromDate("2025-01-01");
      setToDate(today);
    } else if (preset === "2026") {
      setFromDate("2026-01-01");
      setToDate("2026-12-31");
    } else if (preset === "2025") {
      setFromDate("2025-01-01");
      setToDate("2025-12-31");
    } else {
      setFromDate(`${today.slice(0, 7)}-01`);
      setToDate(today);
    }
  };

  if (currentUser && availableTabs.length === 0) {
    return (
      <div className="space-y-5">
        <PageHeader
          title="Pusat Laporan & Export Excel"
          subtitle="Rekapitulasi penjualan, pajak PPN, arus kas bank, piutang, dan operasional"
        />
        <SectionCard>
          <div className="py-12 text-center">
            <Lock className="mx-auto h-9 w-9 text-slate-300" />
            <p className="mt-3 text-sm font-bold text-slate-800">Akses Terbatas</p>
            <p className="mt-1 text-xs text-slate-500">
              Role Anda belum diberikan izin akses laporan pada Matriks RBAC.
            </p>
          </div>
        </SectionCard>
      </div>
    );
  }

  return (
    <div className="space-y-5 3xl:space-y-6">
      <PageHeader
        title="Pusat Laporan & Export Excel"
        subtitle="Tarik data lintas periode hingga 2 tahun terakhir dan unduh format Excel (.xlsx) siap audit"
        actions={
          canExportCurrent && (
            <Button
              onClick={handleExportExcel}
              disabled={isExporting}
              className="h-9 gap-2 rounded-xl bg-emerald-700 px-4 text-xs font-semibold text-white hover:bg-emerald-800"
            >
              <FileSpreadsheet className="h-4 w-4" />
              {isExporting ? "Menyiapkan Excel..." : "Export Excel (.xlsx)"}
            </Button>
          )
        }
      />

      {/* Tab Laporan */}
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 pb-3">
        {availableTabs.map((tab) => {
          const Icon = tab.icon;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSelectedTab(tab.id)}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                activeTab === tab.id
                  ? "bg-slate-900 text-white shadow-2xs"
                  : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Bar Filter Periode & Preset Cepat */}
      <SectionCard>
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          {activeTab === "ar-aging" ? (
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="font-semibold text-slate-700">Per Tanggal Acuan:</span>
              <input
                type="date"
                value={asOfDate}
                onChange={(e) => setAsOfDate(e.target.value)}
                className="erp-num h-9 rounded-xl border border-slate-200 bg-white px-3 text-xs text-slate-900"
              />
            </div>
          ) : (
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="font-semibold text-slate-700">Periode:</span>
              <input
                type="date"
                value={fromDate}
                onChange={(e) => setFromDate(e.target.value)}
                className="erp-num h-9 rounded-xl border border-slate-200 bg-white px-3 text-xs text-slate-900"
              />
              <span className="text-slate-400">s/d</span>
              <input
                type="date"
                value={toDate}
                onChange={(e) => setToDate(e.target.value)}
                className="erp-num h-9 rounded-xl border border-slate-200 bg-white px-3 text-xs text-slate-900"
              />

              <div className="ml-1 flex flex-wrap items-center gap-1">
                <Button type="button" variant="outline" size="sm" onClick={() => applyPreset("2y")} className="h-8 rounded-lg text-[11px]">
                  2 Tahun (2025–2026)
                </Button>
                <Button type="button" variant="outline" size="sm" onClick={() => applyPreset("2026")} className="h-8 rounded-lg text-[11px]">
                  2026
                </Button>
                <Button type="button" variant="outline" size="sm" onClick={() => applyPreset("2025")} className="h-8 rounded-lg text-[11px]">
                  2025
                </Button>
                <Button type="button" variant="outline" size="sm" onClick={() => applyPreset("month")} className="h-8 rounded-lg text-[11px]">
                  Bulan Ini
                </Button>
              </div>
            </div>
          )}

          {/* Filter Spesifik Per Tab */}
          <div className="flex flex-wrap items-center gap-2">
            {activeTab === "invoices" && (
              <select
                value={invStatus}
                onChange={(e) => setInvStatus(e.target.value)}
                className="h-9 rounded-xl border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700"
              >
                <option value="">Semua Aktif (Non-Void)</option>
                <option value="paid">Lunas</option>
                <option value="partial">Cicilan</option>
                <option value="unpaid">Belum Bayar</option>
                <option value="overdue">Jatuh Tempo</option>
                <option value="void">Void</option>
              </select>
            )}

            {activeTab === "cashflow" && (
              <select
                value={bankFilter}
                onChange={(e) => setBankFilter(e.target.value)}
                className="h-9 rounded-xl border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700"
              >
                <option value="">Semua Rekening Bank &amp; Kas</option>
                <option value="0">Tunai / Kas Langsung</option>
                {(bankRes?.items ?? []).map((b) => (
                  <option key={b.id} value={String(b.id)}>
                    {b.bankName} — {b.accountNumber}
                  </option>
                ))}
              </select>
            )}

            {activeTab === "delivery-orders" && (
              <>
                <select
                  value={doPaymentType}
                  onChange={(e) => setDoPaymentType(e.target.value)}
                  className="h-9 rounded-xl border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700"
                >
                  <option value="">Semua Lembar (Putih &amp; Merah)</option>
                  <option value="TUNAI">Lembar Putih (Tunai)</option>
                  <option value="TEMPO">Lembar Merah (Tempo)</option>
                </select>
                <select
                  value={doStatus}
                  onChange={(e) => setDoStatus(e.target.value)}
                  className="h-9 rounded-xl border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700"
                >
                  <option value="">Semua Aktif (Non-Cancel)</option>
                  <option value="delivered">Diterima (Delivered)</option>
                  <option value="dispatched">Dalam Pengiriman</option>
                  <option value="cancelled">Dibatalkan</option>
                </select>
              </>
            )}
          </div>
        </div>
      </SectionCard>

      {/* ==================== TAB 1: INVOICE & PPN ==================== */}
      {activeTab === "invoices" && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard
              label="Total Omzet (Incl. PPN)"
              value={formatRupiah(invReport?.summary.totalAmount ?? 0)}
              tone="slate"
              icon={Receipt}
              hint={`${formatNumber(invReport?.summary.totalInvoices ?? 0)} faktur · ${formatLiter(invReport?.summary.totalLiters ?? 0)}`}
            />
            <StatCard
              label="Total DPP & PPN 11%"
              value={formatRupiah(invReport?.summary.totalPpn ?? 0)}
              tone="amber"
              icon={Building2}
              hint={`DPP: ${formatRupiah(invReport?.summary.totalDpp ?? 0)}`}
            />
            <StatCard
              label="Kas Masuk (Terbayar)"
              value={formatRupiah(invReport?.summary.totalPaid ?? 0)}
              tone="emerald"
              icon={Wallet}
              hint="Pembayaran terverifikasi pada periode ini"
            />
            <StatCard
              label="Sisa Piutang Periode"
              value={formatRupiah(invReport?.summary.totalOutstanding ?? 0)}
              tone="rose"
              icon={AlertTriangle}
              hint="Belum lunas pada rentang tanggal dipilih"
            />
          </div>

          <SectionCard noPadding>
            {invLoading ? (
              <div className="space-y-2.5 p-5">
                {[1, 2, 3, 4].map((i) => <Skeleton key={i} className="h-12 w-full rounded-xl" />)}
              </div>
            ) : (
              <div className="erp-scroll max-h-[540px] overflow-auto">
                <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
                  <thead className="sticky top-0 z-10 bg-slate-50 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                    <tr>
                      <th className="px-4 py-3">No. Invoice &amp; Tgl</th>
                      <th className="px-4 py-3">Customer</th>
                      <th className="px-4 py-3 text-right">Volume</th>
                      <th className="px-4 py-3 text-right">DPP</th>
                      <th className="px-4 py-3 text-right">PPN 11%</th>
                      <th className="px-4 py-3 text-right">Total Tagihan</th>
                      <th className="px-4 py-3 text-right">Sisa</th>
                      <th className="px-4 py-3">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 bg-white">
                    {(invReport?.rows ?? []).map((row) => (
                      <tr key={row.id} className="hover:bg-slate-50/80">
                        <td className="px-4 py-2.5 whitespace-nowrap">
                          <p className="erp-num font-bold text-slate-900">{row.invoiceNo}</p>
                          <p className="text-[10.5px] text-slate-500">{formatDateId(row.invoiceDate)}</p>
                        </td>
                        <td className="px-4 py-2.5">
                          <p className="font-semibold text-slate-800">{row.customerName}</p>
                          {row.poNo && <p className="erp-num text-[10.5px] text-slate-400">PO: {row.poNo}</p>}
                        </td>
                        <td className="erp-num px-4 py-2.5 text-right whitespace-nowrap">{formatLiter(row.totalLiters)}</td>
                        <td className="erp-num px-4 py-2.5 text-right whitespace-nowrap">{formatRupiah(row.dppAmount)}</td>
                        <td className="erp-num px-4 py-2.5 text-right whitespace-nowrap">{formatRupiah(row.ppnAmount)}</td>
                        <td className="erp-num px-4 py-2.5 text-right font-bold text-slate-900 whitespace-nowrap">{formatRupiah(row.totalAmount)}</td>
                        <td className={`erp-num px-4 py-2.5 text-right font-semibold whitespace-nowrap ${row.remainingAmount > 0 ? "text-rose-600" : "text-slate-400"}`}>
                          {formatRupiah(row.remainingAmount)}
                        </td>
                        <td className="px-4 py-2.5 whitespace-nowrap">
                          <span className={`rounded px-2 py-0.5 text-[10px] font-bold uppercase ${
                            row.paymentStatus === "paid"
                              ? "bg-emerald-50 text-emerald-700"
                              : row.isOverdue
                                ? "bg-rose-50 text-rose-700"
                                : "bg-amber-50 text-amber-700"
                          }`}>
                            {row.isOverdue ? `OVERDUE ${row.daysOverdue} HR` : row.paymentStatus}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </SectionCard>
        </div>
      )}

      {/* ==================== TAB 2: KAS & REKONSILIASI BANK ==================== */}
      {activeTab === "cashflow" && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard
              label="Total Kas Masuk"
              value={formatRupiah(cashReport?.summary.totalCashIn ?? 0)}
              tone="emerald"
              icon={Wallet}
              hint={`${formatNumber(cashReport?.summary.totalTransactions ?? 0)} transaksi transfer/kas`}
            />
            {(cashReport?.summary.byBank ?? []).slice(0, 3).map((b) => (
              <StatCard
                key={b.bankLabel}
                label={b.bankLabel}
                value={formatRupiah(b.totalAmount)}
                tone="slate"
                icon={Building2}
                hint={`${b.transactionCount} mutasi masuk`}
              />
            ))}
          </div>

          <SectionCard noPadding>
            {cashLoading ? (
              <div className="space-y-2.5 p-5">
                {[1, 2, 3, 4].map((i) => <Skeleton key={i} className="h-12 w-full rounded-xl" />)}
              </div>
            ) : (
              <div className="erp-scroll max-h-[540px] overflow-auto">
                <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
                  <thead className="sticky top-0 z-10 bg-slate-50 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                    <tr>
                      <th className="px-4 py-3">Tgl Bayar</th>
                      <th className="px-4 py-3">No. Invoice</th>
                      <th className="px-4 py-3">Customer</th>
                      <th className="px-4 py-3">Rekening Bank</th>
                      <th className="px-4 py-3">Referensi</th>
                      <th className="px-4 py-3 text-right">Nominal Masuk</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 bg-white">
                    {(cashReport?.rows ?? []).map((row) => (
                      <tr key={row.paymentId} className="hover:bg-slate-50/80">
                        <td className="erp-num px-4 py-2.5 whitespace-nowrap">{formatDateId(row.paymentDate)}</td>
                        <td className="erp-num px-4 py-2.5 font-bold text-slate-900 whitespace-nowrap">{row.invoiceNo}</td>
                        <td className="px-4 py-2.5 font-medium text-slate-800">{row.customerName}</td>
                        <td className="px-4 py-2.5 text-slate-600">{row.bankLabel}</td>
                        <td className="erp-num px-4 py-2.5 text-slate-500 whitespace-nowrap">{row.referenceNo ?? "-"}</td>
                        <td className="erp-num px-4 py-2.5 text-right font-bold text-emerald-700 whitespace-nowrap">
                          {formatRupiah(row.amount)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </SectionCard>
        </div>
      )}

      {/* ==================== TAB 3: UMUR PIUTANG (AR AGING) ==================== */}
      {activeTab === "ar-aging" && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard
              label="Belum Jatuh Tempo"
              value={formatRupiah(agingReport?.summary.currentAmount ?? 0)}
              tone="emerald"
              icon={Clock}
              hint="Masih dalam masa tempo normal"
            />
            <StatCard
              label="Lewat 1 – 30 Hari"
              value={formatRupiah(agingReport?.summary.bucket1To30 ?? 0)}
              tone="amber"
              icon={AlertTriangle}
              hint="Perlu follow-up penagihan finance"
            />
            <StatCard
              label="Lewat 31 – 60 Hari"
              value={formatRupiah(agingReport?.summary.bucket31To60 ?? 0)}
              tone="rose"
              icon={AlertTriangle}
              hint="Risiko menengah — evaluasi tempo"
            />
            <StatCard
              label="Lewat > 60 Hari (Kritis)"
              value={formatRupiah(agingReport?.summary.bucketOver60 ?? 0)}
              tone="rose"
              icon={AlertTriangle}
              hint={`Total piutang: ${formatRupiah(agingReport?.summary.totalOutstanding ?? 0)}`}
            />
          </div>

          <SectionCard noPadding>
            {agingLoading ? (
              <div className="space-y-2.5 p-5">
                {[1, 2, 3].map((i) => <Skeleton key={i} className="h-12 w-full rounded-xl" />)}
              </div>
            ) : (
              <div className="erp-scroll max-h-[540px] overflow-auto">
                <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
                  <thead className="sticky top-0 z-10 bg-slate-50 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                    <tr>
                      <th className="px-4 py-3">No. Invoice</th>
                      <th className="px-4 py-3">Customer</th>
                      <th className="px-4 py-3">Jatuh Tempo</th>
                      <th className="px-4 py-3 text-right">Total Tagihan</th>
                      <th className="px-4 py-3 text-right">Terbayar</th>
                      <th className="px-4 py-3 text-right">Sisa Piutang</th>
                      <th className="px-4 py-3">Kategori Umur</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 bg-white">
                    {(agingReport?.rows ?? []).map((row) => (
                      <tr key={row.invoiceId} className="hover:bg-slate-50/80">
                        <td className="erp-num px-4 py-2.5 font-bold text-slate-900 whitespace-nowrap">{row.invoiceNo}</td>
                        <td className="px-4 py-2.5 font-semibold text-slate-800">{row.customerName}</td>
                        <td className="erp-num px-4 py-2.5 text-slate-600 whitespace-nowrap">{formatDateId(row.dueDate)}</td>
                        <td className="erp-num px-4 py-2.5 text-right whitespace-nowrap">{formatRupiah(row.totalAmount)}</td>
                        <td className="erp-num px-4 py-2.5 text-right text-emerald-700 whitespace-nowrap">{formatRupiah(row.paidAmount)}</td>
                        <td className="erp-num px-4 py-2.5 text-right font-extrabold text-rose-700 whitespace-nowrap">{formatRupiah(row.remainingAmount)}</td>
                        <td className="px-4 py-2.5 whitespace-nowrap">
                          <span className={`erp-num rounded px-2 py-0.5 text-[10px] font-bold ${
                            row.agingBucket === "CURRENT"
                              ? "bg-emerald-50 text-emerald-700"
                              : row.agingBucket === "1-30"
                                ? "bg-amber-50 text-amber-800"
                                : "bg-rose-100 text-rose-800"
                          }`}>
                            {row.agingBucket === "CURRENT"
                              ? "BELUM JATUH TEMPO"
                              : `LEWAT ${row.daysOverdue} HR (${row.agingBucket})`}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </SectionCard>
        </div>
      )}

      {/* ==================== TAB 4: OPERASIONAL DO & ARMADA ==================== */}
      {activeTab === "delivery-orders" && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard
              label="Total Volume Terkirim"
              value={formatLiter(doReport?.summary.totalLiters ?? 0)}
              tone="slate"
              icon={Truck}
              hint={`${formatNumber(doReport?.summary.totalDos ?? 0)} surat jalan aktif`}
            />
            <StatCard
              label="Lembar Putih (Tunai)"
              value={formatLiter(doReport?.summary.tunaiLiters ?? 0)}
              tone="emerald"
              icon={Truck}
              hint={`${doReport?.summary.tunaiCount ?? 0} DO COD/Tunai`}
            />
            <StatCard
              label="Lembar Merah (Tempo)"
              value={formatLiter(doReport?.summary.tempoLiters ?? 0)}
              tone="amber"
              icon={Truck}
              hint={`${doReport?.summary.tempoCount ?? 0} DO Kredit/Tempo`}
            />
            <StatCard
              label="DO Delivered Belum Ditagih"
              value={formatNumber(doReport?.summary.unbilledDeliveredCount ?? 0)}
              unit="DO"
              tone="rose"
              icon={AlertTriangle}
              hint="Siap ditarik ke modul Invoice"
            />
          </div>

          <SectionCard noPadding>
            {doLoading ? (
              <div className="space-y-2.5 p-5">
                {[1, 2, 3, 4].map((i) => <Skeleton key={i} className="h-12 w-full rounded-xl" />)}
              </div>
            ) : (
              <div className="erp-scroll max-h-[540px] overflow-auto">
                <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
                  <thead className="sticky top-0 z-10 bg-slate-50 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                    <tr>
                      <th className="px-4 py-3">No. DO &amp; Tgl Kirim</th>
                      <th className="px-4 py-3">Customer &amp; BBM</th>
                      <th className="px-4 py-3">Armada &amp; Supir</th>
                      <th className="px-4 py-3 text-right">Volume</th>
                      <th className="px-4 py-3">Lembar</th>
                      <th className="px-4 py-3">Status &amp; Penagihan</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 bg-white">
                    {(doReport?.rows ?? []).map((row) => (
                      <tr key={row.id} className="hover:bg-slate-50/80">
                        <td className="px-4 py-2.5 whitespace-nowrap">
                          <p className="erp-num font-bold text-slate-900">{row.doNo}</p>
                          <p className="text-[10.5px] text-slate-500">{formatDateId(row.sentDate)}</p>
                        </td>
                        <td className="px-4 py-2.5">
                          <p className="font-semibold text-slate-800">{row.customerName}</p>
                          <p className="text-[10.5px] text-slate-500">{row.fuelType}</p>
                        </td>
                        <td className="px-4 py-2.5 whitespace-nowrap">
                          <p className="erp-num font-semibold text-slate-900">{row.plateNumber}</p>
                          <p className="text-[10.5px] text-slate-500">{row.driverName}</p>
                        </td>
                        <td className="erp-num px-4 py-2.5 text-right font-bold text-slate-900 whitespace-nowrap">
                          {formatLiter(row.qtyLiter)}
                        </td>
                        <td className="px-4 py-2.5 whitespace-nowrap">
                          <span className={`rounded px-2 py-0.5 text-[10px] font-bold ${
                            row.paymentType === "TEMPO"
                              ? "bg-rose-50 text-rose-700"
                              : "bg-slate-100 text-slate-700"
                          }`}>
                            {row.paymentType === "TEMPO" ? "MERAH (TEMPO)" : "PUTIH (TUNAI)"}
                          </span>
                        </td>
                        <td className="px-4 py-2.5 whitespace-nowrap">
                          <span className="mr-1.5 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold uppercase text-slate-700">
                            {row.status}
                          </span>
                          <span className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
                            row.isBilled
                              ? "bg-emerald-50 text-emerald-700"
                              : "bg-amber-50 text-amber-800"
                          }`}>
                            {row.isBilled ? "TERTAGIH" : "BELUM DITAGIH"}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </SectionCard>
        </div>
      )}
    </div>
  );
}

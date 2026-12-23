"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  CheckCircle2,
  Clock,
  Download,
  RefreshCw,
  Truck,
  Wallet,
} from "lucide-react";
import { apiFetch } from "@/lib/api";
import {
  formatLiter,
  formatMonthLong,
  formatNumber,
  formatRupiah,
  getCompanyInitials,
} from "@/lib/format";
import type { DashboardResponse } from "@/types/api";
import { PageHeader, SectionCard } from "@/components/layout/PagePrimitives";
import { StatCard } from "@/components/dashboard/StatCard";
import {
  FuelPriceAreaChart,
  RevenueVolumeChart,
} from "@/components/dashboard/DashboardCharts";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";

function getCurrentMonthKey(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
}

function DashboardSkeleton() {
  return (
    <div className="space-y-5 3xl:space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <Skeleton className="h-10 w-64 rounded-xl" />
        <Skeleton className="h-9 w-72 rounded-xl" />
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4 3xl:gap-6">
        {[1, 2, 3, 4].map((i) => (
          <Skeleton key={i} className="h-[144px] rounded-2xl" />
        ))}
      </div>
      <Skeleton className="h-[120px] rounded-2xl" />
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 3xl:gap-6">
        <Skeleton className="h-[360px] rounded-2xl lg:col-span-8" />
        <Skeleton className="h-[360px] rounded-2xl lg:col-span-4" />
      </div>
    </div>
  );
}

export default function DashboardPage() {
  const [month, setMonth] = useState<string>(getCurrentMonthKey);
  const [range, setRange] = useState<6 | 12>(6);

  const { data, isLoading, isFetching, refetch } = useQuery({
    queryKey: ["dashboard", month, range],
    queryFn: () =>
      apiFetch<DashboardResponse>(
        `/reporting/dashboard?month=${encodeURIComponent(month)}&range=${range}`
      ),
  });

  if (isLoading || !data) {
    return <DashboardSkeleton />;
  }

  const { kpi, pipeline, insights, topCustomers, masterCounts } = data;
  const maxCustomerLiter = Math.max(1, ...topCustomers.map((c) => c.totalLiter));

  const pipelineSteps = [
    {
      num: "01",
      title: "Penawaran Harga",
      count: pipeline.quotationsTotal,
      meta: `${pipeline.quotationsPending} menunggu respon`,
      dot: "bg-amber-500",
    },
    {
      num: "02",
      title: "Delivery Order",
      count: pipeline.doTotal,
      meta: `${pipeline.doInTransit} dalam pengiriman`,
      dot: "bg-sky-500",
    },
    {
      num: "03",
      title: "Invoice Tagihan",
      count: pipeline.invoicesTotal,
      meta: `${pipeline.invoicesUnpaid} belum lunas`,
      dot: "bg-blue-600",
    },
    {
      num: "04",
      title: "Faktur Lunas",
      count: pipeline.invoicesPaid,
      meta: "Selesai & terverifikasi",
      dot: "bg-emerald-500",
    },
  ];

  return (
    <div className="space-y-5 3xl:space-y-6">
      {/* Zona 1: Header & Kontrol Periode */}
      <PageHeader
        title="Executive Dashboard"
        subtitle={
          <>
            Ringkasan distribusi BBM, penagihan PPN {data.company.defaultPpnRate}%, dan
            kesehatan kas periode{" "}
            <span className="font-semibold text-slate-700">
              {formatMonthLong(data.selectedMonth)}
            </span>
          </>
        }
        actions={
          <>
            <input
              type="month"
              value={month}
              onChange={(e) => setMonth(e.target.value)}
              aria-label="Pilih Bulan Laporan"
              className="h-9 rounded-xl border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 shadow-2xs focus:border-slate-400 focus:outline-none 3xl:h-10 3xl:text-sm"
            />

            <div className="inline-flex h-9 items-center rounded-xl border border-slate-200 bg-white p-0.5 shadow-2xs 3xl:h-10">
              {([6, 12] as const).map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => setRange(r)}
                  className={`rounded-lg px-3 py-1 text-xs font-semibold transition 3xl:text-sm ${
                    range === r
                      ? "bg-slate-900 text-white"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  {r}B
                </button>
              ))}
            </div>

            <Button
              variant="outline"
              size="sm"
              onClick={() => refetch()}
              disabled={isFetching}
              className="h-9 gap-1.5 rounded-xl border-slate-200 bg-white text-xs text-slate-700 3xl:h-10 3xl:text-sm"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${isFetching ? "animate-spin" : ""}`} />
              <span className="hidden sm:inline">Segarkan</span>
            </Button>

            <Tooltip>
              <TooltipTrigger
                type="button"
                aria-disabled="true"
                className="inline-flex h-9 cursor-not-allowed items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-medium text-slate-400 3xl:h-10 3xl:text-sm"
              >
                <Download className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Export Excel</span>
              </TooltipTrigger>
              <TooltipContent>
                Export Excel 4-Sheet (ClosedXML) akan aktif di Fase 5
              </TooltipContent>
            </Tooltip>
          </>
        }
      />

      {/* Zona 2: 4 KPI Cards Simetris (1 kol mobile -> 2x2 tablet -> 4x1 desktop/TV) */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4 3xl:gap-6">
        <StatCard
          label="Volume Terkirim"
          value={formatNumber(kpi.monthlyLiters)}
          unit="L"
          tone="sky"
          icon={Truck}
          hint={`${kpi.monthlyDoCount} Delivery Order aktif`}
          delta={kpi.litersDelta}
        />
        <StatCard
          label="Omzet Tagihan"
          value={formatRupiah(kpi.monthlyRevenue)}
          tone="emerald"
          icon={Wallet}
          hint={`${kpi.monthlyInvoiceCount} Inv · PPN ${formatRupiah(kpi.monthlyPpn)}`}
          delta={kpi.revenueDelta}
        />
        <StatCard
          label="Piutang Berjalan"
          value={formatRupiah(kpi.unpaidReceivables)}
          tone="rose"
          icon={Clock}
          hint={
            kpi.overdueInvoiceCount > 0
              ? `${kpi.unpaidInvoiceCount} belum lunas · ${kpi.overdueInvoiceCount} jatuh tempo`
              : `${kpi.unpaidInvoiceCount} invoice belum lunas`
          }
        />
        <StatCard
          label="Rasio Tertagih"
          value={formatNumber(kpi.collectionRate)}
          unit="%"
          tone="amber"
          icon={CheckCircle2}
          progress={kpi.collectionRate}
          hint={`Terkumpul ${formatRupiah(kpi.totalCollected)}`}
        />
      </div>

      {/* Zona 3: Pipeline Siklus Transaksi + Master Snapshot */}
      <SectionCard
        title="Alur Siklus Transaksi ERP"
        actions={
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-500 3xl:text-xs">
            <span>
              <strong className="erp-num text-slate-800">{masterCounts.customers}</strong>{" "}
              Customer
            </span>
            <span className="text-slate-300">&bull;</span>
            <span>
              <strong className="erp-num text-slate-800">{masterCounts.vehicles}</strong>{" "}
              Armada
            </span>
            <span className="text-slate-300">&bull;</span>
            <span>
              <strong className="erp-num text-slate-800">{masterCounts.drivers}</strong>{" "}
              Supir
            </span>
            <span className="text-slate-300">&bull;</span>
            <span>
              <strong className="erp-num text-slate-800">{masterCounts.bankAccounts}</strong>{" "}
              Rekening
            </span>
          </div>
        }
      >
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4 3xl:gap-4">
          {pipelineSteps.map((step) => (
            <div
              key={step.num}
              className="flex items-center justify-between rounded-xl border border-slate-200/80 bg-slate-50/70 px-4 py-3.5 transition hover:border-slate-300 hover:bg-white"
            >
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="erp-num text-[10px] font-bold text-slate-400">
                    {step.num}
                  </span>
                  <span className={`h-2 w-2 rounded-full ${step.dot}`} />
                  <span className="truncate text-xs font-semibold text-slate-800 3xl:text-sm">
                    {step.title}
                  </span>
                </div>
                <p className="mt-1 text-[11px] text-slate-500 3xl:text-xs">{step.meta}</p>
              </div>
              <span className="erp-num ml-3 text-xl font-bold text-slate-900 3xl:text-2xl">
                {step.count}
              </span>
            </div>
          ))}
        </div>
      </SectionCard>

      {/* Zona 4A: Grafik Utama (8 Kolom) + Insight Bars (4 Kolom) */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 3xl:gap-6">
        <SectionCard
          className="lg:col-span-8"
          title="Tren Volume BBM & Omzet Invoice"
          subtitle="Perbandingan liter terkirim (batang) dan nilai tagihan dalam juta Rupiah (garis)"
          actions={
            <div className="flex items-center gap-4 text-[11px] font-medium text-slate-600 3xl:text-xs">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-xs bg-blue-600" />
                Volume (Liter)
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-amber-500" />
                Omzet (Juta Rp)
              </span>
            </div>
          }
        >
          <RevenueVolumeChart data={data.trendSeries} />
        </SectionCard>

        <SectionCard
          className="lg:col-span-4"
          title="Insight Proporsi Keuangan"
          subtitle="Komposisi lembar DO, pelunasan faktur, dan konversi SPH"
        >
          <div className="flex h-full flex-col justify-between gap-5">
            <div className="space-y-5">
              {/* Bar 1: DO Tunai vs Tempo */}
              <div>
                <div className="mb-1.5 flex items-center justify-between text-xs 3xl:text-sm">
                  <span className="font-medium text-slate-700">
                    Metode DO (Putih vs Merah)
                  </span>
                  <span className="erp-num text-[11px] text-slate-500">
                    {formatLiter(insights.doTunaiLiters + insights.doTempoLiters)}
                  </span>
                </div>
                <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                  <div
                    className="h-full bg-sky-500 transition-all"
                    style={{ width: `${insights.doTunaiPct}%` }}
                  />
                  <div
                    className="h-full bg-rose-500 transition-all"
                    style={{ width: `${insights.doTempoPct}%` }}
                  />
                </div>
                <div className="mt-1.5 flex items-center justify-between text-[11px] text-slate-500">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2 w-2 rounded-full bg-sky-500" />
                    Tunai ({insights.doTunaiPct}%)
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2 w-2 rounded-full bg-rose-500" />
                    Tempo ({insights.doTempoPct}%)
                  </span>
                </div>
              </div>

              {/* Bar 2: Pelunasan Invoice */}
              <div>
                <div className="mb-1.5 flex items-center justify-between text-xs 3xl:text-sm">
                  <span className="font-medium text-slate-700">
                    Kesehatan Pelunasan Invoice
                  </span>
                  <span className="erp-num text-[11px] text-slate-500">
                    {insights.invAllCount} faktur
                  </span>
                </div>
                <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                  <div
                    className="h-full bg-emerald-500 transition-all"
                    style={{ width: `${insights.invPaidPct}%` }}
                  />
                  <div
                    className="h-full bg-amber-400 transition-all"
                    style={{ width: `${insights.invPartialPct}%` }}
                  />
                  <div
                    className="h-full bg-rose-400 transition-all"
                    style={{ width: `${insights.invUnpaidPct}%` }}
                  />
                </div>
                <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
                  <span>
                    Lunas{" "}
                    <strong className="erp-num text-slate-800">
                      {insights.invPaidCount}
                    </strong>
                  </span>
                  <span>
                    Cicilan{" "}
                    <strong className="erp-num text-slate-800">
                      {insights.invPartialCount}
                    </strong>
                  </span>
                  <span>
                    Belum{" "}
                    <strong className="erp-num text-slate-800">
                      {insights.invUnpaidCount}
                    </strong>
                  </span>
                </div>
              </div>

              {/* Bar 3: Konversi Penawaran */}
              <div>
                <div className="mb-1.5 flex items-center justify-between text-xs 3xl:text-sm">
                  <span className="font-medium text-slate-700">
                    Konversi Penawaran (SPH)
                  </span>
                  <span className="erp-num text-[11px] text-slate-500">
                    {insights.quotAllCount} surat
                  </span>
                </div>
                <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                  <div
                    className="h-full bg-blue-600 transition-all"
                    style={{ width: `${insights.quotApprovedPct}%` }}
                  />
                  <div
                    className="h-full bg-amber-400 transition-all"
                    style={{ width: `${insights.quotPendingPct}%` }}
                  />
                </div>
                <div className="mt-1.5 flex items-center justify-between text-[11px] text-slate-500">
                  <span>
                    Disetujui{" "}
                    <strong className="erp-num text-slate-800">
                      {insights.quotApprovedCount}
                    </strong>
                  </span>
                  <span>
                    Berjalan{" "}
                    <strong className="erp-num text-slate-800">
                      {insights.quotPendingCount}
                    </strong>
                  </span>
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between rounded-xl border border-slate-200/80 bg-slate-50/80 px-3.5 py-2.5">
              <div>
                <p className="text-xs font-semibold text-slate-700">
                  Faktur Lewat Jatuh Tempo
                </p>
                <p className="text-[11px] text-slate-500">
                  Perlu tindak lanjut tim finance
                </p>
              </div>
              <span
                className={`erp-num rounded-lg px-2.5 py-1 text-xs font-bold ${
                  kpi.overdueInvoiceCount > 0
                    ? "bg-rose-100 text-rose-700"
                    : "bg-emerald-100 text-emerald-700"
                }`}
              >
                {kpi.overdueInvoiceCount}
              </span>
            </div>
          </div>
        </SectionCard>
      </div>

      {/* Zona 4B: Top Customer (6 Kolom) + Harga Acuan BBM (6 Kolom) */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 3xl:gap-6">
        <SectionCard
          className="lg:col-span-6"
          title="Top Customer (Volume Pengiriman)"
          subtitle="Peringkat 5 pelanggan terbesar berdasarkan akumulasi liter DO"
          actions={
            <span className="erp-num rounded-lg bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-slate-600">
              {topCustomers.length} Mitra
            </span>
          }
        >
          <div className="space-y-4">
            {topCustomers.length === 0 ? (
              <p className="py-8 text-center text-xs text-slate-400">
                Belum ada data customer terdaftar.
              </p>
            ) : (
              topCustomers.map((cust) => {
                const pct =
                  cust.totalLiter > 0
                    ? Math.round((cust.totalLiter / maxCustomerLiter) * 100)
                    : 0;
                return (
                  <div key={cust.id} className="flex items-center gap-3">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-xs font-bold text-slate-700 ring-1 ring-slate-200/80">
                      {getCompanyInitials(cust.name)}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex min-w-0 items-center gap-2">
                          <p className="truncate text-xs font-semibold text-slate-800 3xl:text-sm">
                            {cust.name}
                          </p>
                          <span className="erp-num hidden shrink-0 rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] text-slate-500 sm:inline-block">
                            {cust.code}
                          </span>
                        </div>
                        <span className="erp-num shrink-0 text-xs font-bold text-slate-900 3xl:text-sm">
                          {formatLiter(cust.totalLiter)}
                        </span>
                      </div>
                      <div className="mt-1.5 flex items-center gap-2">
                        <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-100">
                          <div
                            className="h-full rounded-full bg-blue-600"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                        <span className="erp-num shrink-0 text-[10px] font-medium text-slate-400">
                          {cust.doCount} DO
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </SectionCard>

        <SectionCard
          className="lg:col-span-6"
          title="Harga Acuan Solar Industri"
          subtitle="Pembaruan berkala setiap tanggal 1 dan 15"
          actions={
            <div className="rounded-xl border border-amber-200/90 bg-amber-50/90 px-3 py-1.5 text-right">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-amber-700">
                Aktif (Incl. PPN {data.latestFuelPrice.ppnRate}%)
              </p>
              <p className="erp-num text-sm font-bold text-slate-900 3xl:text-base">
                {formatRupiah(data.latestFuelPrice.priceInclTax)}
                <span className="text-[11px] font-medium text-slate-500">/L</span>
              </p>
            </div>
          }
        >
          <FuelPriceAreaChart data={data.fuelPriceSeries} />
        </SectionCard>
      </div>

      {/* Zona 4C: Aktivitas Terbaru (Card di Ponsel, Tabel Penuh di Tablet/Desktop/TV) */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 3xl:gap-6">
        {/* DO Terbaru */}
        <SectionCard
          className="lg:col-span-6"
          title="Delivery Order Terbaru"
          actions={<span className="text-xs text-slate-400">5 terakhir</span>}
          noPadding
        >
          {data.recentDos.length === 0 ? (
            <div className="px-5 py-12 text-center text-xs text-slate-400">
              Belum ada surat jalan (Delivery Order) yang diterbitkan.
            </div>
          ) : (
            <>
              {/* Tampilan Card Khusus Ponsel */}
              <div className="divide-y divide-slate-100 md:hidden">
                {data.recentDos.map((item) => (
                  <div key={item.id} className="space-y-2 p-4">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="erp-num text-xs font-semibold text-slate-900">
                          {item.doNo}
                        </p>
                        <p className="truncate text-xs text-slate-500">
                          {item.customerName}
                        </p>
                      </div>
                      <span
                        className={`shrink-0 rounded-md px-2 py-0.5 text-[10px] font-semibold ${
                          item.paymentType === "TEMPO"
                            ? "bg-rose-50 text-rose-700"
                            : "bg-sky-50 text-sky-700"
                        }`}
                      >
                        {item.paymentType}
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-xs text-slate-500">
                      <span>
                        {item.plateNumber} &middot; {item.driverName}
                      </span>
                      <span className="erp-num font-bold text-slate-900">
                        {formatLiter(item.qtyLiter)}
                      </span>
                    </div>
                  </div>
                ))}
              </div>

              {/* Tampilan Tabel untuk Tablet, Desktop & TV */}
              <div className="erp-scroll hidden overflow-x-auto md:block">
                <table className="min-w-full divide-y divide-slate-100 text-left text-xs 3xl:text-sm">
                  <thead className="bg-slate-50/90 text-[10px] font-semibold uppercase tracking-wider text-slate-500 3xl:text-xs">
                    <tr>
                      <th className="px-5 py-3">No. DO &amp; Customer</th>
                      <th className="px-3 py-3">Armada</th>
                      <th className="px-3 py-3 text-right">Qty</th>
                      <th className="px-5 py-3 text-right">Lembar</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {data.recentDos.map((item) => (
                      <tr key={item.id} className="transition hover:bg-slate-50/70">
                        <td className="px-5 py-3.5">
                          <p className="erp-num font-semibold text-slate-900">
                            {item.doNo}
                          </p>
                          <p className="max-w-[200px] truncate text-[11px] text-slate-500">
                            {item.customerName}
                          </p>
                        </td>
                        <td className="px-3 py-3.5 text-slate-600">
                          <p className="erp-num font-medium">{item.plateNumber}</p>
                          <p className="text-[11px] text-slate-400">{item.driverName}</p>
                        </td>
                        <td className="erp-num px-3 py-3.5 text-right font-semibold text-slate-800">
                          {formatLiter(item.qtyLiter)}
                        </td>
                        <td className="px-5 py-3.5 text-right">
                          <span
                            className={`inline-flex rounded-md px-2 py-0.5 text-[10px] font-semibold ${
                              item.paymentType === "TEMPO"
                                ? "bg-rose-50 text-rose-700"
                                : "bg-sky-50 text-sky-700"
                            }`}
                          >
                            {item.paymentType}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </SectionCard>

        {/* Monitoring Invoice Terbaru */}
        <SectionCard
          className="lg:col-span-6"
          title="Monitoring Invoice Terbaru"
          actions={<span className="text-xs text-slate-400">5 terakhir</span>}
          noPadding
        >
          {data.recentInvoices.length === 0 ? (
            <div className="px-5 py-12 text-center text-xs text-slate-400">
              Belum ada faktur tagihan (Invoice) yang diterbitkan.
            </div>
          ) : (
            <>
              {/* Tampilan Card Khusus Ponsel */}
              <div className="divide-y divide-slate-100 md:hidden">
                {data.recentInvoices.map((inv) => {
                  const badge =
                    inv.paymentStatus === "paid"
                      ? { label: "LUNAS", cls: "bg-emerald-50 text-emerald-700" }
                      : inv.paymentStatus === "partial"
                        ? { label: "CICILAN", cls: "bg-amber-50 text-amber-700" }
                        : { label: "BELUM LUNAS", cls: "bg-rose-50 text-rose-700" };

                  return (
                    <div key={inv.id} className="space-y-2 p-4">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="erp-num text-xs font-semibold text-slate-900">
                            {inv.invoiceNo}
                          </p>
                          <p className="truncate text-xs text-slate-500">
                            {inv.customerName}
                          </p>
                        </div>
                        <span
                          className={`shrink-0 rounded-md px-2 py-0.5 text-[10px] font-semibold ${badge.cls}`}
                        >
                          {badge.label}
                        </span>
                      </div>
                      <div className="flex items-center justify-between text-xs text-slate-500">
                        <span>Jatuh tempo: {inv.dueDate}</span>
                        <span className="erp-num font-bold text-slate-900">
                          {formatRupiah(inv.totalAmount)}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Tampilan Tabel untuk Tablet, Desktop & TV */}
              <div className="erp-scroll hidden overflow-x-auto md:block">
                <table className="min-w-full divide-y divide-slate-100 text-left text-xs 3xl:text-sm">
                  <thead className="bg-slate-50/90 text-[10px] font-semibold uppercase tracking-wider text-slate-500 3xl:text-xs">
                    <tr>
                      <th className="px-5 py-3">No. Invoice &amp; Customer</th>
                      <th className="px-3 py-3 text-right">Total</th>
                      <th className="px-5 py-3 text-right">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {data.recentInvoices.map((inv) => {
                      const badge =
                        inv.paymentStatus === "paid"
                          ? { label: "LUNAS", cls: "bg-emerald-50 text-emerald-700" }
                          : inv.paymentStatus === "partial"
                            ? { label: "CICILAN", cls: "bg-amber-50 text-amber-700" }
                            : { label: "BELUM LUNAS", cls: "bg-rose-50 text-rose-700" };

                      return (
                        <tr key={inv.id} className="transition hover:bg-slate-50/70">
                          <td className="px-5 py-3.5">
                            <p className="erp-num font-semibold text-slate-900">
                              {inv.invoiceNo}
                            </p>
                            <p className="max-w-[220px] truncate text-[11px] text-slate-500">
                              {inv.customerName}
                            </p>
                          </td>
                          <td className="erp-num px-3 py-3.5 text-right font-semibold text-slate-800">
                            {formatRupiah(inv.totalAmount)}
                          </td>
                          <td className="px-5 py-3.5 text-right">
                            <span
                              className={`inline-flex rounded-md px-2 py-0.5 text-[10px] font-semibold ${badge.cls}`}
                            >
                              {badge.label}
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </SectionCard>
      </div>
    </div>
  );
}

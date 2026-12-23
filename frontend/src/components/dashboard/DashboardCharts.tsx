"use client";

import {
  Area,
  AreaChart,
  Bar,
  CartesianGrid,
  ComposedChart,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { formatLiter, formatRupiah } from "@/lib/format";
import type { FuelPricePoint, MonthlyTrendPoint } from "@/types/api";

interface TrendTooltipProps {
  active?: boolean;
  label?: string;
  payload?: Array<{ payload?: MonthlyTrendPoint }>;
}

function CleanTrendTooltip({ active, payload, label }: TrendTooltipProps) {
  const row = payload?.[0]?.payload;
  if (!active || !row) return null;

  return (
    <div className="rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs shadow-lg">
      <p className="mb-1.5 font-semibold text-slate-900">{label}</p>
      <div className="space-y-1">
        <div className="flex items-center justify-between gap-5">
          <span className="inline-flex items-center gap-1.5 text-slate-500">
            <span className="h-2 w-2 rounded-xs bg-blue-600" />
            Volume DO
          </span>
          <span className="erp-num font-semibold text-slate-900">
            {formatLiter(row.liters)}
          </span>
        </div>
        <div className="flex items-center justify-between gap-5">
          <span className="inline-flex items-center gap-1.5 text-slate-500">
            <span className="h-2 w-2 rounded-full bg-amber-500" />
            Omzet Invoice
          </span>
          <span className="erp-num font-semibold text-amber-700">
            {formatRupiah(row.revenueExact)}
          </span>
        </div>
      </div>
    </div>
  );
}

interface PriceTooltipProps {
  active?: boolean;
  label?: string;
  payload?: Array<{ payload?: FuelPricePoint }>;
}

function CleanPriceTooltip({ active, payload, label }: PriceTooltipProps) {
  const row = payload?.[0]?.payload;
  if (!active || !row) return null;

  return (
    <div className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs shadow-lg">
      <p className="text-[11px] font-medium text-slate-500">Efektif {label}</p>
      <p className="erp-num mt-0.5 text-sm font-bold text-slate-900">
        {formatRupiah(row.priceInclTax)} / L
      </p>
      <p className="text-[10px] text-slate-400">Termasuk PPN {row.ppnRate}%</p>
    </div>
  );
}

export function RevenueVolumeChart({ data }: { data: MonthlyTrendPoint[] }) {
  const hasData = data.some((d) => d.liters > 0 || d.revenueExact > 0);

  return (
    <div className="relative h-[230px] w-full sm:h-[265px] xl:h-[290px] 3xl:h-[350px]">
      <ResponsiveContainer width="100%" height="100%">
        <ComposedChart data={data} margin={{ top: 10, right: 6, left: -8, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#F1F5F9" />
          <XAxis
            dataKey="label"
            axisLine={{ stroke: "#E2E8F0" }}
            tickLine={false}
            tick={{ fill: "#64748B", fontSize: 11 }}
          />
          <YAxis
            yAxisId="liter"
            axisLine={false}
            tickLine={false}
            tick={{ fill: "#64748B", fontSize: 11 }}
            width={48}
          />
          <YAxis
            yAxisId="rev"
            orientation="right"
            axisLine={false}
            tickLine={false}
            tick={{ fill: "#B45309", fontSize: 11 }}
            tickFormatter={(v: number) => `${v} Jt`}
            width={48}
          />
          <Tooltip content={<CleanTrendTooltip />} />
          <Bar
            yAxisId="liter"
            dataKey="liters"
            fill="#2563EB"
            radius={[6, 6, 0, 0]}
            maxBarSize={36}
          />
          <Line
            yAxisId="rev"
            type="monotone"
            dataKey="revenueJuta"
            stroke="#F59E0B"
            strokeWidth={2.5}
            dot={{ r: 3.5, fill: "#FFFFFF", stroke: "#F59E0B", strokeWidth: 2 }}
            activeDot={{ r: 5 }}
          />
        </ComposedChart>
      </ResponsiveContainer>

      {!hasData && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center p-4">
          <div className="rounded-xl border border-slate-200/90 bg-white/95 px-4 py-3 text-center shadow-xs backdrop-blur-xs">
            <p className="text-xs font-semibold text-slate-700">
              Belum ada transaksi pada rentang ini
            </p>
            <p className="mt-0.5 text-[11px] text-slate-500">
              Grafik terisi otomatis begitu DO dan Invoice tercatat.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}

export function FuelPriceAreaChart({ data }: { data: FuelPricePoint[] }) {
  const safeData =
    data.length > 0
      ? data
      : [{ effectiveDate: "", label: "Belum ada data", priceInclTax: 0, ppnRate: 11 }];

  return (
    <div className="h-[190px] w-full sm:h-[210px] 3xl:h-[260px]">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={safeData} margin={{ top: 10, right: 8, left: -4, bottom: 0 }}>
          <defs>
            <linearGradient id="cleanFuelGradient" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#F59E0B" stopOpacity={0.2} />
              <stop offset="95%" stopColor="#F59E0B" stopOpacity={0.01} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#F1F5F9" />
          <XAxis
            dataKey="label"
            axisLine={{ stroke: "#E2E8F0" }}
            tickLine={false}
            tick={{ fill: "#64748B", fontSize: 11 }}
          />
          <YAxis
            axisLine={false}
            tickLine={false}
            tick={{ fill: "#64748B", fontSize: 11 }}
            tickFormatter={(v: number) => `${(v / 1000).toFixed(0)}k`}
            width={44}
            domain={["dataMin - 1000", "dataMax + 1000"]}
          />
          <Tooltip content={<CleanPriceTooltip />} />
          <Area
            type="monotone"
            dataKey="priceInclTax"
            stroke="#D97706"
            strokeWidth={2.5}
            fill="url(#cleanFuelGradient)"
            dot={{ r: 4, fill: "#FFFFFF", stroke: "#D97706", strokeWidth: 2 }}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

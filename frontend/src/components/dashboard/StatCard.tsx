import type { LucideIcon } from "lucide-react";
import { ArrowDownRight, ArrowUpRight } from "lucide-react";
import type { DeltaMetric } from "@/types/api";

type Tone = "slate" | "emerald" | "amber" | "rose" | "sky";

const TONE_MAP: Record<Tone, { bg: string; icon: string; bar: string }> = {
  slate: { bg: "bg-slate-100", icon: "text-slate-700", bar: "bg-slate-800" },
  emerald: { bg: "bg-emerald-50", icon: "text-emerald-600", bar: "bg-emerald-500" },
  amber: { bg: "bg-amber-50", icon: "text-amber-600", bar: "bg-amber-500" },
  rose: { bg: "bg-rose-50", icon: "text-rose-600", bar: "bg-rose-500" },
  sky: { bg: "bg-sky-50", icon: "text-sky-600", bar: "bg-sky-600" },
};

export function StatCard({
  label,
  value,
  unit,
  hint,
  tone = "slate",
  icon: Icon,
  delta,
  progress,
}: {
  label: string;
  value: string;
  unit?: string;
  hint: string;
  tone?: Tone;
  icon: LucideIcon;
  delta?: DeltaMetric;
  progress?: number;
}) {
  const style = TONE_MAP[tone];

  const deltaStyle =
    delta?.direction === "up"
      ? "bg-emerald-50 text-emerald-700"
      : delta?.direction === "down"
        ? "bg-rose-50 text-rose-700"
        : "bg-slate-100 text-slate-600";

  return (
    <div className="flex h-full flex-col justify-between rounded-2xl border border-slate-200/90 bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.04)] transition duration-150 hover:border-slate-300 sm:p-5 3xl:p-6">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate text-[11px] font-semibold uppercase tracking-wider text-slate-500 3xl:text-xs">
            {label}
          </p>
          <div className="mt-2.5 flex items-baseline gap-1.5">
            <span
              title={value}
              className="erp-num truncate text-xl font-bold text-slate-900 sm:text-2xl 3xl:text-3xl"
            >
              {value}
            </span>
            {unit && (
              <span className="text-xs font-medium text-slate-400 3xl:text-sm">
                {unit}
              </span>
            )}
          </div>
        </div>
        <div
          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl 3xl:h-12 3xl:w-12 ${style.bg} ${style.icon}`}
        >
          <Icon className="h-5 w-5 3xl:h-6 3xl:w-6" />
        </div>
      </div>

      <div className="mt-4">
        {typeof progress === "number" && (
          <div className="mb-3 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
            <div
              className={`h-full rounded-full transition-all duration-500 ${style.bar}`}
              style={{ width: `${Math.max(0, Math.min(100, progress))}%` }}
            />
          </div>
        )}

        <div className="flex items-center justify-between gap-2 border-t border-slate-100 pt-2.5">
          <span className="truncate text-xs text-slate-500 3xl:text-sm" title={hint}>
            {hint}
          </span>
          {delta && (
            <span
              className={`erp-num inline-flex shrink-0 items-center gap-0.5 rounded-lg px-2 py-0.5 text-[11px] font-semibold 3xl:text-xs ${deltaStyle}`}
            >
              {delta.direction === "up" && <ArrowUpRight className="h-3 w-3" />}
              {delta.direction === "down" && <ArrowDownRight className="h-3 w-3" />}
              {delta.label}
            </span>
          )}
        </div>
      </div>
    </div>
  );
}

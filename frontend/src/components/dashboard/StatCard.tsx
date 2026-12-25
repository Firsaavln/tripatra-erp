import type { LucideIcon } from "lucide-react";
import { ArrowDownRight, ArrowUpRight, Minus } from "lucide-react";
import type { DeltaMetric } from "@/types/api";

type Tone = "slate" | "emerald" | "amber" | "rose" | "sky" | "blue";

const TONE_MAP: Record<
  Tone,
  { bg: string; icon: string; ring: string; bar: string }
> = {
  slate: {
    bg: "bg-slate-100/90",
    icon: "text-slate-700",
    ring: "ring-slate-200/80",
    bar: "bg-slate-800",
  },
  emerald: {
    bg: "bg-emerald-50",
    icon: "text-emerald-600",
    ring: "ring-emerald-200/70",
    bar: "bg-emerald-500",
  },
  amber: {
    bg: "bg-amber-50",
    icon: "text-amber-600",
    ring: "ring-amber-200/70",
    bar: "bg-amber-500",
  },
  rose: {
    bg: "bg-rose-50",
    icon: "text-rose-600",
    ring: "ring-rose-200/70",
    bar: "bg-rose-500",
  },
  sky: {
    bg: "bg-sky-50",
    icon: "text-sky-600",
    ring: "ring-sky-200/70",
    bar: "bg-sky-600",
  },
  blue: {
    bg: "bg-blue-50",
    icon: "text-blue-600",
    ring: "ring-blue-200/70",
    bar: "bg-blue-600",
  },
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
      ? "bg-emerald-50 text-emerald-700 ring-emerald-200/70"
      : delta?.direction === "down"
        ? "bg-rose-50 text-rose-700 ring-rose-200/70"
        : "bg-slate-100 text-slate-600 ring-slate-200/80";

  return (
    <div className="group flex h-full flex-col justify-between rounded-2xl border border-slate-200/85 bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.04)] transition duration-150 hover:border-slate-300/90 hover:shadow-[0_8px_24px_-12px_rgba(15,23,42,0.14)] sm:p-5 3xl:p-6">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate text-[10.5px] font-bold uppercase tracking-[0.09em] text-slate-500 3xl:text-xs">
            {label}
          </p>
          <div className="mt-2.5 flex items-baseline gap-1.5">
            <span
              title={value}
              className="erp-num truncate text-xl font-extrabold tracking-tight text-slate-900 sm:text-2xl 3xl:text-3xl"
            >
              {value}
            </span>
            {unit && (
              <span className="shrink-0 text-xs font-semibold text-slate-400 3xl:text-sm">
                {unit}
              </span>
            )}
          </div>
        </div>
        <div
          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ring-1 ring-inset transition-transform duration-150 group-hover:scale-[1.03] 3xl:h-12 3xl:w-12 ${style.bg} ${style.icon} ${style.ring}`}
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
          <span
            className="truncate text-xs text-slate-500 3xl:text-sm"
            title={hint}
          >
            {hint}
          </span>
          {delta && (
            <span
              className={`erp-num inline-flex shrink-0 items-center gap-0.5 rounded-lg px-2 py-0.5 text-[11px] font-semibold ring-1 ring-inset 3xl:text-xs ${deltaStyle}`}
            >
              {delta.direction === "up" && <ArrowUpRight className="h-3 w-3" />}
              {delta.direction === "down" && <ArrowDownRight className="h-3 w-3" />}
              {delta.direction !== "up" && delta.direction !== "down" && (
                <Minus className="h-3 w-3" />
              )}
              {delta.label}
            </span>
          )}
        </div>
      </div>
    </div>
  );
}

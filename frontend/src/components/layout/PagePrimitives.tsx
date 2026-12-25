import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";

export function PageHeader({
  eyebrow,
  title,
  subtitle,
  actions,
}: {
  eyebrow?: string;
  title: string;
  subtitle?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-3.5 sm:gap-4 lg:flex-row lg:items-end lg:justify-between">
      <div className="min-w-0">
        {eyebrow && (
          <p className="mb-1 text-[10.5px] font-bold uppercase tracking-[0.14em] text-blue-700">
            {eyebrow}
          </p>
        )}
        <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl 3xl:text-3xl">
          {title}
        </h1>
        {subtitle && (
          <p className="mt-1 max-w-3xl text-xs leading-relaxed text-slate-500 sm:text-sm 3xl:text-base">
            {subtitle}
          </p>
        )}
      </div>
      {actions && (
        <div className="flex flex-wrap items-center gap-2 sm:gap-2.5">
          {actions}
        </div>
      )}
    </div>
  );
}

export function SectionCard({
  title,
  subtitle,
  icon: Icon,
  actions,
  footer,
  noPadding = false,
  className = "",
  children,
}: {
  title?: string;
  subtitle?: string;
  icon?: LucideIcon;
  actions?: ReactNode;
  footer?: ReactNode;
  noPadding?: boolean;
  className?: string;
  children: ReactNode;
}) {
  return (
    <section
      className={`flex h-full flex-col overflow-hidden rounded-2xl border border-slate-200/85 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)] ${className}`}
    >
      {(title || actions) && (
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 px-4 py-3.5 sm:px-5 sm:py-4 3xl:px-6 3xl:py-5">
          <div className="flex min-w-0 items-start gap-2.5">
            {Icon && (
              <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-700">
                <Icon className="h-4 w-4" />
              </div>
            )}
            <div className="min-w-0">
              {title && (
                <h2 className="text-sm font-semibold tracking-tight text-slate-900 sm:text-[15px] 3xl:text-lg">
                  {title}
                </h2>
              )}
              {subtitle && (
                <p className="mt-0.5 text-xs text-slate-500 3xl:text-sm">
                  {subtitle}
                </p>
              )}
            </div>
          </div>
          {actions && (
            <div className="flex shrink-0 flex-wrap items-center gap-2">
              {actions}
            </div>
          )}
        </div>
      )}

      <div className={noPadding ? "flex-1" : "flex-1 p-4 sm:p-5 3xl:p-6"}>
        {children}
      </div>

      {footer && (
        <div className="border-t border-slate-100 bg-slate-50/60 px-4 py-3 sm:px-5 3xl:px-6">
          {footer}
        </div>
      )}
    </section>
  );
}

export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
}: {
  icon?: LucideIcon;
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center px-5 py-12 text-center">
      {Icon && (
        <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-2xl bg-slate-100 text-slate-400 ring-1 ring-inset ring-slate-200/80">
          <Icon className="h-5 w-5" />
        </div>
      )}
      <p className="text-sm font-semibold text-slate-800">{title}</p>
      {description && (
        <p className="mt-1 max-w-sm text-xs leading-relaxed text-slate-500">
          {description}
        </p>
      )}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

type StatusTone = "slate" | "blue" | "emerald" | "amber" | "rose" | "violet";

const STATUS_BADGE_MAP: Record<StatusTone, { pill: string; dot: string }> = {
  slate: {
    pill: "bg-slate-100 text-slate-700 ring-slate-200/80",
    dot: "bg-slate-400",
  },
  blue: {
    pill: "bg-blue-50 text-blue-700 ring-blue-200/80",
    dot: "bg-blue-500",
  },
  emerald: {
    pill: "bg-emerald-50 text-emerald-700 ring-emerald-200/80",
    dot: "bg-emerald-500",
  },
  amber: {
    pill: "bg-amber-50 text-amber-800 ring-amber-200/80",
    dot: "bg-amber-500",
  },
  rose: {
    pill: "bg-rose-50 text-rose-700 ring-rose-200/80",
    dot: "bg-rose-500",
  },
  violet: {
    pill: "bg-violet-50 text-violet-700 ring-violet-200/80",
    dot: "bg-violet-500",
  },
};

export function StatusBadge({
  label,
  tone = "slate",
  dot = false,
}: {
  label: string;
  tone?: StatusTone;
  dot?: boolean;
}) {
  const style = STATUS_BADGE_MAP[tone];
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 text-[10.5px] font-bold tracking-wide ring-1 ring-inset ${style.pill}`}
    >
      {dot && <span className={`h-1.5 w-1.5 rounded-full ${style.dot}`} />}
      {label}
    </span>
  );
}

"use client";

import type { ReactNode } from "react";
import { X, type LucideIcon } from "lucide-react";
import {
  DialogClose,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";

function cx(...classes: Array<string | false | null | undefined>) {
  return classes.filter(Boolean).join(" ");
}

export const enterpriseInputClass =
  "h-10 w-full rounded-xl border border-slate-300/90 bg-white px-3 text-sm text-slate-900 shadow-2xs transition placeholder:text-slate-400 hover:border-slate-400/80 focus:border-slate-900 focus:outline-none focus:ring-3 focus:ring-slate-900/10 disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-500 sm:h-10 3xl:h-11";

export const enterpriseSelectClass =
  "h-10 w-full rounded-xl border border-slate-300/90 bg-white px-3 text-sm font-medium text-slate-900 shadow-2xs transition hover:border-slate-400/80 focus:border-slate-900 focus:outline-none focus:ring-3 focus:ring-slate-900/10 disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-500 3xl:h-11";

export const enterpriseTextareaClass =
  "w-full rounded-xl border border-slate-300/90 bg-white px-3 py-2.5 text-sm text-slate-900 shadow-2xs transition placeholder:text-slate-400 hover:border-slate-400/80 focus:border-slate-900 focus:outline-none focus:ring-3 focus:ring-slate-900/10 disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-500";

type Tone = "slate" | "blue" | "emerald" | "amber" | "rose";

const HEADER_ICON_TONE: Record<Tone, string> = {
  slate: "bg-slate-900 text-white",
  blue: "bg-blue-600 text-white",
  emerald: "bg-emerald-600 text-white",
  amber: "bg-amber-500 text-white",
  rose: "bg-rose-600 text-white",
};

const BADGE_TONE: Record<Tone, string> = {
  slate: "bg-slate-100 text-slate-700 ring-slate-200",
  blue: "bg-blue-50 text-blue-700 ring-blue-200/80",
  emerald: "bg-emerald-50 text-emerald-700 ring-emerald-200/80",
  amber: "bg-amber-50 text-amber-800 ring-amber-200/80",
  rose: "bg-rose-50 text-rose-700 ring-rose-200/80",
};

export function EnterpriseDialogHeader({
  icon: Icon,
  tone = "slate",
  title,
  subtitle,
  badge,
  badgeTone = "slate",
  rightSlot,
}: {
  icon?: LucideIcon;
  tone?: Tone;
  title: string;
  subtitle?: string;
  badge?: string;
  badgeTone?: Tone;
  rightSlot?: ReactNode;
}) {
  return (
    <div className="flex shrink-0 items-start justify-between gap-3 border-b border-slate-200/90 bg-white px-4 py-3.5 sm:px-6 sm:py-4">
      <div className="flex min-w-0 items-start gap-3">
        {Icon && (
          <div
            className={cx(
              "mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl shadow-xs sm:h-10 sm:w-10",
              HEADER_ICON_TONE[tone]
            )}
          >
            <Icon className="h-4.5 w-4.5 sm:h-5 sm:w-5" />
          </div>
        )}
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
            <DialogTitle className="text-sm font-bold tracking-tight text-slate-900 sm:text-base md:text-lg">
              {title}
            </DialogTitle>
            {badge && (
              <span
                className={cx(
                  "rounded-md px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ring-1 ring-inset",
                  BADGE_TONE[badgeTone]
                )}
              >
                {badge}
              </span>
            )}
          </div>
          {subtitle && (
            <DialogDescription className="mt-0.5 text-[11px] leading-relaxed text-slate-500 sm:text-xs">
              {subtitle}
            </DialogDescription>
          )}
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-1.5">
        {rightSlot}
        <DialogClose
          render={
            <button
              type="button"
              aria-label="Tutup dialog"
              className="flex h-9 w-9 items-center justify-center rounded-xl text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 sm:h-8 sm:w-8"
            />
          }
        >
          <X className="h-4 w-4" />
        </DialogClose>
      </div>
    </div>
  );
}

export function EnterpriseDialogBody({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cx(
        "erp-scroll min-h-0 flex-1 space-y-4 overflow-y-auto bg-slate-50/70 px-4 py-4 sm:space-y-5 sm:px-6 sm:py-5",
        className
      )}
    >
      {children}
    </div>
  );
}

export function EnterpriseDialogFooter({
  leftSlot,
  children,
}: {
  leftSlot?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="flex shrink-0 flex-col gap-2.5 border-t border-slate-200/90 bg-white px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-6 sm:py-3.5">
      {leftSlot ? (
        <div className="min-w-0 text-xs text-slate-500">{leftSlot}</div>
      ) : (
        <div className="hidden sm:block" />
      )}
      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-end">
        {children}
      </div>
    </div>
  );
}

export function FormSection({
  step,
  title,
  description,
  actions,
  children,
  className,
}: {
  step?: string | number;
  title: string;
  description?: string;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section
      className={cx(
        "rounded-2xl border border-slate-200/90 bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)] sm:p-5",
        className
      )}
    >
      <div className="mb-3.5 flex flex-wrap items-start justify-between gap-2 border-b border-slate-100 pb-3 sm:mb-4">
        <div className="flex items-start gap-2.5">
          {step !== undefined && (
            <span className="erp-num mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-slate-900 text-[10px] font-bold text-white">
              {step}
            </span>
          )}
          <div>
            <h3 className="text-[11px] font-bold uppercase tracking-wider text-slate-800 sm:text-xs">
              {title}
            </h3>
            {description && (
              <p className="mt-0.5 text-[11px] text-slate-500">{description}</p>
            )}
          </div>
        </div>
        {actions}
      </div>
      <div className="space-y-3.5 sm:space-y-4">{children}</div>
    </section>
  );
}

export function FieldGroup({
  htmlFor,
  label,
  required,
  hint,
  error,
  children,
  className,
}: {
  htmlFor?: string;
  label: string;
  required?: boolean;
  hint?: string;
  error?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={cx("space-y-1.5", className)}>
      <label
        htmlFor={htmlFor}
        className="block text-xs font-semibold text-slate-700"
      >
        {label}
        {required && <span className="ml-0.5 text-rose-500">*</span>}
      </label>
      {children}
      {error ? (
        <p className="text-[11px] font-medium text-rose-600">{error}</p>
      ) : hint ? (
        <p className="text-[11px] text-slate-400">{hint}</p>
      ) : null}
    </div>
  );
}

export function ToggleSwitch({
  checked,
  onChange,
  disabled,
  tone = "slate",
  ariaLabel,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
  tone?: "slate" | "blue" | "emerald" | "rose";
  ariaLabel?: string;
}) {
  const activeBg =
    tone === "rose"
      ? "bg-rose-600"
      : tone === "emerald"
        ? "bg-emerald-600"
        : tone === "blue"
          ? "bg-blue-600"
          : "bg-slate-900";

  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={ariaLabel}
      disabled={disabled}
      onClick={(e) => {
        e.stopPropagation();
        if (!disabled) onChange(!checked);
      }}
      className={cx(
        "relative inline-flex h-6 w-11 shrink-0 items-center rounded-full p-0.5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900/25 focus-visible:ring-offset-1",
        checked ? activeBg : "bg-slate-200",
        disabled ? "cursor-not-allowed opacity-55" : "cursor-pointer"
      )}
    >
      <span
        className={cx(
          "inline-block h-5 w-5 rounded-full bg-white shadow-xs transition-transform",
          checked ? "translate-x-5" : "translate-x-0"
        )}
      />
    </button>
  );
}

export function ToggleSwitchCard({
  title,
  description,
  checked,
  onChange,
  disabled,
  tone = "emerald",
}: {
  title: string;
  description: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
  tone?: "slate" | "blue" | "emerald" | "rose";
}) {
  return (
    <div
      onClick={() => {
        if (!disabled) onChange(!checked);
      }}
      className={cx(
        "flex items-center justify-between gap-3 rounded-xl border px-3.5 py-3 transition sm:gap-4 sm:px-4",
        checked
          ? "border-slate-300 bg-slate-50/90"
          : "border-slate-200 bg-white",
        disabled
          ? "cursor-not-allowed opacity-70"
          : "cursor-pointer hover:border-slate-300"
      )}
    >
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <p className="text-xs font-semibold text-slate-900">{title}</p>
          <span
            className={cx(
              "rounded px-1.5 py-0.5 text-[10px] font-bold uppercase",
              checked
                ? "bg-emerald-50 text-emerald-700"
                : "bg-slate-100 text-slate-500"
            )}
          >
            {checked ? "Aktif" : "Nonaktif"}
          </span>
        </div>
        <p className="mt-0.5 text-[11px] leading-snug text-slate-500">
          {description}
        </p>
      </div>
      <ToggleSwitch
        checked={checked}
        onChange={onChange}
        disabled={disabled}
        tone={tone}
        ariaLabel={title}
      />
    </div>
  );
}

export function SegmentedControl<T extends string>({
  value,
  onChange,
  options,
  disabled,
}: {
  value: T;
  onChange: (next: T) => void;
  options: Array<{
    value: T;
    label: string;
    description?: string;
    activeClass?: string;
  }>;
  disabled?: boolean;
}) {
  return (
    <div className="grid grid-cols-1 gap-1.5 rounded-xl border border-slate-200 bg-slate-100/80 p-1 sm:grid-cols-2">
      {options.map((opt) => {
        const active = opt.value === value;
        return (
          <button
            key={opt.value}
            type="button"
            disabled={disabled}
            onClick={() => onChange(opt.value)}
            className={cx(
              "rounded-lg px-3 py-2 text-left transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900/20",
              active
                ? opt.activeClass ??
                    "bg-white text-slate-900 shadow-xs ring-1 ring-slate-200/90"
                : "text-slate-600 hover:text-slate-900",
              disabled && "cursor-not-allowed opacity-60"
            )}
          >
            <p className="text-xs font-bold leading-tight">{opt.label}</p>
            {opt.description && (
              <p className="mt-0.5 text-[10.5px] opacity-80">{opt.description}</p>
            )}
          </button>
        );
      })}
    </div>
  );
}

export function InputWithAdornment({
  prefix,
  suffix,
  children,
}: {
  prefix?: string;
  suffix?: string;
  children: ReactNode;
}) {
  return (
    <div className="flex h-10 w-full items-stretch overflow-hidden rounded-xl border border-slate-300/90 bg-white shadow-2xs transition focus-within:border-slate-900 focus-within:ring-3 focus-within:ring-slate-900/10 3xl:h-11">
      {prefix && (
        <span className="flex shrink-0 items-center border-r border-slate-200 bg-slate-50 px-3 text-xs font-bold text-slate-500">
          {prefix}
        </span>
      )}
      <div className="min-w-0 flex-1">{children}</div>
      {suffix && (
        <span className="flex shrink-0 items-center border-l border-slate-200 bg-slate-50 px-3 text-xs font-semibold text-slate-500">
          {suffix}
        </span>
      )}
    </div>
  );
}

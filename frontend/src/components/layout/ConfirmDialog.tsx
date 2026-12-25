"use client";

import type { ReactNode } from "react";
import { AlertTriangle, type LucideIcon } from "lucide-react";
import {
  EnterpriseDialogBody,
  EnterpriseDialogFooter,
  EnterpriseDialogHeader,
} from "@/components/layout/FormPrimitives";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";

type ConfirmTone = "rose" | "amber" | "emerald" | "blue" | "slate";

const CALLOUT_TONE: Record<ConfirmTone, string> = {
  rose: "border-rose-200/90 bg-rose-50/60 text-rose-950",
  amber: "border-amber-200/90 bg-amber-50/65 text-amber-950",
  emerald: "border-emerald-200/90 bg-emerald-50/65 text-emerald-950",
  blue: "border-blue-200/90 bg-blue-50/60 text-blue-950",
  slate: "border-slate-200 bg-slate-50/80 text-slate-800",
};

const BUTTON_TONE: Record<ConfirmTone, string> = {
  rose: "bg-rose-600 text-white hover:bg-rose-700",
  amber: "bg-amber-600 text-white hover:bg-amber-700",
  emerald: "bg-emerald-600 text-white hover:bg-emerald-700",
  blue: "bg-blue-600 text-white hover:bg-blue-700",
  slate: "bg-slate-900 text-white hover:bg-slate-800",
};

export function ConfirmDialog({
  open,
  onOpenChange,
  icon = AlertTriangle,
  tone = "rose",
  title,
  subtitle,
  badge,
  description,
  children,
  cancelLabel = "Batal",
  confirmLabel = "Ya, Lanjutkan",
  confirmLoadingLabel = "Memproses...",
  isLoading = false,
  confirmDisabled = false,
  footerNote,
  onConfirm,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  icon?: LucideIcon;
  tone?: ConfirmTone;
  title: string;
  subtitle?: string;
  badge?: string;
  description: ReactNode;
  children?: ReactNode;
  cancelLabel?: string;
  confirmLabel?: string;
  confirmLoadingLabel?: string;
  isLoading?: boolean;
  confirmDisabled?: boolean;
  footerNote?: ReactNode;
  onConfirm: () => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        showCloseButton={false}
        className="flex max-h-[92dvh] flex-col gap-0 overflow-hidden p-0 sm:max-w-md"
      >
        <EnterpriseDialogHeader
          icon={icon}
          tone={tone}
          title={title}
          subtitle={subtitle}
          badge={badge}
          badgeTone={tone}
        />

        <EnterpriseDialogBody>
          <div className="space-y-4 rounded-2xl border border-slate-200/90 bg-white p-4 sm:p-5">
            <div
              className={`rounded-xl border px-3.5 py-3 text-xs leading-relaxed ${CALLOUT_TONE[tone]}`}
            >
              {description}
            </div>
            {children}
          </div>
        </EnterpriseDialogBody>

        <EnterpriseDialogFooter leftSlot={footerNote}>
          <Button
            type="button"
            variant="outline"
            disabled={isLoading}
            onClick={() => onOpenChange(false)}
            className="h-10 w-full rounded-xl border-slate-300 px-4 text-xs font-semibold sm:h-9 sm:w-auto"
          >
            {cancelLabel}
          </Button>
          <Button
            type="button"
            disabled={isLoading || confirmDisabled}
            onClick={onConfirm}
            className={`h-10 w-full rounded-xl px-5 text-xs font-semibold sm:h-9 sm:w-auto ${BUTTON_TONE[tone]}`}
          >
            {isLoading ? confirmLoadingLabel : confirmLabel}
          </Button>
        </EnterpriseDialogFooter>
      </DialogContent>
    </Dialog>
  );
}

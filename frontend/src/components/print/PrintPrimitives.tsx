/* eslint-disable @next/next/no-img-element */
"use client";

import { useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { toast } from "sonner";
import {
  ArrowLeft,
  ChevronDown,
  Download,
  Loader2,
  Mail,
  MessageCircle,
  Printer,
  Share2,
  X,
} from "lucide-react";
import {
  canNativeSharePdfFile,
  generateElementPdfFile,
  sanitizePdfFileName,
  sharePdfNative,
  triggerPdfDownload,
} from "@/lib/pdfShare";
import type { BankAccountItem, CompanySetting } from "@/types/master";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

export function PrintLoadingState({ label }: { label: string }) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-3 bg-slate-100 p-6 text-slate-500">
      <div className="h-7 w-7 animate-spin rounded-full border-2 border-slate-300 border-t-slate-900" />
      <p className="text-xs font-medium">{label}</p>
    </div>
  );
}

export function PrintNotFoundState({
  title,
  backHref,
  backLabel,
}: {
  title: string;
  backHref: string;
  backLabel: string;
}) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-3 bg-slate-100 p-6 text-center">
      <p className="text-sm font-bold text-slate-900">{title}</p>
      <Link
        href={backHref}
        className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        {backLabel}
      </Link>
    </div>
  );
}

export function PrintDocumentShell({
  backHref,
  docLabel,
  docNumber,
  shareFileName,
  shareTitle,
  shareText,
  accent = "slate",
  showWatermark,
  onToggleWatermark,
  showSignatureStamp,
  onToggleSignatureStamp,
  extraToggles,
  children,
}: {
  backHref: string;
  docLabel: string;
  docNumber: string;
  shareFileName?: string;
  shareTitle?: string;
  shareText?: string;
  accent?: "slate" | "rose";
  showWatermark: boolean;
  onToggleWatermark: (v: boolean) => void;
  showSignatureStamp: boolean;
  onToggleSignatureStamp: (v: boolean) => void;
  extraToggles?: ReactNode;
  children: ReactNode;
}) {
  const sheetRef = useRef<HTMLElement | null>(null);
  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const [readyShareFile, setReadyShareFile] = useState<File | null>(null);

  const resolvedFileName =
    shareFileName ?? sanitizePdfFileName(docLabel.split("·")[0] || "dokumen", docNumber);
  const resolvedTitle = shareTitle ?? `${docLabel} ${docNumber}`;
  const resolvedText =
    shareText ??
    `Terlampir dokumen ${docLabel} (${docNumber}). Terima kasih atas kerja samanya.`;

  const handleToggleWatermark = (next: boolean) => {
    setReadyShareFile(null);
    onToggleWatermark(next);
  };

  const handleToggleSignatureStamp = (next: boolean) => {
    setReadyShareFile(null);
    onToggleSignatureStamp(next);
  };

  const buildPdfFile = async (): Promise<File | null> => {
    if (!sheetRef.current) {
      toast.error("Lembar dokumen belum siap diproses.");
      return null;
    }
    setIsExportingPdf(true);
    try {
      return await generateElementPdfFile(sheetRef.current, resolvedFileName);
    } catch {
      toast.error("Gagal membuat file PDF. Coba ulangi atau gunakan Cetak / PDF.");
      return null;
    } finally {
      setIsExportingPdf(false);
    }
  };

  const handleNativeShare = async () => {
    const file = await buildPdfFile();
    if (!file) return;

    const result = await sharePdfNative(file, resolvedTitle, resolvedText);
    if (result === "shared") {
      setReadyShareFile(null);
      toast.success("Dokumen PDF berhasil dibagikan.");
      return;
    }
    if (result === "cancelled") {
      return;
    }
    if (result === "gesture-expired") {
      setReadyShareFile(file);
      toast.info("PDF selesai dibuat — ketuk tombol Bagikan Sekarang di atas.");
      return;
    }

    // Fallback bila browser desktop / HTTP belum mendukung Web Share File
    triggerPdfDownload(file);
    toast.success(
      `PDF "${file.name}" terunduh. Browser ini belum mendukung lampiran share langsung — silakan lampirkan file ke WhatsApp/Email.`
    );
  };

  const handleInstantRetryShare = async () => {
    if (!readyShareFile) return;
    const result = await sharePdfNative(readyShareFile, resolvedTitle, resolvedText);
    if (result === "shared") {
      setReadyShareFile(null);
      toast.success("Dokumen PDF berhasil dibagikan.");
      return;
    }
    if (result === "unsupported") {
      triggerPdfDownload(readyShareFile);
      setReadyShareFile(null);
      toast.success(`PDF "${readyShareFile.name}" berhasil diunduh.`);
    }
  };

  const handleDownloadPdf = async () => {
    const file = await buildPdfFile();
    if (!file) return;
    triggerPdfDownload(file);
    toast.success(`File "${file.name}" berhasil diunduh.`);
  };

  const handleShareWhatsApp = async () => {
    const file = await buildPdfFile();
    if (!file) return;

    // Di HP / browser yang mendukung lampiran file native, buka Share Sheet langsung agar PDF terlampir ke WA
    if (canNativeSharePdfFile(file)) {
      const result = await sharePdfNative(file, resolvedTitle, resolvedText);
      if (result === "shared" || result === "cancelled") return;
      if (result === "gesture-expired") {
        setReadyShareFile(file);
        toast.info("PDF selesai dibuat — ketuk tombol Bagikan Sekarang lalu pilih WhatsApp.");
        return;
      }
    }

    // Fallback Desktop: unduh PDF + buka WhatsApp Web dengan pesan siap kirim
    triggerPdfDownload(file);
    const waUrl = `https://wa.me/?text=${encodeURIComponent(
      `${resolvedText}\n\n(File PDF: ${file.name})`
    )}`;
    window.open(waUrl, "_blank", "noopener,noreferrer");
    toast.success(
      `PDF "${file.name}" terunduh — tinggal lampirkan (drag & drop) ke jendela WhatsApp yang terbuka.`
    );
  };

  const handleShareEmail = async () => {
    const file = await buildPdfFile();
    if (!file) return;

    if (canNativeSharePdfFile(file)) {
      const result = await sharePdfNative(file, resolvedTitle, resolvedText);
      if (result === "shared" || result === "cancelled") return;
      if (result === "gesture-expired") {
        setReadyShareFile(file);
        toast.info("PDF selesai dibuat — ketuk tombol Bagikan Sekarang lalu pilih Email.");
        return;
      }
    }

    triggerPdfDownload(file);
    const mailtoUrl = `mailto:?subject=${encodeURIComponent(
      resolvedTitle
    )}&body=${encodeURIComponent(
      `Yth. Bapak/Ibu,\n\n${resolvedText}\n\n(Mohon lampirkan file PDF "${file.name}" yang baru terunduh.)\n\nHormat kami.`
    )}`;
    window.location.href = mailtoUrl;
    toast.success(
      `PDF "${file.name}" terunduh — silakan lampirkan pada draft email yang terbuka.`
    );
  };

  return (
    <div className="min-h-screen bg-slate-200/75 pb-10 print:min-h-0 print:bg-white print:pb-0">
      {/* Sticky Screen-Only Toolbar (Responsive Mobile -> Desktop) */}
      <div className="sticky top-0 z-30 border-b border-slate-200/90 bg-white/95 backdrop-blur-md print:hidden">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-2.5 px-3 py-2.5 sm:px-6">
          <div className="flex min-w-0 items-center gap-2.5">
            <Link
              href={backHref}
              className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Kembali</span>
            </Link>

            <div className="min-w-0">
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                {docLabel}
              </p>
              <p className="erp-num truncate text-xs font-bold text-slate-900">
                {docNumber}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <label className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50/80 px-2.5 text-[11px] font-medium text-slate-700 hover:bg-slate-100">
              <input
                type="checkbox"
                checked={showWatermark}
                onChange={(e) => handleToggleWatermark(e.target.checked)}
                className="h-3.5 w-3.5 rounded accent-slate-900"
              />
              Watermark
            </label>

            <label className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50/80 px-2.5 text-[11px] font-medium text-slate-700 hover:bg-slate-100">
              <input
                type="checkbox"
                checked={showSignatureStamp}
                onChange={(e) => handleToggleSignatureStamp(e.target.checked)}
                className="h-3.5 w-3.5 rounded accent-slate-900"
              />
              TTD &amp; Cap
            </label>

            {extraToggles}

            {/* Tombol Share PDF (WA, Email, Aplikasi Lain, Unduh PDF) */}
            <DropdownMenu>
              <DropdownMenuTrigger
                type="button"
                disabled={isExportingPdf}
                className="inline-flex h-9 cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-800 shadow-2xs transition hover:border-slate-400 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60 sm:px-3.5"
              >
                {isExportingPdf ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-blue-600" />
                ) : (
                  <Share2 className="h-3.5 w-3.5 text-blue-600" />
                )}
                <span>{isExportingPdf ? "Menyiapkan PDF..." : "Bagikan PDF"}</span>
                <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-64 rounded-2xl p-1.5">
                <p className="px-2.5 py-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Bagikan Dokumen (PDF A4)
                </p>
                <DropdownMenuSeparator />

                <DropdownMenuItem
                  onClick={handleNativeShare}
                  className="flex cursor-pointer items-start gap-2.5 rounded-xl px-2.5 py-2"
                >
                  <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-blue-600">
                    <Share2 className="h-3.5 w-3.5" />
                  </div>
                  <div className="min-w-0 leading-tight">
                    <p className="text-xs font-semibold text-slate-900">
                      Bagikan ke Aplikasi Lain
                    </p>
                    <p className="mt-0.5 text-[11px] text-slate-500">
                      Lampirkan PDF langsung (WA, Email, dll)
                    </p>
                  </div>
                </DropdownMenuItem>

                <DropdownMenuItem
                  onClick={handleShareWhatsApp}
                  className="flex cursor-pointer items-start gap-2.5 rounded-xl px-2.5 py-2"
                >
                  <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600">
                    <MessageCircle className="h-3.5 w-3.5" />
                  </div>
                  <div className="min-w-0 leading-tight">
                    <p className="text-xs font-semibold text-slate-900">
                      Kirim via WhatsApp
                    </p>
                    <p className="mt-0.5 text-[11px] text-slate-500">
                      Share PDF + pesan otomatis ke klien
                    </p>
                  </div>
                </DropdownMenuItem>

                <DropdownMenuItem
                  onClick={handleShareEmail}
                  className="flex cursor-pointer items-start gap-2.5 rounded-xl px-2.5 py-2"
                >
                  <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-amber-50 text-amber-600">
                    <Mail className="h-3.5 w-3.5" />
                  </div>
                  <div className="min-w-0 leading-tight">
                    <p className="text-xs font-semibold text-slate-900">
                      Kirim via Email
                    </p>
                    <p className="mt-0.5 text-[11px] text-slate-500">
                      Siapkan PDF &amp; draft subjek resmi
                    </p>
                  </div>
                </DropdownMenuItem>

                <DropdownMenuSeparator />

                <DropdownMenuItem
                  onClick={handleDownloadPdf}
                  className="flex cursor-pointer items-start gap-2.5 rounded-xl px-2.5 py-2"
                >
                  <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-700">
                    <Download className="h-3.5 w-3.5" />
                  </div>
                  <div className="min-w-0 leading-tight">
                    <p className="text-xs font-semibold text-slate-900">
                      Unduh File PDF (.pdf)
                    </p>
                    <p className="erp-num mt-0.5 truncate text-[10.5px] text-slate-500">
                      {resolvedFileName}
                    </p>
                  </div>
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>

            <Button
              onClick={() => window.print()}
              className="h-9 gap-1.5 rounded-xl bg-slate-900 px-3.5 text-xs font-semibold text-white shadow-xs hover:bg-slate-800 sm:px-4"
            >
              <Printer className="h-3.5 w-3.5" />
              <span>Cetak / PDF</span>
            </Button>
          </div>
        </div>

        {/* Bar 1-Klik jika browser mobile (mis. iOS Safari) butuh tap ulang setelah PDF selesai digenerate */}
        {readyShareFile && (
          <div className="border-t border-blue-200 bg-blue-50/90 px-3 py-2 sm:px-6">
            <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-semibold text-blue-900">
                File <span className="erp-num">{readyShareFile.name}</span> siap
                dibagikan ke WhatsApp / Email / aplikasi lain.
              </p>
              <div className="flex items-center gap-1.5">
                <Button
                  type="button"
                  size="sm"
                  onClick={handleInstantRetryShare}
                  className="h-8 gap-1.5 rounded-lg bg-blue-600 px-3 text-xs font-semibold text-white hover:bg-blue-700"
                >
                  <Share2 className="h-3.5 w-3.5" />
                  Bagikan Sekarang
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    triggerPdfDownload(readyShareFile);
                    setReadyShareFile(null);
                  }}
                  className="h-8 gap-1 rounded-lg border-blue-200 bg-white px-2.5 text-xs font-semibold text-blue-800"
                >
                  <Download className="h-3.5 w-3.5" />
                  Unduh
                </Button>
                <button
                  type="button"
                  aria-label="Tutup notifikasi"
                  onClick={() => setReadyShareFile(null)}
                  className="flex h-8 w-8 items-center justify-center rounded-lg text-blue-600 hover:bg-blue-100"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Responsive Horizontal Pan Container on Small Screens -> Exact A4 Sheet */}
      <div className="erp-scroll overflow-x-auto px-3 pt-5 sm:px-6 print:overflow-visible print:p-0">
        <article
          ref={sheetRef}
          className="relative mx-auto min-h-[297mm] w-[210mm] overflow-hidden rounded-sm bg-white px-[14mm] py-[12mm] text-[11.5px] leading-relaxed text-slate-900 shadow-[0_12px_40px_-12px_rgba(15,23,42,0.22)] ring-1 ring-slate-200/90 print:min-h-[270mm] print:w-full print:overflow-visible print:rounded-none print:px-0 print:py-0 print:shadow-none print:ring-0"
        >
          {/* Top Accent Bar */}
          <div
            className={`mb-5 h-[3px] w-full rounded-full ${
              accent === "rose" ? "bg-rose-700" : "bg-slate-900"
            }`}
          />

          {/* Subtle Watermark */}
          {showWatermark && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 z-0 flex items-center justify-center select-none"
            >
              <img
                src="/images/logo-full.png"
                alt=""
                className="w-[155mm] max-w-[85%] object-contain opacity-[0.06]"
              />
            </div>
          )}

          <div className="relative z-10">{children}</div>
        </article>
      </div>
    </div>
  );
}

export function PrintLetterhead({
  company,
  docTitle,
  docNumber,
  docSubtitle,
  accent = "slate",
}: {
  company: CompanySetting;
  docTitle: string;
  docNumber: string;
  docSubtitle?: ReactNode;
  accent?: "slate" | "rose";
}) {
  return (
    <header className="flex items-start justify-between gap-6 border-b border-slate-300 pb-4">
      <div className="flex items-start gap-3.5">
        <img
          src="/images/logo-icon.png"
          alt={company.companyName}
          className="mt-0.5 h-[15mm] w-[15mm] shrink-0 object-contain"
        />
        <div>
          <h1 className="text-[15px] font-extrabold tracking-tight text-slate-900">
            {company.companyName}
          </h1>
          {company.tagline && (
            <p
              className={`text-[9.5px] font-bold uppercase tracking-[0.18em] ${
                accent === "rose" ? "text-rose-700" : "text-blue-800"
              }`}
            >
              {company.tagline}
            </p>
          )}
          <p className="mt-1 max-w-[105mm] text-[10.5px] leading-snug text-slate-600">
            {company.address}
          </p>
          <p className="erp-num mt-0.5 text-[10px] text-slate-500">
            Telp: {company.phonePrimary}
            {company.phoneSecondary ? ` / ${company.phoneSecondary}` : ""}
            {company.complaintPhone ? `  ·  Pengaduan: ${company.complaintPhone}` : ""}
          </p>
        </div>
      </div>

      <div className="shrink-0 text-right">
        <p
          className={`text-[15px] font-black uppercase tracking-[0.12em] ${
            accent === "rose" ? "text-rose-800" : "text-slate-900"
          }`}
        >
          {docTitle}
        </p>
        <p className="erp-num mt-0.5 text-[11.5px] font-bold text-slate-800">
          {docNumber}
        </p>
        <p className="erp-num mt-1 text-[10px] text-slate-500">
          NPWP: <strong className="text-slate-800">{company.npwp}</strong>
        </p>
        {docSubtitle && <div className="mt-1.5">{docSubtitle}</div>}
      </div>
    </header>
  );
}

export function PrintBankAccounts({
  bankAccounts,
  title = "Rekening Pembayaran Resmi",
}: {
  bankAccounts: BankAccountItem[];
  title?: string;
}) {
  if (bankAccounts.length === 0) return null;

  return (
    <div className="rounded-lg border border-slate-200 bg-slate-50/60 p-3">
      <p className="text-[9.5px] font-bold uppercase tracking-wider text-slate-500">
        {title}
      </p>
      <div className="mt-2 grid grid-cols-2 gap-2">
        {bankAccounts.map((bank) => (
          <div
            key={bank.id}
            className="rounded-md border border-slate-200/90 bg-white px-2.5 py-1.5"
          >
            <p className="text-[10.5px] font-bold text-slate-900">{bank.bankName}</p>
            <p className="erp-num text-[11px] font-bold text-blue-800">
              {bank.accountNumber}
            </p>
            <p className="text-[9.5px] text-slate-500">a.n. {bank.accountHolder}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

export function PrintDirectorSignature({
  company,
  topLabel,
  showStamp,
}: {
  company: CompanySetting;
  topLabel: string;
  showStamp: boolean;
}) {
  return (
    <div className="w-[58mm] text-center">
      <p className="text-[10.5px] text-slate-600">{topLabel}</p>
      <p className="text-[11px] font-bold text-slate-900">{company.companyName}</p>
      <div className="relative flex h-[23mm] items-center justify-center">
        {showStamp && (
          <img
            src="/images/stamp-signature.png"
            alt="Tanda tangan dan cap resmi"
            className="pointer-events-none h-auto max-h-[22mm] w-[50mm] object-contain mix-blend-multiply select-none"
          />
        )}
      </div>
      <p className="relative z-10 text-[11px] font-bold underline decoration-slate-800 underline-offset-4">
        {company.directorName}
      </p>
      <p className="mt-0.5 text-[9.5px] font-semibold uppercase tracking-wider text-slate-500">
        {company.directorTitle}
      </p>
    </div>
  );
}

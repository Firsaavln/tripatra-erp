"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { apiFetch, ApiError } from "@/lib/api";
import { formatDateId, formatNumber, formatRupiah } from "@/lib/format";
import type { InvoicePrintData } from "@/types/invoices";
import {
  PrintBankAccounts,
  PrintDirectorSignature,
  PrintDocumentShell,
  PrintLetterhead,
  PrintLoadingState,
  PrintNotFoundState,
} from "@/components/print/PrintPrimitives";

function capitalizeWords(text: string): string {
  return text.replace(/\b\w/g, (ch) => ch.toUpperCase());
}

export default function InvoicePrintPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const id = params.id;

  const [showWatermark, setShowWatermark] = useState(true);
  const [showSignatureStamp, setShowSignatureStamp] = useState(true);
  const [showStatusStamp, setShowStatusStamp] = useState(true);

  const { data, isLoading, error } = useQuery({
    queryKey: ["invoice-print", id],
    queryFn: () => apiFetch<InvoicePrintData>(`/invoices/${id}/print`),
    enabled: Boolean(id),
  });

  useEffect(() => {
    if (error instanceof ApiError && error.status === 401) {
      router.replace("/login");
    }
  }, [error, router]);

  useEffect(() => {
    if (data?.invoice.invoiceNo) {
      document.title = `INV ${data.invoice.invoiceNo.replaceAll("/", "-")} — ${data.company.companyName}`;
    }
  }, [data]);

  if (isLoading) return <PrintLoadingState label="Menyiapkan Faktur / Invoice A4..." />;
  if (!data) {
    return (
      <PrintNotFoundState
        title="Dokumen Invoice tidak ditemukan."
        backHref="/invoices"
        backLabel="Kembali ke Invoice"
      />
    );
  }

  const { invoice, company, bankAccounts } = data;
  const isPaid = invoice.paymentStatus === "paid";
  const isVoid = invoice.paymentStatus === "void";
  const hasRemaining = !isVoid && invoice.remainingAmount > 0;
  const isPartial = hasRemaining && invoice.paidAmount > 0;

  return (
    <PrintDocumentShell
      backHref="/invoices"
      docLabel="Faktur Penagihan (Invoice PPN)"
      docNumber={invoice.invoiceNo}
      shareFileName={`INV-${invoice.invoiceNo.replaceAll("/", "-")}.pdf`}
      shareTitle={`Invoice ${invoice.invoiceNo} — ${invoice.customerNameSnapshot}`}
      shareText={`Terlampir Faktur / Invoice ${invoice.invoiceNo} untuk ${invoice.customerNameSnapshot} dengan total tagihan ${formatRupiah(invoice.totalAmount)} (Jatuh Tempo: ${formatDateId(invoice.dueDate)}) dari ${company.companyName}.`} 
      showWatermark={showWatermark}
      onToggleWatermark={setShowWatermark}
      showSignatureStamp={showSignatureStamp}
      onToggleSignatureStamp={setShowSignatureStamp}
      extraToggles={
        <label className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50/80 px-2.5 text-[11px] font-medium text-slate-700 hover:bg-slate-100">
          <input
            type="checkbox"
            checked={showStatusStamp}
            onChange={(e) => setShowStatusStamp(e.target.checked)}
            className="h-3.5 w-3.5 rounded accent-slate-900"
          />
          Cap Status
        </label>
      }
    >
      <PrintLetterhead
        company={company}
        docTitle="INVOICE"
        docNumber={invoice.invoiceNo}
      />

      {/* 2 Kolom Info: Bill To & Metadata Faktur */}
      <div className="mt-5 grid grid-cols-12 gap-5 border-b border-slate-200 pb-4">
        <div className="col-span-7">
          <p className="text-[9.5px] font-bold uppercase tracking-wider text-slate-400">
            Ditagihkan Kepada (Bill To)
          </p>
          <p className="mt-1 text-[13px] font-extrabold text-slate-900">
            {invoice.customerNameSnapshot}
          </p>
          <p className="mt-0.5 text-[11px] leading-snug text-slate-700">
            {invoice.customerAddressSnapshot}
          </p>
          {invoice.customerNpwpSnapshot && (
            <p className="erp-num mt-1.5 text-[10px] text-slate-500">
              NPWP: <strong className="text-slate-800">{invoice.customerNpwpSnapshot}</strong>
            </p>
          )}
        </div>

        <div className="col-span-5 border-l border-slate-200 pl-5">
          <p className="text-[9.5px] font-bold uppercase tracking-wider text-slate-400">
            Ringkasan Faktur
          </p>
          <table className="mt-1.5 w-full text-[11px]">
            <tbody>
              <tr>
                <td className="py-0.5 text-slate-500">Tgl. Invoice</td>
                <td className="erp-num py-0.5 text-right font-bold text-slate-900">
                  {formatDateId(invoice.invoiceDate)}
                </td>
              </tr>
              <tr>
                <td className="py-0.5 text-slate-500">Jatuh Tempo</td>
                <td className="erp-num py-0.5 text-right font-bold text-rose-700">
                  {formatDateId(invoice.dueDate)}
                </td>
              </tr>
              {invoice.poNo && (
                <tr>
                  <td className="py-0.5 text-slate-500">No. PO</td>
                  <td className="erp-num py-0.5 text-right font-bold text-slate-900">
                    {invoice.poNo}
                  </td>
                </tr>
              )}
              <tr>
                <td className="py-0.5 text-slate-500">Metode</td>
                <td className="py-0.5 text-right font-semibold text-slate-800">
                  {invoice.paymentMethod}
                </td>
              </tr>
              <tr>
                <td className="py-0.5 text-slate-500">Status</td>
                <td className="py-0.5 text-right">
                  {isPaid ? (
                    <span className="font-extrabold text-emerald-700">LUNAS</span>
                  ) : isVoid ? (
                    <span className="font-extrabold text-slate-500">VOID / BATAL</span>
                  ) : (
                    <span className="font-extrabold text-rose-700">
                      {isPartial ? "CICILAN" : "BELUM LUNAS"}
                      {invoice.isOverdue ? ` (LEWAT ${invoice.daysOverdue} HR)` : ""}
                    </span>
                  )}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      {/* Tabel Item Tagihan */}
      <div className="mt-5">
        <table className="w-full border-collapse text-[11px]">
          <thead>
            <tr className="border-y-2 border-slate-900 bg-slate-100/90 text-slate-900">
              <th className="w-9 px-2.5 py-2 text-center text-[10px] font-bold uppercase tracking-wider">
                No
              </th>
              <th className="px-2.5 py-2 text-left text-[10px] font-bold uppercase tracking-wider">
                Deskripsi Pengiriman / Jenis BBM
              </th>
              <th className="w-24 px-2.5 py-2 text-right text-[10px] font-bold uppercase tracking-wider">
                Volume
              </th>
              <th className="w-28 px-2.5 py-2 text-right text-[10px] font-bold uppercase tracking-wider">
                Harga DPP / L
              </th>
              <th className="w-32 px-2.5 py-2 text-right text-[10px] font-bold uppercase tracking-wider">
                Jumlah (DPP)
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200 border-b-2 border-slate-300">
            {invoice.items.map((item, idx) => (
              <tr key={item.id}>
                <td className="erp-num px-2.5 py-2.5 text-center text-slate-500">
                  {idx + 1}
                </td>
                <td className="px-2.5 py-2.5 font-semibold text-slate-900">
                  {item.descriptionSnapshot}
                </td>
                <td className="erp-num px-2.5 py-2.5 text-right text-slate-800">
                  {formatNumber(item.qtyLiter)} L
                </td>
                <td className="erp-num px-2.5 py-2.5 text-right text-slate-600">
                  {formatRupiah(item.unitPriceDpp)}
                </td>
                <td className="erp-num px-2.5 py-2.5 text-right font-bold text-slate-900">
                  {formatRupiah(item.lineDppAmount)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Panel Bawah 2 Kolom Sejajar: Terbilang & Riwayat (Kiri) | Kalkulasi Total (Kanan) */}
      <div className="mt-5 grid grid-cols-12 items-start gap-5 break-inside-avoid">
        {/* Kiri (7 kolom): Terbilang + Riwayat Pembayaran + Catatan */}
        <div className="col-span-7 space-y-3">
          <div className="rounded-lg border border-slate-200 bg-slate-50/70 px-3.5 py-2.5">
            <p className="text-[9.5px] font-bold uppercase tracking-wider text-slate-500">
              Terbilang
            </p>
            <p className="mt-0.5 text-[11px] font-bold italic leading-snug text-slate-900">
              # {capitalizeWords(invoice.amountInWords)} #
            </p>
          </div>

          {invoice.payments.length > 0 && (
            <div className="rounded-lg border border-slate-200 bg-white px-3.5 py-2.5">
              <p className="text-[9.5px] font-bold uppercase tracking-wider text-slate-500">
                Riwayat Pembayaran Diterima ({invoice.payments.length})
              </p>
              <div className="mt-1.5 divide-y divide-slate-100 text-[10.5px]">
                {invoice.payments.map((p) => (
                  <div key={p.id} className="erp-num flex items-center justify-between gap-2 py-1">
                    <span className="truncate text-slate-600">
                      {formatDateId(p.paymentDate)} · {p.bankName || "Tunai"}
                      {p.referenceNo ? ` (${p.referenceNo})` : ""}
                    </span>
                    <strong className="shrink-0 text-emerald-700">
                      {formatRupiah(p.amount)}
                    </strong>
                  </div>
                ))}
              </div>
            </div>
          )}

          {invoice.notes && (
            <p className="text-[10.5px] text-slate-600">
              <strong className="text-slate-800">Catatan:</strong> {invoice.notes}
            </p>
          )}
        </div>

        {/* Kanan (5 kolom): Ringkasan Keuangan */}
        <div className="col-span-5 overflow-hidden rounded-lg border border-slate-200 bg-white">
          <table className="w-full text-[11px]">
            <tbody className="divide-y divide-slate-100">
              <tr>
                <td className="px-3 py-1.5 text-slate-600">Subtotal (DPP)</td>
                <td className="erp-num px-3 py-1.5 text-right font-semibold text-slate-900">
                  {formatRupiah(invoice.dppAmount)}
                </td>
              </tr>
              <tr>
                <td className="px-3 py-1.5 text-slate-600">PPN ({invoice.ppnRate}%)</td>
                <td className="erp-num px-3 py-1.5 text-right font-semibold text-slate-900">
                  {formatRupiah(invoice.ppnAmount)}
                </td>
              </tr>
              <tr className="bg-slate-900 text-white">
                <td className="px-3 py-2 text-[10.5px] font-bold uppercase tracking-wider">
                  Grand Total
                </td>
                <td className="erp-num px-3 py-2 text-right text-[13px] font-black">
                  {formatRupiah(invoice.totalAmount)}
                </td>
              </tr>
              {hasRemaining && (
                <>
                  <tr>
                    <td className="px-3 py-1.5 text-emerald-700">Telah Dibayar</td>
                    <td className="erp-num px-3 py-1.5 text-right font-bold text-emerald-700">
                      {invoice.paidAmount > 0
                        ? `- ${formatRupiah(invoice.paidAmount)}`
                        : formatRupiah(0)}
                    </td>
                  </tr>
                  <tr className="bg-rose-50/90">
                    <td className="px-3 py-2 text-[10.5px] font-extrabold uppercase tracking-wider text-rose-800">
                      Sisa Tagihan
                    </td>
                    <td className="erp-num px-3 py-2 text-right text-[13px] font-black text-rose-800">
                      {formatRupiah(invoice.remainingAmount)}
                    </td>
                  </tr>
                </>
              )}
              {isPaid && (
                <tr className="bg-emerald-50/90">
                  <td className="px-3 py-1.5 text-[10px] font-extrabold uppercase tracking-wider text-emerald-800">
                    Status Pelunasan
                  </td>
                  <td className="erp-num px-3 py-1.5 text-right text-[11px] font-black text-emerald-800">
                    LUNAS (SISA Rp 0)
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Rekening Pembayaran */}
      <div className="mt-5 break-inside-avoid">
        <PrintBankAccounts
          bankAccounts={bankAccounts}
          title="Pembayaran Mohon Ditransfer Ke Rekening Resmi"
        />
      </div>

      {/* Footer: Ketentuan + Stempel Status + TTD Direktur */}
      <div className="mt-7 flex items-end justify-between gap-4 break-inside-avoid">
        <div className="max-w-[68mm] text-[10px] leading-relaxed text-slate-500">
          <p className="font-bold text-slate-700">Ketentuan Pembayaran:</p>
          <p className="mt-0.5">
            Pembayaran dianggap sah apabila dana telah efektif diterima pada rekening resmi{" "}
            <strong>{company.companyName}</strong>. Mohon kirimkan bukti transfer ke bagian
            Finance kami.
          </p>
        </div>

        {showStatusStamp && (
          <div className="flex shrink-0 items-center justify-center self-center">
            {isPaid ? (
              <div className="-rotate-12 rounded-lg border-[3px] border-emerald-600 px-3.5 py-1 text-center text-emerald-700 opacity-90 select-none">
                <p className="text-[15px] font-black tracking-[0.2em]">LUNAS</p>
                <p className="text-[8px] font-bold uppercase tracking-wider">Terbayar Penuh</p>
              </div>
            ) : isVoid ? (
              <div className="-rotate-12 rounded-lg border-[3px] border-slate-400 px-3.5 py-1 text-center text-slate-500 opacity-85 select-none">
                <p className="text-[15px] font-black tracking-[0.22em]">VOID</p>
                <p className="text-[8px] font-bold uppercase tracking-wider">Dibatalkan</p>
              </div>
            ) : (
              <div className="-rotate-12 rounded-lg border-[3px] border-rose-600 bg-rose-50/30 px-3 py-1 text-center text-rose-700 opacity-95 select-none">
                <p className="text-[13px] font-black tracking-[0.14em] whitespace-nowrap">
                  BELUM LUNAS
                </p>
                <p className="erp-num border-t border-rose-300 pt-0.5 text-[8.5px] font-extrabold whitespace-nowrap">
                  SISA: {formatRupiah(invoice.remainingAmount)}
                </p>
              </div>
            )}
          </div>
        )}

        <PrintDirectorSignature
          company={company}
          topLabel={`${company.city}, ${formatDateId(invoice.invoiceDate)}`}
          showStamp={showSignatureStamp}
        />
      </div>
    </PrintDocumentShell>
  );
}

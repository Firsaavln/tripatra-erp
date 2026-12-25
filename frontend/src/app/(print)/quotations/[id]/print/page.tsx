"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { apiFetch, ApiError } from "@/lib/api";
import { formatDateId, formatNumber, formatRupiah } from "@/lib/format";
import type { QuotationPrintData } from "@/types/quotations";
import {
  PrintBankAccounts,
  PrintDirectorSignature,
  PrintDocumentShell,
  PrintLetterhead,
  PrintLoadingState,
  PrintNotFoundState,
} from "@/components/print/PrintPrimitives";

export default function QuotationPrintPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const id = params.id;

  const [showWatermark, setShowWatermark] = useState(true);
  const [showSignatureStamp, setShowSignatureStamp] = useState(true);

  const { data, isLoading, error } = useQuery({
    queryKey: ["quotation-print", id],
    queryFn: () => apiFetch<QuotationPrintData>(`/quotations/${id}/print`),
    enabled: Boolean(id),
  });

  useEffect(() => {
    if (error instanceof ApiError && error.status === 401) {
      router.replace("/login");
    }
  }, [error, router]);

  useEffect(() => {
    if (data?.quotation.quotationNo) {
      document.title = `SPH ${data.quotation.quotationNo.replaceAll("/", "-")} — ${data.company.companyName}`;
    }
  }, [data]);

  if (isLoading) return <PrintLoadingState label="Menyiapkan Penawaran Harga A4..." />;
  if (!data) {
    return (
      <PrintNotFoundState
        title="Dokumen Penawaran Harga tidak ditemukan."
        backHref="/quotations"
        backLabel="Kembali ke Penawaran Harga"
      />
    );
  }

  const { quotation, company, bankAccounts } = data;

  return (
    <PrintDocumentShell
      backHref="/quotations"
      docLabel="Surat Penawaran Harga (SPH)"
      docNumber={quotation.quotationNo}
      shareFileName={`SPH-${quotation.quotationNo.replaceAll("/", "-")}.pdf`}
      shareTitle={`Penawaran Harga ${quotation.quotationNo} — ${quotation.customerNameSnapshot}`}
      shareText={`Terlampir Surat Penawaran Harga (SPH) ${quotation.quotationNo} untuk ${quotation.customerNameSnapshot} (Perihal: ${quotation.subject}) dari ${company.companyName}.`} 
      showWatermark={showWatermark}
      onToggleWatermark={setShowWatermark}
      showSignatureStamp={showSignatureStamp}
      onToggleSignatureStamp={setShowSignatureStamp}
    >
      <PrintLetterhead
        company={company}
        docTitle="PENAWARAN HARGA"
        docNumber={quotation.quotationNo}
      />

      {/* 2 Kolom: Tujuan Penerima & Metadata Surat */}
      <div className="mt-5 grid grid-cols-12 gap-5 border-b border-slate-200 pb-4">
        <div className="col-span-7">
          <p className="text-[9.5px] font-bold uppercase tracking-wider text-slate-400">
            Kepada Yth.
          </p>
          <p className="mt-1 text-[13px] font-extrabold text-slate-900">
            {quotation.recipientTitleSnapshot} {quotation.customerNameSnapshot}
          </p>
          <p className="mt-0.5 text-[11px] leading-snug text-slate-700">
            {quotation.customerAddressSnapshot || "Di Tempat"}
          </p>
        </div>

        <div className="col-span-5 border-l border-slate-200 pl-5">
          <p className="text-[9.5px] font-bold uppercase tracking-wider text-slate-400">
            Detail Surat
          </p>
          <table className="mt-1.5 w-full text-[11px]">
            <tbody>
              <tr>
                <td className="py-0.5 text-slate-500">Tanggal</td>
                <td className="erp-num py-0.5 text-right font-bold text-slate-900">
                  {formatDateId(quotation.quotationDate)}
                </td>
              </tr>
              {quotation.validUntil && (
                <tr>
                  <td className="py-0.5 text-slate-500">Berlaku s/d</td>
                  <td className="erp-num py-0.5 text-right font-bold text-blue-800">
                    {formatDateId(quotation.validUntil)}
                  </td>
                </tr>
              )}
              <tr>
                <td className="py-0.5 text-slate-500">Perihal</td>
                <td className="py-0.5 text-right font-semibold text-slate-800">
                  {quotation.subject}
                </td>
              </tr>
              <tr>
                <td className="py-0.5 text-slate-500">Area Kirim</td>
                <td className="py-0.5 text-right font-semibold text-slate-800">
                  {quotation.regionNote}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      {/* Pembuka */}
      <div className="mt-4 space-y-1.5 text-justify text-[11.5px] text-slate-800">
        <p>Dengan hormat,</p>
        <p>
          Bersama surat ini kami dari <strong>{company.companyName}</strong> menyampaikan
          penawaran harga bahan bakar minyak (BBM) industri untuk pengiriman{" "}
          <strong>{quotation.regionNote}</strong> dengan rincian sebagai berikut:
        </p>
      </div>

      {/* Tabel Harga */}
      <div className="mt-4">
        <table className="w-full border-collapse text-[11.5px]">
          <thead>
            <tr className="border-y-2 border-slate-900 bg-slate-100/90 text-slate-900">
              <th className="w-10 px-3 py-2 text-center text-[10px] font-bold uppercase tracking-wider">
                No
              </th>
              <th className="px-3 py-2 text-left text-[10px] font-bold uppercase tracking-wider">
                Jenis Produk BBM
              </th>
              <th className="px-3 py-2 text-right text-[10px] font-bold uppercase tracking-wider">
                Harga / Liter
              </th>
              <th className="px-3 py-2 text-center text-[10px] font-bold uppercase tracking-wider">
                Status Pajak
              </th>
              <th className="px-3 py-2 text-center text-[10px] font-bold uppercase tracking-wider">
                Termin
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200 border-b-2 border-slate-300">
            {quotation.items.map((item, idx) => (
              <tr key={item.id}>
                <td className="erp-num px-3 py-3 text-center text-slate-500">
                  {idx + 1}
                </td>
                <td className="px-3 py-3 font-bold text-slate-900">
                  {item.itemNameSnapshot}
                </td>
                <td className="erp-num px-3 py-3 text-right text-[12.5px] font-extrabold text-slate-900">
                  {formatRupiah(item.pricePerLiter)}{" "}
                  <span className="text-[10px] font-normal text-slate-500">/L</span>
                </td>
                <td className="px-3 py-3 text-center text-[11px] text-slate-700">
                  {item.isTaxInclusive
                    ? `Termasuk PPN ${item.ppnRate}%`
                    : `Belum PPN (${item.ppnRate}%)`}
                </td>
                <td className="px-3 py-3 text-center text-[11px] font-bold text-slate-800">
                  {item.paymentTerm === "TEMPO"
                    ? `TEMPO ${item.tempoDays} Hari`
                    : "COD / Tunai"}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Syarat & Ketentuan */}
      <div className="mt-5 rounded-lg border border-slate-200 bg-slate-50/50 p-3.5 text-[11px] text-slate-700">
        <p className="font-bold text-slate-900">Syarat &amp; Ketentuan Pengiriman:</p>
        <ol className="mt-1 list-decimal space-y-0.5 pl-4 leading-snug">
          <li>
            Minimal pemesanan sebesar{" "}
            <strong className="erp-num text-slate-900">
              {formatNumber(quotation.minOrderLiter)} Liter
            </strong>{" "}
            untuk wilayah <strong>{quotation.regionNote}</strong>.
          </li>
          <li>
            Pengiriman dilakukan selambat-lambatnya{" "}
            <strong className="text-slate-900">{quotation.leadTimeDays} hari kerja</strong>{" "}
            setelah Purchase Order (PO) resmi diterima.
          </li>
          {quotation.validUntil && (
            <li>
              Penawaran harga ini berlaku sampai dengan{" "}
              <strong className="erp-num text-slate-900">
                {formatDateId(quotation.validUntil)}
              </strong>
              .
            </li>
          )}
          {quotation.termsNotes && <li>{quotation.termsNotes}</li>}
        </ol>
      </div>

      {/* Rekening Pembayaran */}
      <div className="mt-4 break-inside-avoid">
        <PrintBankAccounts bankAccounts={bankAccounts} />
      </div>

      {/* Penutup & Tanda Tangan */}
      <p className="mt-5 text-justify text-[11.5px] text-slate-800">
        Demikian surat penawaran harga ini kami sampaikan. Atas perhatian dan kerja sama yang
        baik, kami ucapkan terima kasih.
      </p>

      <div className="mt-6 flex justify-end break-inside-avoid">
        <PrintDirectorSignature
          company={company}
          topLabel={`${company.city}, ${formatDateId(quotation.quotationDate)}`}
          showStamp={showSignatureStamp}
        />
      </div>
    </PrintDocumentShell>
  );
}

/* eslint-disable @next/next/no-img-element */
"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, Printer } from "lucide-react";
import { apiFetch, ApiError } from "@/lib/api";
import { formatDateId, formatNumber, formatRupiah } from "@/lib/format";
import type { QuotationPrintData } from "@/types/quotations";
import { Button } from "@/components/ui/button";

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

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-100 text-sm text-slate-500">
        Menyiapkan dokumen cetak A4...
      </div>
    );
  }

  if (!data) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-3 bg-slate-100 p-6 text-center">
        <p className="text-sm font-semibold text-slate-800">
          Dokumen Penawaran Harga tidak ditemukan.
        </p>
        <Link
          href="/quotations"
          className="text-xs font-semibold text-blue-600 hover:underline"
        >
          Kembali ke daftar penawaran
        </Link>
      </div>
    );
  }

  const { quotation, company, bankAccounts } = data;

  return (
    <div className="min-h-screen bg-slate-200/70 py-6 print:min-h-0 print:bg-white print:py-0">
      {/* Toolbar Aksi & Opsi Cetak (otomatis tersembunyi saat print/PDF) */}
      <div className="mx-auto mb-4 flex max-w-[210mm] flex-wrap items-center justify-between gap-3 px-4 print:hidden">
        <Link
          href="/quotations"
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-2xs transition hover:bg-slate-50"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Kembali
        </Link>

        <div className="flex flex-wrap items-center gap-3">
          <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700">
            <input
              type="checkbox"
              checked={showWatermark}
              onChange={(e) => setShowWatermark(e.target.checked)}
              className="h-3.5 w-3.5 rounded accent-slate-900"
            />
            Watermark
          </label>

          <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700">
            <input
              type="checkbox"
              checked={showSignatureStamp}
              onChange={(e) => setShowSignatureStamp(e.target.checked)}
              className="h-3.5 w-3.5 rounded accent-slate-900"
            />
            TTD &amp; Cap
          </label>

          <Button
            onClick={() => window.print()}
            className="h-9 gap-2 rounded-xl bg-slate-900 px-4 text-xs font-semibold text-white shadow-sm hover:bg-slate-800"
          >
            <Printer className="h-4 w-4" />
            Cetak / Simpan PDF (A4)
          </Button>
        </div>
      </div>

      {/* Lembar Kertas A4 Resmi (210mm x 297mm) */}
      <article className="relative mx-auto min-h-[297mm] w-full max-w-[210mm] overflow-hidden bg-white px-8 py-8 text-[12px] leading-relaxed text-slate-900 shadow-lg sm:px-12 sm:py-10 print:min-h-[270mm] print:max-w-none print:overflow-visible print:px-0 print:py-0 print:shadow-none">
        
        {/* WATERMARK TRANSPARAN FULL LOGO DI TENGAH KERTAS */}
        {showWatermark && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 z-0 flex items-center justify-center select-none"
          >
            <img
              src="/images/logo-full.png"
              alt=""
              className="w-[165mm] max-w-[90%] object-contain opacity-[0.085]"
            />
          </div>
        )}
        {/* KONTEN UTAMA SURAT (di atas lapisan watermark) */}
        <div className="relative z-10">
          {/* KOP SURAT PERUSAHAAN */}
          <header className="border-b-[3px] border-double border-slate-900 pb-4">
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-center gap-4">
                <img
                  src="/images/logo-icon.png"
                  alt={company.companyName}
                  className="h-[18mm] w-[18mm] shrink-0 object-contain"
                />
                <div>
                  <h1 className="text-lg font-extrabold tracking-tight text-slate-900">
                    {company.companyName}
                  </h1>
                  {company.tagline && (
                    <p className="text-[11px] font-bold tracking-[0.16em] text-blue-800">
                      {company.tagline}
                    </p>
                  )}
                  <p className="mt-1 max-w-lg text-[11px] text-slate-700">
                    {company.address}
                  </p>
                  <p className="erp-num mt-0.5 text-[10.5px] text-slate-600">
                    Telp: {company.phonePrimary}
                    {company.phoneSecondary ? ` / ${company.phoneSecondary}` : ""}
                    {company.complaintPhone
                      ? `  |  Layanan Pengaduan: ${company.complaintPhone}`
                      : ""}
                  </p>
                </div>
              </div>

              <div className="shrink-0 text-right">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                  NPWP Perusahaan
                </p>
                <p className="erp-num text-[11px] font-bold text-slate-900">
                  {company.npwp}
                </p>
              </div>
            </div>
          </header>

          {/* METADATA SURAT */}
          <div className="mt-6 flex flex-wrap items-start justify-between gap-4">
            <table className="text-[12px]">
              <tbody>
                <tr>
                  <td className="w-20 py-0.5 font-semibold text-slate-700">Nomor</td>
                  <td className="w-4 py-0.5">:</td>
                  <td className="erp-num py-0.5 font-bold text-slate-900">
                    {quotation.quotationNo}
                  </td>
                </tr>
                <tr>
                  <td className="py-0.5 font-semibold text-slate-700">Perihal</td>
                  <td className="py-0.5">:</td>
                  <td className="py-0.5 font-bold text-slate-900">{quotation.subject}</td>
                </tr>
                {quotation.validUntil && (
                  <tr>
                    <td className="py-0.5 font-semibold text-slate-700">Berlaku s/d</td>
                    <td className="py-0.5">:</td>
                    <td className="erp-num py-0.5 text-slate-800">
                      {formatDateId(quotation.validUntil)}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>

            <p className="text-[12px] text-slate-800">
              {company.city},{" "}
              <span className="font-semibold">{formatDateId(quotation.quotationDate)}</span>
            </p>
          </div>

          {/* TUJUAN PENERIMA */}
          <div className="mt-6">
            <p>Kepada Yth,</p>
            <p className="font-bold text-slate-900">
              {quotation.recipientTitleSnapshot} {quotation.customerNameSnapshot}
            </p>
            <p className="max-w-md text-slate-700">
              {quotation.customerAddressSnapshot || "Di Tempat"}
            </p>
          </div>

          {/* PEMBUKA */}
          <div className="mt-5 space-y-2 text-justify">
            <p>Dengan hormat,</p>
            <p>
              Bersama surat ini kami dari <strong>{company.companyName}</strong> menyampaikan
              penawaran harga bahan bakar minyak (BBM) industri untuk pengiriman{" "}
              <strong>{quotation.regionNote}</strong> dengan rincian sebagai berikut:
            </p>
          </div>

          {/* TABEL HARGA */}
          <div className="mt-4 overflow-hidden rounded-lg border border-slate-300 bg-white/85">
            <table className="w-full border-collapse text-[11.5px]">
              <thead>
                <tr className="bg-slate-900 text-white">
                  <th className="w-10 border-r border-slate-700 px-3 py-2 text-center">No</th>
                  <th className="border-r border-slate-700 px-3 py-2 text-left">
                    Jenis Produk BBM
                  </th>
                  <th className="border-r border-slate-700 px-3 py-2 text-right">
                    Harga / Liter
                  </th>
                  <th className="border-r border-slate-700 px-3 py-2 text-center">
                    Status Pajak
                  </th>
                  <th className="px-3 py-2 text-center">Pembayaran</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {quotation.items.map((item, idx) => (
                  <tr key={item.id}>
                    <td className="erp-num border-r border-slate-200 px-3 py-2.5 text-center">
                      {idx + 1}
                    </td>
                    <td className="border-r border-slate-200 px-3 py-2.5 font-bold text-slate-900">
                      {item.itemNameSnapshot}
                    </td>
                    <td className="erp-num border-r border-slate-200 px-3 py-2.5 text-right font-bold text-slate-900">
                      {formatRupiah(item.pricePerLiter)} / Liter
                    </td>
                    <td className="border-r border-slate-200 px-3 py-2.5 text-center text-slate-700">
                      {item.isTaxInclusive
                        ? `Termasuk PPN ${item.ppnRate}%`
                        : `Belum PPN (${item.ppnRate}%)`}
                    </td>
                    <td className="px-3 py-2.5 text-center font-semibold text-slate-800">
                      {item.paymentTerm === "TEMPO"
                        ? `TEMPO ${item.tempoDays} Hari`
                        : "COD / Tunai"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* SYARAT & KETENTUAN */}
          <div className="mt-5 space-y-1.5">
            <p className="font-bold text-slate-900">Syarat &amp; Ketentuan Pengiriman:</p>
            <ol className="list-decimal space-y-1 pl-5 text-[11.5px] text-slate-800">
              <li>
                Minimal pemesanan sebesar{" "}
                <strong className="erp-num">
                  {formatNumber(quotation.minOrderLiter)} Liter
                </strong>{" "}
                untuk wilayah <strong>{quotation.regionNote}</strong>.
              </li>
              <li>
                Pengiriman dilakukan selambat-lambatnya{" "}
                <strong>{quotation.leadTimeDays} hari kerja</strong> setelah Purchase Order
                (PO) resmi kami terima.
              </li>
              {quotation.validUntil && (
                <li>
                  Penawaran harga ini berlaku sampai dengan{" "}
                  <strong>{formatDateId(quotation.validUntil)}</strong>.
                </li>
              )}
              {quotation.termsNotes && <li>{quotation.termsNotes}</li>}
            </ol>
          </div>

          {/* REKENING PEMBAYARAN */}
          {bankAccounts.length > 0 && (
            <div className="mt-5 rounded-lg border border-slate-200 bg-slate-50/75 p-3.5">
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-700">
                Rekening Pembayaran Resmi:
              </p>
              <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
                {bankAccounts.map((bank) => (
                  <div
                    key={bank.id}
                    className="rounded-md border border-slate-200 bg-white/95 px-3 py-2 text-[11px]"
                  >
                    <p className="font-bold text-slate-900">{bank.bankName}</p>
                    <p className="erp-num font-bold text-blue-800">{bank.accountNumber}</p>
                    <p className="text-[10.5px] text-slate-600">a.n. {bank.accountHolder}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* PENUTUP & BLOK TANDA TANGAN + CAP PERUSAHAAN */}
          <p className="mt-5 text-justify">
            Demikian surat penawaran harga ini kami sampaikan. Atas perhatian dan kerja sama
            yang baik, kami ucapkan terima kasih.
          </p>

          <div className="mt-7 flex justify-end break-inside-avoid">
            <div className="w-[66mm] text-center">
              <p className="text-[11.5px] text-slate-700">Hormat kami,</p>
              <p className="font-bold text-slate-900">{company.companyName}</p>

              {/* Ruang TTD + Cap Proporsional (ukuran asli stempel ~54mm) */}
              <div className="relative flex h-[25mm] items-center justify-center">
                {showSignatureStamp && (
                  <img
                    src="/images/stamp-signature.png"
                    alt="Tanda tangan dan cap resmi PT. Tripatra Energi Sanjaya"
                    className="pointer-events-none h-auto max-h-[24mm] w-[54mm] object-contain mix-blend-multiply select-none"
                  />
                )}
              </div>

              <p className="relative z-10 font-bold underline decoration-slate-900 underline-offset-4">
                {company.directorName}
              </p>
              <p className="mt-0.5 text-[11px] font-semibold tracking-wider text-slate-600">
                {company.directorTitle}
              </p>
            </div>
          </div>
        </div>
      </article>
    </div>
  );
}

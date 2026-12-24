/* eslint-disable @next/next/no-img-element */
"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, Printer } from "lucide-react";
import { apiFetch, ApiError } from "@/lib/api";
import { formatDateId, formatNumber, formatRupiah } from "@/lib/format";
import type { InvoicePrintData } from "@/types/invoices";
import { Button } from "@/components/ui/button";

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

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-100 text-sm text-slate-500">
        Menyiapkan Faktur / Invoice A4...
      </div>
    );
  }

  if (!data) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-3 bg-slate-100 p-6 text-center">
        <p className="text-sm font-semibold text-slate-800">
          Dokumen Invoice tidak ditemukan.
        </p>
        <Link
          href="/invoices"
          className="text-xs font-semibold text-blue-600 hover:underline"
        >
          Kembali ke daftar Invoice
        </Link>
      </div>
    );
  }

  const { invoice, company, bankAccounts } = data;
  const isPaid = invoice.paymentStatus === "paid";
  const isVoid = invoice.paymentStatus === "void";
  const hasRemaining = !isVoid && invoice.remainingAmount > 0;
  const isPartial = hasRemaining && invoice.paidAmount > 0;

  return (
    <div className="min-h-screen bg-slate-200/70 py-6 print:min-h-0 print:bg-white print:py-0">
      {/* Toolbar Cetak */}
      <div className="mx-auto mb-4 flex max-w-[210mm] flex-wrap items-center justify-between gap-3 px-4 print:hidden">
        <Link
          href="/invoices"
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-2xs transition hover:bg-slate-50"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Kembali
        </Link>

        <div className="flex flex-wrap items-center gap-2.5">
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
              checked={showStatusStamp}
              onChange={(e) => setShowStatusStamp(e.target.checked)}
              className="h-3.5 w-3.5 rounded accent-slate-900"
            />
            Cap Status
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

      {/* Lembar Kertas A4 Resmi */}
      <article className="relative mx-auto min-h-[297mm] w-full max-w-[210mm] overflow-hidden bg-white px-8 py-8 text-[12px] leading-relaxed text-slate-900 shadow-lg sm:px-12 sm:py-10 print:min-h-[270mm] print:max-w-none print:overflow-visible print:px-0 print:py-0 print:shadow-none">
        {/* WATERMARK FULL LOGO TRANSPARAN */}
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

        {/* KONTEN UTAMA */}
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
                  </p>
                </div>
              </div>

              <div className="shrink-0 text-right">
                <h2 className="text-xl font-black tracking-[0.14em] text-slate-900">
                  INVOICE
                </h2>
                <p className="erp-num text-xs font-bold text-blue-800">
                  {invoice.invoiceNo}
                </p>
                <p className="erp-num mt-1 text-[10.5px] text-slate-600">
                  NPWP: <strong className="text-slate-900">{company.npwp}</strong>
                </p>
              </div>
            </div>
          </header>

          {/* 2 KOLOM INFO: TERTAGIH & METADATA FAKTUR */}
          <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                Ditagihkan Kepada (Bill To)
              </p>
              <p className="mt-1 text-sm font-extrabold text-slate-900">
                {invoice.customerNameSnapshot}
              </p>
              <p className="mt-1 text-[11px] leading-snug text-slate-700">
                {invoice.customerAddressSnapshot}
              </p>
              {invoice.customerNpwpSnapshot && (
                <p className="erp-num mt-2 border-t border-slate-200/80 pt-1.5 text-[10.5px] text-slate-600">
                  NPWP:{" "}
                  <strong className="text-slate-900">{invoice.customerNpwpSnapshot}</strong>
                </p>
              )}
            </div>

            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                Informasi Faktur &amp; Pembayaran
              </p>
              <table className="mt-1.5 w-full text-[11.5px]">
                <tbody>
                  <tr>
                    <td className="w-28 py-0.5 text-slate-600">Tgl. Invoice</td>
                    <td className="w-3 py-0.5">:</td>
                    <td className="erp-num py-0.5 font-bold text-slate-900">
                      {formatDateId(invoice.invoiceDate)}
                    </td>
                  </tr>
                  <tr>
                    <td className="py-0.5 text-slate-600">Jatuh Tempo</td>
                    <td className="py-0.5">:</td>
                    <td className="erp-num py-0.5 font-bold text-rose-700">
                      {formatDateId(invoice.dueDate)}
                    </td>
                  </tr>
                  {invoice.poNo && (
                    <tr>
                      <td className="py-0.5 text-slate-600">No. PO</td>
                      <td className="py-0.5">:</td>
                      <td className="erp-num py-0.5 font-bold text-slate-900">
                        {invoice.poNo}
                      </td>
                    </tr>
                  )}
                  <tr>
                    <td className="py-0.5 text-slate-600">Pembayaran</td>
                    <td className="py-0.5">:</td>
                    <td className="py-0.5 font-semibold text-slate-900">
                      {invoice.paymentMethod}
                    </td>
                  </tr>
                  <tr>
                    <td className="py-0.5 text-slate-600">Status</td>
                    <td className="py-0.5">:</td>
                    <td className="py-0.5">
                      {isPaid ? (
                        <span className="font-extrabold text-emerald-700">LUNAS</span>
                      ) : isVoid ? (
                        <span className="font-extrabold text-slate-500">VOID / BATAL</span>
                      ) : (
                        <span className="font-extrabold text-rose-700">
                          BELUM LUNAS{isPartial ? " (CICILAN)" : ""}
                        </span>
                      )}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          {/* TABEL RINCIAN BARANG & TOTAL PAJAK */}
          <div className="mt-5 overflow-hidden rounded-lg border border-slate-300 bg-white/85">
            <table className="w-full border-collapse text-[11.5px]">
              <thead>
                <tr className="bg-slate-900 text-white">
                  <th className="w-10 border-r border-slate-700 px-3 py-2 text-center">
                    No
                  </th>
                  <th className="border-r border-slate-700 px-3 py-2 text-left">
                    Deskripsi Pengiriman / Jenis BBM
                  </th>
                  <th className="w-24 border-r border-slate-700 px-3 py-2 text-right">
                    Volume
                  </th>
                  <th className="w-32 border-r border-slate-700 px-3 py-2 text-right">
                    Harga DPP / L
                  </th>
                  <th className="w-36 px-3 py-2 text-right">Jumlah (DPP)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {invoice.items.map((item, idx) => (
                  <tr key={item.id}>
                    <td className="erp-num border-r border-slate-200 px-3 py-2.5 text-center">
                      {idx + 1}
                    </td>
                    <td className="border-r border-slate-200 px-3 py-2.5 font-semibold text-slate-900">
                      {item.descriptionSnapshot}
                    </td>
                    <td className="erp-num border-r border-slate-200 px-3 py-2.5 text-right">
                      {formatNumber(item.qtyLiter)} L
                    </td>
                    <td className="erp-num border-r border-slate-200 px-3 py-2.5 text-right text-slate-700">
                      {formatRupiah(item.unitPriceDpp)}
                    </td>
                    <td className="erp-num px-3 py-2.5 text-right font-bold text-slate-900">
                      {formatRupiah(item.lineDppAmount)}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot className="border-t-2 border-slate-300 bg-slate-50/90">
                <tr>
                  <td
                    colSpan={4}
                    className="border-r border-slate-200 px-3 py-1.5 text-right font-semibold text-slate-700"
                  >
                    Subtotal / Dasar Pengenaan Pajak (DPP)
                  </td>
                  <td className="erp-num px-3 py-1.5 text-right font-bold text-slate-900">
                    {formatRupiah(invoice.dppAmount)}
                  </td>
                </tr>
                <tr className="border-t border-slate-200">
                  <td
                    colSpan={4}
                    className="border-r border-slate-200 px-3 py-1.5 text-right font-semibold text-slate-700"
                  >
                    PPN ({invoice.ppnRate}%)
                  </td>
                  <td className="erp-num px-3 py-1.5 text-right font-bold text-slate-900">
                    {formatRupiah(invoice.ppnAmount)}
                  </td>
                </tr>
                <tr className="border-t-2 border-slate-900 bg-slate-900 text-white">
                  <td
                    colSpan={4}
                    className="border-r border-slate-700 px-3 py-2 text-right text-xs font-extrabold uppercase tracking-wider"
                  >
                    Grand Total Tagihan
                  </td>
                  <td className="erp-num px-3 py-2 text-right text-sm font-black">
                    {formatRupiah(invoice.totalAmount)}
                  </td>
                </tr>

                {/* RINCIAN PEMBAYARAN & SISA TAGIHAN (jika masih ada sisa) */}
                {hasRemaining && (
                  <>
                    <tr className="border-t border-slate-200 bg-white">
                      <td
                        colSpan={4}
                        className="border-r border-slate-200 px-3 py-1.5 text-right font-semibold text-emerald-700"
                      >
                        Telah Dibayar ({invoice.payments.length} transaksi)
                      </td>
                      <td className="erp-num px-3 py-1.5 text-right font-bold text-emerald-700">
                        {invoice.paidAmount > 0
                          ? `- ${formatRupiah(invoice.paidAmount)}`
                          : formatRupiah(0)}
                      </td>
                    </tr>
                    <tr className="border-t-2 border-rose-300 bg-rose-50/90">
                      <td
                        colSpan={4}
                        className="border-r border-rose-200 px-3 py-2 text-right text-xs font-extrabold uppercase tracking-wider text-rose-800"
                      >
                        Sisa Tagihan (Masih Harus Dibayar)
                      </td>
                      <td className="erp-num px-3 py-2 text-right text-sm font-black text-rose-800">
                        {formatRupiah(invoice.remainingAmount)}
                      </td>
                    </tr>
                  </>
                )}

                {isPaid && (
                  <tr className="border-t border-emerald-200 bg-emerald-50/90">
                    <td
                      colSpan={4}
                      className="border-r border-emerald-200 px-3 py-1.5 text-right text-xs font-extrabold uppercase tracking-wider text-emerald-800"
                    >
                      Status Pelunasan (Terbayar Penuh)
                    </td>
                    <td className="erp-num px-3 py-1.5 text-right text-xs font-black text-emerald-800">
                      SISA Rp 0 (LUNAS)
                    </td>
                  </tr>
                )}
              </tfoot>
            </table>
          </div>

          {/* KOTAK TERBILANG OTOMATIS */}
          <div className="mt-4 rounded-xl border border-blue-200/90 bg-blue-50/55 px-4 py-2.5">
            <p className="text-[10px] font-bold uppercase tracking-wider text-blue-800">
              Terbilang Total Tagihan:
            </p>
            <p className="mt-0.5 text-[12px] font-bold italic text-slate-900">
              # {capitalizeWords(invoice.amountInWords)} #
            </p>
          </div>

          {/* KETERANGAN MASIH SISA TAGIHAN (khusus status Belum Lunas / Cicilan) */}
          {hasRemaining && (
            <div className="mt-3.5 rounded-xl border border-rose-300/90 bg-rose-50/65 px-4 py-3 text-[11px] text-rose-950">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-extrabold uppercase tracking-wider text-rose-800">
                  Keterangan Pembayaran: Tagihan Belum Lunas
                </p>
                {invoice.isOverdue && (
                  <span className="erp-num rounded bg-rose-700 px-2 py-0.5 text-[9.5px] font-bold uppercase tracking-wider text-white">
                    Lewat Jatuh Tempo {invoice.daysOverdue} Hari
                  </span>
                )}
              </div>

              <p className="mt-1 leading-relaxed text-slate-800">
                {isPartial ? (
                  <>
                    Dari total tagihan sebesar{" "}
                    <strong className="erp-num text-slate-900">
                      {formatRupiah(invoice.totalAmount)}
                    </strong>
                    , telah diterima pembayaran sebagian sebesar{" "}
                    <strong className="erp-num text-emerald-700">
                      {formatRupiah(invoice.paidAmount)}
                    </strong>
                    .{" "}
                    <strong className="text-rose-800">
                      Masih terdapat sisa tagihan sebesar{" "}
                      <span className="erp-num underline decoration-rose-400 underline-offset-2">
                        {formatRupiah(invoice.remainingAmount)}
                      </span>
                    </strong>{" "}
                    yang mohon dilunasi paling lambat tanggal{" "}
                    <strong className="erp-num text-slate-900">
                      {formatDateId(invoice.dueDate)}
                    </strong>
                    .
                  </>
                ) : (
                  <>
                    Tagihan ini belum menerima pembayaran.{" "}
                    <strong className="text-rose-800">
                      Masih terdapat sisa tagihan penuh sebesar{" "}
                      <span className="erp-num underline decoration-rose-400 underline-offset-2">
                        {formatRupiah(invoice.remainingAmount)}
                      </span>
                    </strong>{" "}
                    dengan batas jatuh tempo tanggal{" "}
                    <strong className="erp-num text-slate-900">
                      {formatDateId(invoice.dueDate)}
                    </strong>
                    .
                  </>
                )}
              </p>

              {/* Ringkasan Cicilan Masuk jika sudah pernah dibayar sebagian */}
              {invoice.payments.length > 0 && (
                <div className="mt-2 border-t border-rose-200/80 pt-2">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-slate-600">
                    Rincian Pembayaran Masuk Sebelumnya:
                  </p>
                  <ul className="mt-1 space-y-0.5 text-[10.5px] text-slate-700">
                    {invoice.payments.map((p) => (
                      <li key={p.id} className="erp-num flex justify-between gap-3">
                        <span>
                          &bull; {formatDateId(p.paymentDate)}
                          {p.bankName ? ` (${p.bankName})` : " (Tunai)"}
                          {p.referenceNo ? ` · Ref: ${p.referenceNo}` : ""}
                        </span>
                        <strong className="text-emerald-700">
                          {formatRupiah(p.amount)}
                        </strong>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}

          {/* REKENING PEMBAYARAN RESMI */}
          {bankAccounts.length > 0 && (
            <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50/75 p-3.5">
              <p className="text-[10.5px] font-bold uppercase tracking-wider text-slate-700">
                Pembayaran Mohon Ditransfer Ke Rekening Resmi:
              </p>
              <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
                {bankAccounts.map((bank) => (
                  <div
                    key={bank.id}
                    className="rounded-md border border-slate-200 bg-white/95 px-3 py-2 text-[11px]"
                  >
                    <p className="font-bold text-slate-900">{bank.bankName}</p>
                    <p className="erp-num font-bold text-blue-800">{bank.accountNumber}</p>
                    <p className="text-[10px] text-slate-600">a.n. {bank.accountHolder}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {invoice.notes && (
            <p className="mt-3 text-[11px] text-slate-600">
              <strong className="text-slate-800">Catatan:</strong> {invoice.notes}
            </p>
          )}

          {/* BLOK KETENTUAN, CAP STATUS (BELUM LUNAS / LUNAS / VOID) & TANDA TANGAN */}
          <div className="mt-7 flex flex-wrap items-end justify-between gap-4 break-inside-avoid">
            <div className="max-w-[66mm] text-[10.5px] text-slate-500">
              <p className="font-semibold text-slate-700">Ketentuan Pembayaran:</p>
              <p className="mt-0.5">
                Pembayaran dianggap sah apabila dana telah efektif diterima di rekening resmi{" "}
                <strong>{company.companyName}</strong>. Mohon kirimkan bukti transfer ke
                bagian Finance kami.
              </p>
            </div>

            {/* CAP STATUS OTOMATIS (tidak pernah menimpa angka tabel) */}
            {showStatusStamp && (
              <div className="flex shrink-0 items-center justify-center self-center px-1">
                {isPaid ? (
                  <div className="-rotate-12 rounded-xl border-[3.5px] border-emerald-600 px-4 py-1.5 text-center text-emerald-700 opacity-90 select-none">
                    <p className="text-lg font-black tracking-[0.2em]">LUNAS</p>
                    <p className="text-[8.5px] font-bold uppercase tracking-wider">
                      Terbayar Penuh
                    </p>
                  </div>
                ) : isVoid ? (
                  <div className="-rotate-12 rounded-xl border-[3.5px] border-slate-500 px-4 py-1.5 text-center text-slate-600 opacity-85 select-none">
                    <p className="text-lg font-black tracking-[0.22em]">VOID</p>
                    <p className="text-[8.5px] font-bold uppercase tracking-wider">
                      Dibatalkan
                    </p>
                  </div>
                ) : (
                  <div className="-rotate-12 rounded-xl border-[3.5px] border-rose-600 bg-rose-50/35 px-3.5 py-1.5 text-center text-rose-700 opacity-95 select-none">
                    <p className="text-base font-black tracking-[0.14em] whitespace-nowrap">
                      BELUM LUNAS
                    </p>
                    <p className="erp-num border-t border-rose-300/90 pt-0.5 text-[9px] font-extrabold tracking-wide whitespace-nowrap">
                      SISA: {formatRupiah(invoice.remainingAmount)}
                    </p>
                  </div>
                )}
              </div>
            )}

            <div className="w-[62mm] text-center">
              <p className="text-[11px] text-slate-700">
                {company.city}, {formatDateId(invoice.invoiceDate)}
              </p>
              <p className="font-bold text-slate-900">{company.companyName}</p>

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
              <p className="mt-0.5 text-[10.5px] font-semibold tracking-wider text-slate-600">
                {company.directorTitle}
              </p>
            </div>
          </div>
        </div>
      </article>
    </div>
  );
}

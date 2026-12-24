/* eslint-disable @next/next/no-img-element */
"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, Printer } from "lucide-react";
import { apiFetch, ApiError } from "@/lib/api";
import { formatDateId, formatNumber } from "@/lib/format";
import type { DeliveryOrderPrintData } from "@/types/delivery-orders";
import { Button } from "@/components/ui/button";

export default function DeliveryOrderPrintPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const id = params.id;

  const [showWatermark, setShowWatermark] = useState(true);
  const [showSignatureStamp, setShowSignatureStamp] = useState(true);

  const { data, isLoading, error } = useQuery({
    queryKey: ["do-print", id],
    queryFn: () => apiFetch<DeliveryOrderPrintData>(`/delivery-orders/${id}/print`),
    enabled: Boolean(id),
  });

  useEffect(() => {
    if (error instanceof ApiError && error.status === 401) {
      router.replace("/login");
    }
  }, [error, router]);

  useEffect(() => {
    if (data?.deliveryOrder.doNo) {
      document.title = `DO ${data.deliveryOrder.doNo.replaceAll("/", "-")} — ${data.company.companyName}`;
    }
  }, [data]);

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-100 text-sm text-slate-500">
        Menyiapkan Surat Jalan A4...
      </div>
    );
  }

  if (!data) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-3 bg-slate-100 p-6 text-center">
        <p className="text-sm font-semibold text-slate-800">
          Dokumen Delivery Order tidak ditemukan.
        </p>
        <Link
          href="/delivery-orders"
          className="text-xs font-semibold text-blue-600 hover:underline"
        >
          Kembali ke daftar Delivery Order
        </Link>
      </div>
    );
  }

  const { deliveryOrder: item, company } = data;
  const isTempo = item.paymentType === "TEMPO";

  const theme = isTempo
    ? {
        borderHeader: "border-rose-800",
        bannerBg: "bg-rose-700 text-white",
        badgeText: "LEMBAR MERAH — TEMPO / KREDIT",
        tableHeader: "bg-rose-800 text-white",
        tableHeaderBorder: "border-rose-600",
        boxBorder: "border-rose-200 bg-rose-50/40",
        accentText: "text-rose-800",
        frameRing: "ring-2 ring-rose-700/20 print:ring-0",
      }
    : {
        borderHeader: "border-slate-900",
        bannerBg: "bg-slate-900 text-white",
        badgeText: "LEMBAR PUTIH — TUNAI / COD",
        tableHeader: "bg-slate-900 text-white",
        tableHeaderBorder: "border-slate-700",
        boxBorder: "border-slate-200 bg-slate-50/70",
        accentText: "text-blue-800",
        frameRing: "",
      };

  return (
    <div className="min-h-screen bg-slate-200/70 py-6 print:min-h-0 print:bg-white print:py-0">
      {/* Toolbar Cetak */}
      <div className="mx-auto mb-4 flex max-w-[210mm] flex-wrap items-center justify-between gap-3 px-4 print:hidden">
        <Link
          href="/delivery-orders"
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

      {/* Lembar Kertas A4 Resmi */}
      <article
        className={`relative mx-auto min-h-[297mm] w-full max-w-[210mm] overflow-hidden bg-white px-8 py-8 text-[12px] leading-relaxed text-slate-900 shadow-lg sm:px-12 sm:py-10 print:min-h-[270mm] print:max-w-none print:overflow-visible print:px-0 print:py-0 print:shadow-none ${theme.frameRing}`}
      >
        {isTempo && (
          <div className="mb-4 h-1.5 w-full rounded-full bg-rose-700 print:mb-3" />
        )}

        {/* WATERMARK FULL LOGO TRANSPARAN DI TENGAH KERTAS */}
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
          <header className={`border-b-[3px] border-double pb-4 ${theme.borderHeader}`}>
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
                    <p
                      className={`text-[11px] font-bold tracking-[0.16em] ${theme.accentText}`}
                    >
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
                      ? `  |  Pengaduan: ${company.complaintPhone}`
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

          {/* JUDUL DOKUMEN & PENANDA LEMBAR */}
          <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-extrabold tracking-[0.08em] text-slate-900">
                SURAT JALAN / DELIVERY ORDER (DO)
              </h2>
              <p className="erp-num text-xs font-bold text-slate-700">No: {item.doNo}</p>
            </div>
            <span
              className={`rounded-lg px-3.5 py-1.5 text-[11px] font-extrabold tracking-wider ${theme.bannerBg}`}
            >
              {theme.badgeText}
            </span>
          </div>

          {/* 2 KOLOM INFO: PENERIMA & OPERASIONAL ARMADA */}
          <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className={`rounded-xl border p-3.5 ${theme.boxBorder}`}>
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                Dikirim Kepada (Customer)
              </p>
              <p className="mt-1 text-sm font-extrabold text-slate-900">
                {item.customerNameSnapshot}
              </p>
              <p className="mt-1 text-[11px] leading-snug text-slate-700">
                {item.customerAddressSnapshot}
              </p>
              {(item.customerNpwpSnapshot || item.poNo || item.quotationNo) && (
                <div className="mt-2.5 space-y-0.5 border-t border-slate-200/80 pt-2 text-[10.5px] text-slate-600">
                  {item.customerNpwpSnapshot && (
                    <p>
                      NPWP:{" "}
                      <strong className="erp-num text-slate-900">
                        {item.customerNpwpSnapshot}
                      </strong>
                    </p>
                  )}
                  <div className="flex flex-wrap gap-x-4 gap-y-0.5">
                    {item.poNo && (
                      <span>
                        No. PO:{" "}
                        <strong className="erp-num text-slate-900">{item.poNo}</strong>
                      </span>
                    )}
                    {item.quotationNo && (
                      <span>
                        Ref. SPH:{" "}
                        <strong className="erp-num text-slate-900">
                          {item.quotationNo}
                        </strong>
                      </span>
                    )}
                  </div>
                </div>
              )}
            </div>

            <div className={`rounded-xl border p-3.5 ${theme.boxBorder}`}>
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                Detail Pengiriman, Armada &amp; Segel
              </p>
              <table className="mt-1.5 w-full text-[11.5px]">
                <tbody>
                  <tr>
                    <td className="w-28 py-0.5 text-slate-600">Tanggal Kirim</td>
                    <td className="w-3 py-0.5">:</td>
                    <td className="erp-num py-0.5 font-bold text-slate-900">
                      {formatDateId(item.sentDate)}
                    </td>
                  </tr>
                  <tr>
                    <td className="py-0.5 text-slate-600">No. Polisi</td>
                    <td className="py-0.5">:</td>
                    <td className="erp-num py-0.5 font-bold text-slate-900">
                      {item.plateNumberSnapshot} ({item.vehicleTypeSnapshot})
                    </td>
                  </tr>
                  <tr>
                    <td className="py-0.5 text-slate-600">Pengemudi</td>
                    <td className="py-0.5">:</td>
                    <td className="py-0.5 font-bold text-slate-900">
                      {item.driverNameSnapshot}
                    </td>
                  </tr>
                  <tr>
                    <td className="py-0.5 text-slate-600">Tinggi Tera</td>
                    <td className="py-0.5">:</td>
                    <td className="erp-num py-0.5 font-bold text-slate-900">
                      {item.tankHeight || "—"}
                    </td>
                  </tr>
                  <tr>
                    <td className="py-0.5 text-slate-600">Segel Atas / Bawah</td>
                    <td className="py-0.5">:</td>
                    <td className="erp-num py-0.5 font-bold text-slate-900">
                      {item.topSeal || "—"} / {item.bottomSeal || "—"}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          {/* TABEL MUATAN BBM */}
          <div className="mt-5 overflow-hidden rounded-lg border border-slate-300 bg-white/85">
            <table className="w-full border-collapse text-[12px]">
              <thead>
                <tr className={theme.tableHeader}>
                  <th
                    className={`w-10 border-r px-3 py-2.5 text-center ${theme.tableHeaderBorder}`}
                  >
                    No
                  </th>
                  <th
                    className={`border-r px-3 py-2.5 text-left ${theme.tableHeaderBorder}`}
                  >
                    Jenis Bahan Bakar Minyak (BBM)
                  </th>
                  <th
                    className={`w-36 border-r px-3 py-2.5 text-right ${theme.tableHeaderBorder}`}
                  >
                    Volume Muatan
                  </th>
                  <th className="w-48 px-3 py-2.5 text-left">Keterangan / Tera</th>
                </tr>
              </thead>
              <tbody>
                <tr className="border-t border-slate-200">
                  <td className="erp-num border-r border-slate-200 px-3 py-4 text-center font-semibold">
                    1
                  </td>
                  <td className="border-r border-slate-200 px-3 py-4">
                    <p className="font-extrabold text-slate-900">
                      {item.fuelTypeSnapshot}
                    </p>
                    <p className="mt-0.5 text-[11px] text-slate-600">
                      Pengiriman curah via {item.vehicleTypeSnapshot.toLowerCase()} bersegel
                      resmi
                    </p>
                  </td>
                  <td className="erp-num border-r border-slate-200 px-3 py-4 text-right text-sm font-extrabold text-slate-900">
                    {formatNumber(item.qtyLiter)} LITER
                  </td>
                  <td className="px-3 py-4 text-[11px] text-slate-700">
                    {item.notes || "Kondisi segel atas & bawah utuh sesuai tera tangki"}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          {/* SOP PENERIMAAN BBM */}
          <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50/75 p-3.5 text-[11px] text-slate-700">
            <p className="font-bold text-slate-900">Catatan Penting Penerimaan BBM:</p>
            <ol className="mt-1 list-decimal space-y-0.5 pl-4">
              <li>
                Harap periksa keutuhan <strong>Segel Atas &amp; Segel Bawah</strong> serta
                ketinggian tera tangki bersama pengemudi{" "}
                <strong>sebelum proses pembongkaran dilakukan</strong>.
              </li>
              <li>
                Klaim kekurangan volume atau kualitas setelah segel dibuka dan BBM selesai
                dibongkar ke tangki penerima tidak dapat diproses.
              </li>
              <li>
                Surat Jalan yang telah ditandatangani &amp; dicap penerima merupakan bukti
                serah terima yang sah untuk dasar penagihan{" "}
                <strong>({isTempo ? "Faktur Tempo" : "Pelunasan Tunai"})</strong>.
              </li>
            </ol>
          </div>

          {/* 3 KOLOM TANDA TANGAN RESMI */}
          <div className="mt-9 grid grid-cols-3 gap-6 text-center break-inside-avoid">
            {/* Kolom 1: Penerima / Customer */}
            <div className="flex flex-col justify-between">
              <div>
                <p className="text-[11px] text-slate-600">Diterima dengan baik oleh,</p>
                <p className="font-bold text-slate-900">Penerima / Customer</p>
              </div>
              <div className="h-[26mm]" />
              <div>
                {item.receiverName ? (
                  <p className="font-bold underline decoration-slate-900 underline-offset-4">
                    {item.receiverName}
                  </p>
                ) : (
                  <div className="mx-auto w-40 border-b border-slate-800" />
                )}
                <p className="mt-1 text-[10px] text-slate-500">
                  {item.receivedDate
                    ? `Diterima tgl ${formatDateId(item.receivedDate)}`
                    : "Nama Jelas, Cap & Tgl Terima"}
                </p>
              </div>
            </div>

            {/* Kolom 2: Pengemudi / Supir */}
            <div className="flex flex-col justify-between">
              <div>
                <p className="text-[11px] text-slate-600">Diantar oleh,</p>
                <p className="font-bold text-slate-900">Pengemudi Armada</p>
              </div>
              <div className="h-[26mm]" />
              <div>
                <p className="font-bold underline decoration-slate-900 underline-offset-4">
                  {item.driverNameSnapshot}
                </p>
                <p className="erp-num mt-0.5 text-[10px] font-semibold text-slate-500">
                  {item.plateNumberSnapshot}
                </p>
              </div>
            </div>

            {/* Kolom 3: Pengirim / PT. Tripatra + Cap & TTD */}
            <div className="flex flex-col justify-between">
              <div>
                <p className="text-[11px] text-slate-600">
                  {company.city}, {formatDateId(item.sentDate)}
                </p>
                <p className="font-bold text-slate-900">{company.companyName}</p>
              </div>

              <div className="relative flex h-[26mm] items-center justify-center">
                {showSignatureStamp && (
                  <img
                    src="/images/stamp-signature.png"
                    alt="Tanda tangan dan cap resmi PT. Tripatra Energi Sanjaya"
                    className="pointer-events-none h-auto max-h-[24mm] w-[52mm] object-contain mix-blend-multiply select-none"
                  />
                )}
              </div>

              <div>
                <p className="relative z-10 font-bold underline decoration-slate-900 underline-offset-4">
                  {company.directorName}
                </p>
                <p className="mt-0.5 text-[10px] font-semibold tracking-wider text-slate-600">
                  {company.directorTitle}
                </p>
              </div>
            </div>
          </div>
        </div>
      </article>
    </div>
  );
}

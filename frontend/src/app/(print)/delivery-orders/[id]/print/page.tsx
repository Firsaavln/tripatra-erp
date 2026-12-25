"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { apiFetch, ApiError } from "@/lib/api";
import { formatDateId, formatNumber } from "@/lib/format";
import type { DeliveryOrderPrintData } from "@/types/delivery-orders";
import {
  PrintDirectorSignature,
  PrintDocumentShell,
  PrintLetterhead,
  PrintLoadingState,
  PrintNotFoundState,
} from "@/components/print/PrintPrimitives";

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

  if (isLoading) return <PrintLoadingState label="Menyiapkan Surat Jalan A4..." />;
  if (!data) {
    return (
      <PrintNotFoundState
        title="Dokumen Delivery Order tidak ditemukan."
        backHref="/delivery-orders"
        backLabel="Kembali ke Delivery Order"
      />
    );
  }

  const { deliveryOrder: item, company } = data;
  const isTempo = item.paymentType === "TEMPO";

  return (
    <PrintDocumentShell
      backHref="/delivery-orders"
      docLabel={isTempo ? "Delivery Order · Lembar Merah (Tempo)" : "Delivery Order · Lembar Putih (Tunai)"}
      docNumber={item.doNo}
      shareFileName={`DO-${item.doNo.replaceAll("/", "-")}.pdf`}
      shareTitle={`Delivery Order ${item.doNo} — ${item.customerNameSnapshot}`}
      shareText={`Terlampir Surat Jalan (Delivery Order) ${item.doNo} untuk ${item.customerNameSnapshot} (${formatNumber(item.qtyLiter)} L ${item.fuelTypeSnapshot}, Armada ${item.plateNumberSnapshot}) dari ${company.companyName}.`} 
      accent={isTempo ? "rose" : "slate"}
      showWatermark={showWatermark}
      onToggleWatermark={setShowWatermark}
      showSignatureStamp={showSignatureStamp}
      onToggleSignatureStamp={setShowSignatureStamp}
    >
      <PrintLetterhead
        company={company}
        docTitle="DELIVERY ORDER"
        docNumber={item.doNo}
        accent={isTempo ? "rose" : "slate"}
        docSubtitle={
          <span
            className={`inline-block rounded px-2.5 py-0.5 text-[9.5px] font-extrabold uppercase tracking-wider ${
              isTempo
                ? "bg-rose-50 text-rose-800 ring-1 ring-inset ring-rose-300"
                : "bg-slate-100 text-slate-800 ring-1 ring-inset ring-slate-300"
            }`}
          >
            {isTempo ? "LEMBAR MERAH — TEMPO / KREDIT" : "LEMBAR PUTIH — TUNAI / COD"}
          </span>
        }
      />

      {/* 2 Kolom Informasi: Customer & Detail Pengiriman */}
      <div className="mt-5 grid grid-cols-12 gap-5 border-b border-slate-200 pb-4">
        <div className="col-span-7">
          <p className="text-[9.5px] font-bold uppercase tracking-wider text-slate-400">
            Dikirim Kepada (Customer / Lokasi Bongkar)
          </p>
          <p className="mt-1 text-[13px] font-extrabold text-slate-900">
            {item.customerNameSnapshot}
          </p>
          <p className="mt-0.5 text-[11px] leading-snug text-slate-700">
            {item.customerAddressSnapshot}
          </p>
          {(item.customerNpwpSnapshot || item.poNo || item.quotationNo) && (
            <div className="mt-2 flex flex-wrap gap-x-4 gap-y-0.5 text-[10px] text-slate-500">
              {item.customerNpwpSnapshot && (
                <span>
                  NPWP: <strong className="erp-num text-slate-800">{item.customerNpwpSnapshot}</strong>
                </span>
              )}
              {item.poNo && (
                <span>
                  No. PO: <strong className="erp-num text-slate-800">{item.poNo}</strong>
                </span>
              )}
              {item.quotationNo && (
                <span>
                  Ref. SPH: <strong className="erp-num text-slate-800">{item.quotationNo}</strong>
                </span>
              )}
            </div>
          )}
        </div>

        <div className="col-span-5 border-l border-slate-200 pl-5">
          <p className="text-[9.5px] font-bold uppercase tracking-wider text-slate-400">
            Informasi Pengiriman
          </p>
          <table className="mt-1.5 w-full text-[11px]">
            <tbody>
              <tr>
                <td className="w-24 py-0.5 text-slate-500">Tanggal Kirim</td>
                <td className="erp-num py-0.5 text-right font-bold text-slate-900">
                  {formatDateId(item.sentDate)}
                </td>
              </tr>
              <tr>
                <td className="py-0.5 text-slate-500">No. Polisi</td>
                <td className="erp-num py-0.5 text-right font-bold text-slate-900">
                  {item.plateNumberSnapshot}
                </td>
              </tr>
              <tr>
                <td className="py-0.5 text-slate-500">Armada</td>
                <td className="py-0.5 text-right font-semibold text-slate-800">
                  {item.vehicleTypeSnapshot}
                </td>
              </tr>
              <tr>
                <td className="py-0.5 text-slate-500">Pengemudi</td>
                <td className="py-0.5 text-right font-bold text-slate-900">
                  {item.driverNameSnapshot}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      {/* Strip Verifikasi Lapangan: Tera & Segel */}
      <div
        className={`mt-4 grid grid-cols-3 divide-x rounded-lg border ${
          isTempo
            ? "divide-rose-200 border-rose-200 bg-rose-50/40"
            : "divide-slate-200 border-slate-200 bg-slate-50/70"
        }`}
      >
        <div className="px-3.5 py-2.5">
          <p className="text-[9px] font-bold uppercase tracking-wider text-slate-500">
            Tinggi Tera Tangki (T2)
          </p>
          <p className="erp-num mt-0.5 text-[12.5px] font-extrabold text-slate-900">
            {item.tankHeight || "—"}
          </p>
        </div>
        <div className="px-3.5 py-2.5">
          <p className="text-[9px] font-bold uppercase tracking-wider text-slate-500">
            Nomor Segel Atas
          </p>
          <p className="erp-num mt-0.5 text-[12.5px] font-extrabold text-slate-900">
            {item.topSeal || "—"}
          </p>
        </div>
        <div className="px-3.5 py-2.5">
          <p className="text-[9px] font-bold uppercase tracking-wider text-slate-500">
            Nomor Segel Bawah
          </p>
          <p className="erp-num mt-0.5 text-[12.5px] font-extrabold text-slate-900">
            {item.bottomSeal || "—"}
          </p>
        </div>
      </div>

      {/* Tabel Muatan BBM */}
      <div className="mt-5">
        <table className="w-full border-collapse text-[11.5px]">
          <thead>
            <tr
              className={`border-y-2 ${
                isTempo
                  ? "border-rose-800 bg-rose-50/80 text-rose-950"
                  : "border-slate-900 bg-slate-100/90 text-slate-900"
              }`}
            >
              <th className="w-10 px-3 py-2 text-center text-[10px] font-bold uppercase tracking-wider">
                No
              </th>
              <th className="px-3 py-2 text-left text-[10px] font-bold uppercase tracking-wider">
                Jenis Bahan Bakar Minyak (BBM)
              </th>
              <th className="w-36 px-3 py-2 text-right text-[10px] font-bold uppercase tracking-wider">
                Volume Muatan
              </th>
              <th className="w-48 px-3 py-2 text-left text-[10px] font-bold uppercase tracking-wider">
                Keterangan
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200 border-b-2 border-slate-300">
            <tr>
              <td className="erp-num px-3 py-4 text-center font-semibold text-slate-600">
                1
              </td>
              <td className="px-3 py-4">
                <p className="text-[12.5px] font-extrabold text-slate-900">
                  {item.fuelTypeSnapshot}
                </p>
                <p className="mt-0.5 text-[10.5px] text-slate-500">
                  Pengiriman curah via {item.vehicleTypeSnapshot.toLowerCase()} bersegel resmi
                </p>
              </td>
              <td className="erp-num px-3 py-4 text-right text-[14px] font-black text-slate-900">
                {formatNumber(item.qtyLiter)} L
              </td>
              <td className="px-3 py-4 text-[10.5px] text-slate-700">
                {item.notes || "Segel atas & bawah utuh sesuai hasil tera tangki"}
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      {/* SOP Penerimaan & Kolom Jam Bongkar */}
      <div className="mt-5 grid grid-cols-12 gap-4">
        <div className="col-span-8 rounded-lg border border-slate-200 bg-slate-50/50 p-3 text-[10.5px] text-slate-600">
          <p className="font-bold text-slate-800">Ketentuan Serah Terima BBM:</p>
          <ol className="mt-1 list-decimal space-y-0.5 pl-4 leading-snug">
            <li>
              Periksa keutuhan <strong>Segel Atas &amp; Bawah</strong> serta ketinggian tera (T2)
              bersama pengemudi <strong>sebelum pembongkaran dimulai</strong>.
            </li>
            <li>
              Klaim kekurangan volume/kualitas setelah segel dibuka dan BBM selesai dibongkar
              tidak dapat diproses.
            </li>
            <li>
              Surat Jalan bertanda tangan &amp; cap penerima merupakan bukti sah penagihan{" "}
              <strong>({isTempo ? "Faktur Tempo" : "Pelunasan Tunai"})</strong>.
            </li>
          </ol>
        </div>

        <div className="col-span-4 rounded-lg border border-slate-200 bg-white p-3 text-[10.5px]">
          <p className="font-bold text-slate-800">Catatan Waktu Bongkar:</p>
          <div className="mt-2 space-y-2 text-slate-600">
            <div className="flex items-center justify-between border-b border-dashed border-slate-300 pb-1">
              <span>Jam Tiba</span>
              <span className="erp-num text-slate-400">____ : ____ WIB</span>
            </div>
            <div className="flex items-center justify-between border-b border-dashed border-slate-300 pb-1">
              <span>Mulai Bongkar</span>
              <span className="erp-num text-slate-400">____ : ____ WIB</span>
            </div>
            <div className="flex items-center justify-between border-b border-dashed border-slate-300 pb-1">
              <span>Selesai</span>
              <span className="erp-num text-slate-400">____ : ____ WIB</span>
            </div>
          </div>
        </div>
      </div>

      {/* 3 Kolom Tanda Tangan Resmi */}
      <div className="mt-9 grid grid-cols-3 gap-6 text-center break-inside-avoid">
        <div className="flex flex-col justify-between">
          <div>
            <p className="text-[10.5px] text-slate-600">Diterima dengan baik oleh,</p>
            <p className="text-[11px] font-bold text-slate-900">Penerima / Customer</p>
          </div>
          <div className="h-[23mm]" />
          <div>
            {item.receiverName ? (
              <p className="text-[11px] font-bold underline decoration-slate-800 underline-offset-4">
                {item.receiverName}
              </p>
            ) : (
              <div className="mx-auto w-36 border-b border-slate-800" />
            )}
            <p className="mt-1 text-[9.5px] text-slate-500">
              {item.receivedDate
                ? `Diterima tgl ${formatDateId(item.receivedDate)}`
                : "Nama Jelas, Cap & Tanggal"}
            </p>
          </div>
        </div>

        <div className="flex flex-col justify-between">
          <div>
            <p className="text-[10.5px] text-slate-600">Diantar oleh,</p>
            <p className="text-[11px] font-bold text-slate-900">Pengemudi Armada</p>
          </div>
          <div className="h-[23mm]" />
          <div>
            <p className="text-[11px] font-bold underline decoration-slate-800 underline-offset-4">
              {item.driverNameSnapshot}
            </p>
            <p className="erp-num mt-0.5 text-[9.5px] font-semibold text-slate-500">
              {item.plateNumberSnapshot}
            </p>
          </div>
        </div>

        <div className="flex justify-center">
          <PrintDirectorSignature
            company={company}
            topLabel={`${company.city}, ${formatDateId(item.sentDate)}`}
            showStamp={showSignatureStamp}
          />
        </div>
      </div>
    </PrintDocumentShell>
  );
}

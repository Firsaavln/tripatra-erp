export function sanitizePdfFileName(prefix: string, docNumber: string): string {
  const cleanPrefix = prefix
    .trim()
    .replace(/[^a-zA-Z0-9_-]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
  const cleanNumber = docNumber
    .trim()
    .replace(/[\/\\:*?"<>|\s]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
  const base = [cleanPrefix, cleanNumber].filter(Boolean).join("-") || "dokumen-tripatra";
  return base.toLowerCase().endsWith(".pdf") ? base : `${base}.pdf`;
}

async function waitForAssets(element: HTMLElement): Promise<void> {
  if (typeof document !== "undefined" && "fonts" in document) {
    try {
      await document.fonts.ready;
    } catch {
      // Abaikan jika browser membatasi akses FontFaceSet
    }
  }

  const images = Array.from(element.querySelectorAll("img"));
  await Promise.all(
    images.map(
      (img) =>
        new Promise<void>((resolve) => {
          if (img.complete && img.naturalWidth > 0) {
            resolve();
            return;
          }
          const done = () => resolve();
          img.addEventListener("load", done, { once: true });
          img.addEventListener("error", done, { once: true });
          setTimeout(done, 2500);
        })
    )
  );
}

export async function generateElementPdfFile(
  element: HTMLElement,
  fileName: string
): Promise<File> {
  await waitForAssets(element);

  const [{ toCanvas }, { jsPDF }] = await Promise.all([
    import("html-to-image"),
    import("jspdf"),
  ]);

  const targetWidth = element.scrollWidth || element.offsetWidth;
  const targetHeight = element.scrollHeight || element.offsetHeight;

  const canvas = await toCanvas(element, {
    pixelRatio: 2,
    backgroundColor: "#ffffff",
    cacheBust: false,
    width: targetWidth,
    height: targetHeight,
    style: {
      margin: "0",
      boxShadow: "none",
      borderRadius: "0",
    },
  });

  const imgData = canvas.toDataURL("image/jpeg", 0.94);
  const pdf = new jsPDF({
    orientation: "portrait",
    unit: "mm",
    format: "a4",
    compress: true,
  });

  const pageWidthMm = 210;
  const pageHeightMm = 297;
  const renderedHeightMm = (canvas.height * pageWidthMm) / canvas.width;

  if (renderedHeightMm <= pageHeightMm + 2) {
    // 1 halaman A4 penuh tanpa halaman kosong tambahan
    pdf.addImage(
      imgData,
      "JPEG",
      0,
      0,
      pageWidthMm,
      Math.min(pageHeightMm, renderedHeightMm),
      undefined,
      "FAST"
    );
  } else {
    // Otomatis pecah rapi ke beberapa halaman A4 untuk dokumen panjang
    let remainingMm = renderedHeightMm;
    let yOffsetMm = 0;

    pdf.addImage(imgData, "JPEG", 0, yOffsetMm, pageWidthMm, renderedHeightMm, undefined, "FAST");
    remainingMm -= pageHeightMm;

    while (remainingMm > 1.5) {
      yOffsetMm -= pageHeightMm;
      pdf.addPage();
      pdf.addImage(imgData, "JPEG", 0, yOffsetMm, pageWidthMm, renderedHeightMm, undefined, "FAST");
      remainingMm -= pageHeightMm;
    }
  }

  const blob = pdf.output("blob");
  const finalName = fileName.toLowerCase().endsWith(".pdf") ? fileName : `${fileName}.pdf`;
  return new File([blob], finalName, { type: "application/pdf" });
}

export function canNativeSharePdfFile(file?: File): boolean {
  if (typeof navigator === "undefined" || typeof navigator.share !== "function") {
    return false;
  }
  if (typeof navigator.canShare !== "function") {
    return false;
  }
  try {
    const probe =
      file ?? new File(["%PDF-1.4"], "dokumen.pdf", { type: "application/pdf" });
    return navigator.canShare({ files: [probe] });
  } catch {
    return false;
  }
}

export function triggerPdfDownload(file: File): void {
  const url = URL.createObjectURL(file);
  const link = document.createElement("a");
  link.href = url;
  link.download = file.name;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

export type NativeShareResult =
  | "shared"
  | "cancelled"
  | "gesture-expired"
  | "unsupported";

export async function sharePdfNative(
  file: File,
  title: string,
  text: string
): Promise<NativeShareResult> {
  if (!canNativeSharePdfFile(file)) {
    return "unsupported";
  }
  try {
    await navigator.share({
      files: [file],
      title,
      text,
    });
    return "shared";
  } catch (err) {
    if (err instanceof DOMException) {
      if (err.name === "AbortError") return "cancelled";
      if (err.name === "NotAllowedError") return "gesture-expired";
    }
    return "unsupported";
  }
}

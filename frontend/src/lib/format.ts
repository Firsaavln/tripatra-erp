const rupiahFmt = new Intl.NumberFormat("id-ID", {
  style: "currency",
  currency: "IDR",
  maximumFractionDigits: 0,
});

const numberFmt = new Intl.NumberFormat("id-ID", {
  maximumFractionDigits: 2,
});

const dateShortFmt = new Intl.DateTimeFormat("id-ID", {
  day: "2-digit",
  month: "short",
  year: "numeric",
});

const dateLongFmt = new Intl.DateTimeFormat("id-ID", {
  day: "2-digit",
  month: "long",
  year: "numeric",
});

function parseLocalDate(input: string | Date | null | undefined): Date | null {
  if (!input) return null;

  if (input instanceof Date) {
    return Number.isNaN(input.getTime()) ? null : input;
  }

  const trimmed = input.trim();
  if (!trimmed) return null;

  // Tangani YYYY-MM-DD (atau prefix dari ISO timestamp) secara lokal agar tidak bergeser hari akibat UTC
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(trimmed);
  if (match) {
    const year = Number(match[1]);
    const month = Number(match[2]);
    const day = Number(match[3]);
    const localDate = new Date(year, month - 1, day);
    return Number.isNaN(localDate.getTime()) ? null : localDate;
  }

  const fallback = new Date(trimmed);
  return Number.isNaN(fallback.getTime()) ? null : fallback;
}

export function formatRupiah(value: number | null | undefined): string {
  return rupiahFmt.format(value ?? 0);
}

export function formatNumber(value: number | null | undefined): string {
  return numberFmt.format(value ?? 0);
}

export function formatLiter(value: number | null | undefined): string {
  return `${numberFmt.format(value ?? 0)} L`;
}

export function formatDateId(
  isoDate: string | Date | null | undefined
): string {
  const parsed = parseLocalDate(isoDate);
  if (!parsed) return typeof isoDate === "string" && isoDate.trim() ? isoDate : "—";
  return dateShortFmt.format(parsed);
}

export function formatDateLongId(
  isoDate: string | Date | null | undefined
): string {
  const parsed = parseLocalDate(isoDate);
  if (!parsed) return typeof isoDate === "string" && isoDate.trim() ? isoDate : "—";
  return dateLongFmt.format(parsed);
}

export function formatMonthLong(yyyyMm: string): string {
  const [year, month] = yyyyMm.split("-").map(Number);
  if (!year || !month) return yyyyMm;
  return new Intl.DateTimeFormat("id-ID", {
    month: "long",
    year: "numeric",
  }).format(new Date(year, month - 1, 1));
}

export function formatTodayId(): string {
  return dateShortFmt.format(new Date());
}

export function getCompanyInitials(name: string): string {
  const cleaned = name.replace(/^(PT\.?|CV\.?)\s*/i, "").trim();
  const parts = cleaned.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return cleaned.slice(0, 2).toUpperCase() || "TR";
}

export function formatDateId(isoDate: string | null | undefined): string {
  if (!isoDate) return "—";
  const [y, m, d] = isoDate.slice(0, 10).split("-").map(Number);
  if (!y || !m || !d) return isoDate;
  return new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(new Date(y, m - 1, d));
}

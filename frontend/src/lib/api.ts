function resolveApiBase(): string {
  const raw = (
    process.env.NEXT_PUBLIC_API_URL ??
    process.env.NEXT_PUBLIC_API_BASE_URL ??
    "/api"
  ).replace(/\/+$/, "");

  if (!raw) return "/api";
  return raw.endsWith("/api") ? raw : `${raw}/api`;
}

export const API_BASE_URL = resolveApiBase();

export class ApiError extends Error {
  status: number;
  details?: unknown;

  constructor(status: number, message: string, details?: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.details = details;
  }
}

function buildUrl(path: string): string {
  return `${API_BASE_URL}${path.startsWith("/") ? path : `/${path}`}`;
}

async function extractErrorMessage(
  res: Response,
  fallback: string
): Promise<{ message: string; details?: unknown }> {
  try {
    const body = (await res.json()) as {
      message?: string;
      title?: string;
      detail?: string;
      errors?: Record<string, string[]>;
    };

    if (body.message) return { message: body.message, details: body };
    if (body.detail) return { message: body.detail, details: body };

    if (body.errors) {
      const firstErr = Object.values(body.errors).flat()[0];
      if (firstErr) return { message: firstErr, details: body };
    }

    if (body.title) return { message: body.title, details: body };
  } catch {
    // Abaikan jika respons error bukan JSON
  }
  return { message: fallback };
}

export async function apiFetch<T>(
  path: string,
  init: RequestInit = {}
): Promise<T> {
  const headers = new Headers(init.headers);
  const hasBody = init.body !== undefined && init.body !== null;

  if (hasBody && !(init.body instanceof FormData) && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  const res = await fetch(buildUrl(path), {
    ...init,
    headers,
    credentials: "include",
  });

  if (!res.ok) {
    const { message, details } = await extractErrorMessage(
      res,
      `Permintaan gagal (HTTP ${res.status}).`
    );
    throw new ApiError(res.status, message, details);
  }

  if (res.status === 204) {
    return undefined as T;
  }

  const text = await res.text();
  if (!text) {
    return undefined as T;
  }

  return JSON.parse(text) as T;
}

export async function apiDownloadFile(
  path: string,
  fallbackFileName: string
): Promise<void> {
  const res = await fetch(buildUrl(path), {
    method: "GET",
    credentials: "include",
  });

  if (!res.ok) {
    const { message, details } = await extractErrorMessage(
      res,
      "Gagal mengunduh file laporan."
    );
    throw new ApiError(res.status, message, details);
  }

  const blob = await res.blob();
  const disposition = res.headers.get("Content-Disposition") ?? "";
  const match = disposition.match(/filename\*?=(?:UTF-8''|")?([^";\n]+)/i);
  const fileName = match?.[1]
    ? decodeURIComponent(match[1].replaceAll('"', "").trim())
    : fallbackFileName;

  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

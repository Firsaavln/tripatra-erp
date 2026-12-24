const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:5080/api";

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    message: string,
    public readonly details?: unknown
  ) {
    super(message);
    this.name = "ApiError";
  }
}

export async function apiFetch<T>(path: string, init: RequestInit = {}): Promise<T> {
  const response = await fetch(`${API_BASE}${path}`, {
    ...init,
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
      ...init.headers,
    },
  });

  if (!response.ok) {
    let payload: { message?: string; title?: string; detail?: string } | null = null;
    try {
      payload = await response.json();
    } catch {
      payload = null;
    }

    const message =
      payload?.message ??
      payload?.detail ??
      payload?.title ??
      (response.status === 429
        ? "Terlalu banyak percobaan. Silakan tunggu 1 menit."
        : "Permintaan gagal diproses oleh server.");

    throw new ApiError(response.status, message, payload);
  }

  if (response.status === 204) {
    return undefined as T;
  }

  return response.json() as Promise<T>;
}

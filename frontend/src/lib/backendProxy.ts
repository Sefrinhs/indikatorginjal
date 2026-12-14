import { NextResponse } from "next/server";

/**
 * Server-only backend URL for Next.js API Route Handlers.
 * Intentionally separate from NEXT_PUBLIC_API_URL to prevent recursive self-calls.
 */
export function getBackendBaseUrl(): string {
  const raw = process.env.BACKEND_API_URL || "http://127.0.0.1:8000";
  return raw.trim().replace(/\/+$/, "");
}

export function getBackendTimeoutMs(): number {
  const raw = Number(process.env.BACKEND_TIMEOUT_MS);
  if (Number.isFinite(raw) && raw >= 5000) {
    return Math.min(raw, 240000);
  }
  return 75000;
}

export async function proxyToBackend(
  path: string,
  init?: RequestInit
): Promise<NextResponse> {
  const baseUrl = getBackendBaseUrl();
  const backendUrl = `${baseUrl}${path}`;
  const isProd = process.env.NODE_ENV === "production";

  try {
    const res = await fetch(backendUrl, {
      ...init,
      cache: "no-store",
      signal: init?.signal ?? AbortSignal.timeout(getBackendTimeoutMs()),
    });

    const contentType = res.headers.get("content-type") || "";
    if (!contentType.includes("application/json")) {
      const text = await res.text().catch(() => "");
      console.error(
        `[proxyToBackend] Non-JSON HTTP ${res.status} from ${backendUrl}: ${text.slice(0, 120)}`
      );
      return NextResponse.json(
        {
          detail: isProd
            ? `Layanan inferensi mengembalikan respons tidak valid (HTTP ${res.status}). Silakan coba beberapa saat lagi.`
            : `Upstream backend at ${baseUrl} returned non-JSON HTTP ${res.status}. Pastikan server FastAPI aktif pada alamat tersebut.`,
        },
        { status: res.ok ? 502 : res.status >= 400 ? res.status : 502 }
      );
    }

    const data: unknown = await res.json();
    return NextResponse.json(data, { status: res.status });
  } catch (error: unknown) {
    const isTimeout =
      error instanceof Error &&
      (error.name === "TimeoutError" || error.name === "AbortError");
    const message =
      error instanceof Error
        ? error.message
        : "Failed to connect to FastAPI backend";
    if (!message.includes("During prerendering")) {
      console.error(`[proxyToBackend] Failed to reach ${backendUrl}: ${message}`);
    }
    return NextResponse.json(
      {
        detail: isProd
          ? isTimeout
            ? "Layanan inferensi backend sedang memproses atau baru bangun dari mode tidur. Silakan coba kirim ulang beberapa detik lagi."
            : "Layanan inferensi backend sedang tidak tersedia. Silakan coba lagi nanti."
          : `Tidak dapat terhubung ke FastAPI backend (${baseUrl}): ${message}`,
      },
      { status: isTimeout ? 504 : 502 }
    );
  }
}

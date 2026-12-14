import type {
  AboutPayload,
  FeatureMeta,
  ModelKey,
  PatientPayload,
  PerformancePayload,
  PredictionResponse,
  PresetProfile,
  ShapPayload,
} from "./types";

/**
 * Empty string routes client requests to same-origin Next.js `/api/*` proxies
 * (which forward to server-only `BACKEND_API_URL`). Set `NEXT_PUBLIC_API_URL`
 * only when targeting an external backend directly from the browser.
 */
export const API_BASE = (process.env.NEXT_PUBLIC_API_URL ?? "")
  .trim()
  .replace(/\/+$/, "");

const STORAGE_KEY = "nephroai_last_prediction_v1";
const PREDICTION_EVENT = "nephroai-prediction-updated";

let cachedRawPrediction: string | null = null;
let cachedParsedPrediction: PredictionResponse | null = null;

async function fetchJson<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(init?.headers || {}),
    },
    cache: "no-store",
  });
  if (!res.ok) {
    let message = `Kesalahan layanan API (HTTP ${res.status})`;
    try {
      const err = (await res.json()) as { detail?: unknown; message?: unknown };
      if (typeof err?.message === "string" && err.message.trim()) {
        message = err.message;
      } else if (typeof err?.detail === "string" && err.detail.trim()) {
        message = err.detail;
      } else if (Array.isArray(err?.detail)) {
        const readable = err.detail
          .slice(0, 3)
          .map((item) => {
            if (item && typeof item === "object" && "loc" in item) {
              const loc = Array.isArray((item as { loc?: unknown }).loc)
                ? (item as { loc: unknown[] }).loc
                : [];
              const field = String(loc[loc.length - 1] ?? "input");
              const msg = String((item as { msg?: unknown }).msg ?? "tidak valid");
              return `Kolom '${field}': ${msg}`;
            }
            return String(item);
          })
          .join("; ");
        if (readable) message = readable;
      }
    } catch {
      // ignore json parse error
    }
    throw new Error(message);
  }
  return res.json() as Promise<T>;
}

export function getHealth() {
  return fetchJson<{
    status: string;
    models_loaded: string[];
    dataset_samples: number;
    test_samples: number;
  }>("/api/health");
}

export function getMetadata() {
  return fetchJson<{
    features: FeatureMeta[];
    presets: PresetProfile[];
    dataset: {
      name: string;
      total_samples: number;
      n_features: number;
    };
  }>("/api/metadata");
}

export function runPrediction(payload: PatientPayload) {
  return fetchJson<PredictionResponse>("/api/predict", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function getPerformance() {
  return fetchJson<PerformancePayload>("/api/performance");
}

export function getShap(model: ModelKey) {
  return fetchJson<ShapPayload>(`/api/shap?model=${encodeURIComponent(model)}`);
}

export function getAbout() {
  return fetchJson<AboutPayload>("/api/about");
}

export function saveLatestPrediction(result: PredictionResponse) {
  if (typeof window === "undefined") return;
  try {
    const serialized = JSON.stringify(result);
    sessionStorage.setItem(STORAGE_KEY, serialized);
    cachedRawPrediction = serialized;
    cachedParsedPrediction = result;
    window.dispatchEvent(new Event(PREDICTION_EVENT));
  } catch {
    // ignore storage quota
  }
}

export function loadLatestPrediction(): PredictionResponse | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    if (!raw) {
      cachedRawPrediction = null;
      cachedParsedPrediction = null;
      return null;
    }
    if (raw === cachedRawPrediction && cachedParsedPrediction) {
      return cachedParsedPrediction;
    }
    const parsed = JSON.parse(raw) as PredictionResponse;
    cachedRawPrediction = raw;
    cachedParsedPrediction = parsed;
    return parsed;
  } catch {
    return null;
  }
}

export function subscribeLatestPrediction(callback: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  const handler = () => callback();
  window.addEventListener("storage", handler);
  window.addEventListener(PREDICTION_EVENT, handler);
  return () => {
    window.removeEventListener("storage", handler);
    window.removeEventListener(PREDICTION_EVENT, handler);
  };
}

export function getLatestPredictionServerSnapshot(): PredictionResponse | null {
  return null;
}

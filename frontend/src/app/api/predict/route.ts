import { NextResponse } from "next/server";
import { proxyToBackend } from "@/lib/backendProxy";
import type { PatientPayload } from "@/lib/types";

export async function POST(req: Request) {
  let payload: unknown;
  try {
    payload = await req.json();
  } catch {
    return NextResponse.json(
      { detail: "Format data permintaan (JSON) tidak valid." },
      { status: 400 }
    );
  }

  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    return NextResponse.json(
      { detail: "Data permintaan harus berupa objek JSON 16 variabel." },
      { status: 400 }
    );
  }

  return proxyToBackend("/api/predict", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload as PatientPayload),
  });
}

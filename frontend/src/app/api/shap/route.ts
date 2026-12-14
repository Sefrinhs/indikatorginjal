import { NextResponse } from "next/server";
import { proxyToBackend } from "@/lib/backendProxy";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const model = url.searchParams.get("model");
  if (!model) {
    return NextResponse.json(
      { detail: "Parameter nama model wajib disertakan." },
      { status: 400 }
    );
  }
  return proxyToBackend(`/api/shap?model=${encodeURIComponent(model)}`);
}

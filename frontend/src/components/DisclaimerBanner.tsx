"use client";

import { AlertTriangle, ShieldCheck } from "lucide-react";

export default function DisclaimerBanner({ compact = false }: { compact?: boolean }) {
  return (
    <div
      className={`glass-panel rounded-2xl border-sky-300/80 ${
        compact ? "px-5 py-4" : "px-6 py-5"
      }`}
    >
      <div className="flex items-start gap-3.5">
        <div className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-amber-300/80 bg-amber-50/90 text-amber-700">
          <AlertTriangle className="h-5 w-5" />
        </div>
        <div className="space-y-1 text-sm leading-relaxed text-slate-700">
          <div className="flex flex-wrap items-center gap-2 font-bold text-slate-900">
            <span>Catatan Penting Medis &amp; Ilmiah</span>
            <span className="inline-flex items-center gap-1 rounded-full border border-sky-200 bg-white/80 px-2.5 py-0.5 text-xs font-semibold text-[#0284c7]">
              <ShieldCheck className="h-3.5 w-3.5" />
              Bukan Diagnosis Medis
            </span>
          </div>
          <p className="text-slate-700">
            Hasil sistem merupakan <strong className="text-slate-900">indikator gangguan ginjal</strong> berbasis
            model ML pada data NHANES 2021–2023 dan <strong className="text-slate-900">bukan merupakan diagnosis medis</strong>.
            Skor probabilitas belum dikalibrasi (bukan peluang penyakit klinis), nilai SHAP bukan bukti sebab-akibat,
            serta tidak menggantikan uji eGFR/ACR laboratorium maupun konsultasi dokter.
          </p>
        </div>
      </div>
    </div>
  );
}

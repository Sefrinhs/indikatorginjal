"use client";

import Link from "next/link";
import { useState, useSyncExternalStore } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  Activity,
  AlertCircle,
  ArrowLeft,
  BrainCircuit,
  CheckCircle2,
  Loader2,
  RotateCcw,
  ShieldAlert,
  Sparkles,
} from "lucide-react";
import {
  getLatestPredictionServerSnapshot,
  getMetadata,
  loadLatestPrediction,
  runPrediction,
  saveLatestPrediction,
  subscribeLatestPrediction,
} from "@/lib/api";
import type { ModelKey } from "@/lib/types";
import ShapWaterfallChart from "@/components/ShapWaterfallChart";
import DisclaimerBanner from "@/components/DisclaimerBanner";

const MODEL_COLORS: Record<ModelKey, string> = {
  logistic_regression: "#0284c7",
  random_forest: "#0d9488",
  xgboost: "#2563eb",
};

function RadialGauge({
  value,
  color,
  label,
}: {
  value: number;
  color: string;
  label: string;
}) {
  const radius = 44;
  const circ = 2 * Math.PI * radius;
  const offset = circ * (1 - Math.min(1, Math.max(0, value)));

  return (
    <div className="relative flex h-32 w-32 items-center justify-center">
      <svg className="h-32 w-32 -rotate-90" viewBox="0 0 108 108">
        <circle
          cx="54"
          cy="54"
          r={radius}
          fill="none"
          stroke="#e2e8f0"
          strokeWidth="10"
        />
        <circle
          cx="54"
          cy="54"
          r={radius}
          fill="none"
          stroke={color}
          strokeWidth="10"
          strokeLinecap="round"
          strokeDasharray={circ}
          strokeDashoffset={offset}
          style={{
            transition: "stroke-dashoffset 0.75s cubic-bezier(0.22,1,0.36,1)",
          }}
        />
      </svg>
      <div className="absolute flex flex-col items-center text-center">
        <span className="font-mono text-xl font-bold text-slate-900">
          {(value * 100).toFixed(1)}%
        </span>
        <span className="text-xs font-mono font-semibold uppercase tracking-wider text-slate-600">
          {label}
        </span>
      </div>
    </div>
  );
}

export default function ResultPage() {
  const result = useSyncExternalStore(
    subscribeLatestPrediction,
    loadLatestPrediction,
    getLatestPredictionServerSnapshot
  );
  const [selectedModel, setSelectedModel] = useState<ModelKey>("xgboost");
  const [loadingSample, setLoadingSample] = useState(false);
  const [sampleError, setSampleError] = useState<string | null>(null);

  const handleLoadSample = async () => {
    setLoadingSample(true);
    setSampleError(null);
    try {
      const meta = await getMetadata();
      const highPreset = meta.presets[meta.presets.length - 1];
      if (!highPreset) {
        throw new Error("Preset NHANES tidak tersedia dari backend.");
      }
      const pred = await runPrediction(highPreset.values);
      saveLatestPrediction(pred);
    } catch (err: unknown) {
      setSampleError(
        err instanceof Error
          ? err.message
          : "Gagal mengambil atau menjalankan sampel NHANES."
      );
    } finally {
      setLoadingSample(false);
    }
  };

  if (!result) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-16 sm:px-6">
        <div className="glass-panel rounded-3xl p-8 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-sky-200 bg-white/80 text-[#0284c7]">
            <Activity className="h-7 w-7" />
          </div>
          <h1 className="mt-5 text-2xl font-bold text-slate-900">
            Belum Ada Hasil Klasifikasi Aktif
          </h1>
          <p className="mx-auto mt-3 max-w-lg text-base leading-relaxed text-slate-700">
            Isi 16 data kesehatan Anda di halaman Klasifikasi, atau jalankan
            contoh pasien nyata NHANES 2021–2023 untuk melihat perbandingan tiga model AI.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3.5">
            <Link
              href="/classify"
              className="glow-cyan inline-flex items-center gap-2 rounded-2xl bg-[#0284c7] px-6 py-3.5 text-base font-bold text-white hover:bg-[#0369a1]"
            >
              <span>Buka Formulir 16 Data</span>
            </Link>
            <button
              type="button"
              onClick={handleLoadSample}
              disabled={loadingSample}
              className="glass-panel glass-panel-hover inline-flex items-center gap-2 rounded-2xl px-6 py-3.5 text-base font-semibold text-slate-900"
            >
              {loadingSample ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Sparkles className="h-4 w-4 text-[#0284c7]" />
              )}
              <span>Jalankan Contoh Pasien NHANES</span>
            </button>
          </div>
          {sampleError && (
            <div className="mx-auto mt-5 flex max-w-lg flex-col items-center gap-3 rounded-2xl border border-rose-300 bg-rose-50/90 px-4 py-3 text-xs text-rose-800">
              <div className="flex items-center gap-2">
                <AlertCircle className="h-4 w-4 shrink-0 text-rose-600" />
                <span>{sampleError}</span>
              </div>
              <button
                type="button"
                onClick={handleLoadSample}
                disabled={loadingSample}
                className="inline-flex items-center gap-1.5 rounded-xl border border-rose-300 bg-white px-3.5 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Coba Lagi</span>
              </button>
            </div>
          )}
        </div>
      </div>
    );
  }

  const chartData = result.predictions.map((p) => ({
    name: p.model_label,
    model: p.model,
    probPositive: Number((p.probability_positive * 100).toFixed(2)),
    probNegative: Number((p.probability_negative * 100).toFixed(2)),
    classLabel: p.predicted_class === 1 ? "Positif" : "Negatif",
  }));

  const consensusStyle =
    result.ensemble.consensus_level === "high"
      ? "border-rose-300 bg-rose-50/75 text-rose-900"
      : result.ensemble.consensus_level === "elevated"
      ? "border-amber-300 bg-amber-50/75 text-amber-900"
      : result.ensemble.consensus_level === "borderline"
      ? "border-sky-300 bg-sky-50/75 text-sky-900"
      : "border-teal-300 bg-teal-50/75 text-teal-900";

  return (
    <div className="mx-auto max-w-7xl space-y-8 px-4 py-10 sm:px-6 lg:px-8">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <Link
            href="/classify"
            className="inline-flex items-center gap-2 text-sm font-semibold text-[#0284c7] hover:text-sky-800"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Kembali ke Formulir 16 Data</span>
          </Link>
          <h1 className="mt-2 text-3xl font-bold text-slate-900 sm:text-4xl">
            Hasil Klasifikasi <span className="text-gradient-medical">3 Model AI</span>
          </h1>
        </div>
        <div className="flex flex-wrap gap-2.5">
          <Link
            href="/classify"
            className="glass-panel glass-panel-hover rounded-xl px-4 py-2.5 text-sm font-semibold text-slate-900"
          >
            Isi Data Baru
          </Link>
          <Link
            href="/shap"
            className="rounded-xl bg-[#0284c7] border border-[#0284c7] px-4 py-2.5 text-sm font-semibold text-white shadow-xs hover:bg-[#0369a1]"
          >
            Lihat Analisis Faktor (SHAP)
          </Link>
        </div>
      </div>

      {/* Ensemble Consensus Banner */}
      <div className={`glass-panel rounded-3xl p-6 ${consensusStyle}`}>
        <div className="flex flex-col justify-between gap-5 lg:flex-row lg:items-center">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider">
              {result.ensemble.positive_votes >= 2 ? (
                <ShieldAlert className="h-5 w-5 text-rose-600" />
              ) : (
                <CheckCircle2 className="h-5 w-5 text-teal-600" />
              )}
              <span>Kesepakatan 3 Model AI</span>
            </div>
            <h2 className="text-2xl sm:text-3xl font-bold text-slate-900">
              {result.ensemble.consensus}
            </h2>
            <p className="text-sm sm:text-base text-slate-700">
              Rata-rata skor output (belum dikalibrasi):{" "}
              <strong className="font-mono text-slate-900">
                {(result.ensemble.mean_probability * 100).toFixed(1)}%
              </strong>{" "}
              · Selisih antar model:{" "}
              <strong className="font-mono text-slate-900">
                {(result.ensemble.spread * 100).toFixed(1)}%
              </strong>
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3 font-mono text-center">
            <div className="rounded-2xl border border-sky-900/10 bg-white/80 backdrop-blur-md px-5 py-3 shadow-2xs">
              <div className="text-xs font-semibold text-slate-500">Suara Positif</div>
              <div className="mt-1 text-2xl font-bold text-slate-900">
                {result.ensemble.positive_votes}/3
              </div>
            </div>
            <div className="rounded-2xl border border-sky-900/10 bg-white/80 backdrop-blur-md px-5 py-3 shadow-2xs">
              <div className="text-xs font-semibold text-slate-500">Rata-rata Skor</div>
              <div className="mt-1 text-2xl font-bold text-[#0284c7]">
                {(result.ensemble.mean_probability * 100).toFixed(0)}%
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Methodological Note on Uncalibrated Probability & Thresholds */}
      <div className="glass-panel rounded-2xl px-5 py-4 text-xs sm:text-sm leading-relaxed text-slate-700">
        <strong className="text-[#0284c7]">Catatan Interpretasi Skor Probabilitas:</strong>{" "}
        Persentase tiap model adalah <strong className="text-slate-900">skor output model (belum dikalibrasi)</strong>,
        bukan persentase peluang seseorang menderita penyakit ginjal. Klasifikasi biner memakai ambang{" "}
        <code className="font-mono">0,50</code>, sedangkan label visual{" "}
        <span className="font-mono">Rendah (&lt;40%)</span>,{" "}
        <span className="font-mono">Sedang (40%–64,9%)</span>, dan{" "}
        <span className="font-mono">Tinggi (≥65%)</span> hanya pemandu tampilan antarmuka.
      </div>

      {/* 3 Algorithm Radial Gauges */}
      <div className="grid gap-5 md:grid-cols-3">
        {result.predictions.map((pred) => {
          const isSelected = selectedModel === pred.model;
          const color = MODEL_COLORS[pred.model];
          return (
            <button
              key={pred.model}
              type="button"
              onClick={() => setSelectedModel(pred.model)}
              className={`glass-panel glass-panel-hover flex flex-col items-center rounded-3xl p-6 text-center transition-all ${
                isSelected
                  ? "border-2 border-[#0284c7] bg-white/90 shadow-md"
                  : ""
              }`}
            >
              <div className="flex w-full items-center justify-between gap-2">
                <span className="text-base font-bold text-slate-900">
                  {pred.model_label}
                </span>
                <span
                  className={`rounded-full px-3 py-1 font-mono text-xs font-bold ${
                    pred.predicted_class === 1
                      ? "border border-rose-200 bg-rose-50 text-rose-700"
                      : "border border-teal-200 bg-teal-50 text-teal-700"
                  }`}
                >
                  Kelas {pred.predicted_class}
                </span>
              </div>

              <div className="my-4">
                <RadialGauge
                  value={pred.probability_positive}
                  color={color}
                  label={pred.risk_tier.split(" ")[0]}
                />
              </div>

              <div className="text-sm font-bold text-slate-900">
                {pred.predicted_label}
              </div>
              <div className="mt-1.5 font-mono text-xs text-slate-600">
                Skor Negatif = {(pred.probability_negative * 100).toFixed(1)}% · Klik lihat SHAP
              </div>
            </button>
          );
        })}
      </div>

      {/* Comparative Probability Chart + Live Patient SHAP Waterfall */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="glass-panel rounded-3xl p-6 lg:col-span-5">
          <h3 className="text-lg font-bold text-slate-900">
            Perbandingan Skor Output Antar Algoritma
          </h3>
          <p className="mt-1 text-sm text-slate-600">
            Skor probabilitas kelas positif (belum dikalibrasi) dari ketiga model AI.
          </p>

          <div className="mt-5 h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={chartData}
                layout="vertical"
                margin={{ top: 8, right: 20, left: 10, bottom: 8 }}
              >
                <CartesianGrid
                  stroke="rgba(15,23,42,0.1)"
                  strokeDasharray="3 3"
                />
                <XAxis
                  type="number"
                  domain={[0, 100]}
                  tickFormatter={(v) => `${v}%`}
                  stroke="#475569"
                  fontSize={12}
                />
                <YAxis
                  type="category"
                  dataKey="name"
                  width={136}
                  stroke="#0f172a"
                  fontSize={12}
                />
                <Tooltip
                  formatter={(value) => [`${value}%`, "Skor Output Positif"]}
                  contentStyle={{
                    backgroundColor: "rgba(255,255,255,0.96)",
                    borderColor: "rgba(2,132,199,0.22)",
                    borderRadius: "12px",
                    fontSize: "13px",
                    color: "#0f172a",
                  }}
                />
                <Bar dataKey="probPositive" radius={[0, 8, 8, 0]} barSize={28}>
                  {chartData.map((entry) => (
                    <Cell
                      key={entry.model}
                      fill={MODEL_COLORS[entry.model]}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>

          {/* Patient Biomarker Snapshot */}
          <div className="mt-4 rounded-2xl border border-sky-200/80 bg-white/75 p-4">
            <div className="text-xs font-bold uppercase tracking-wider text-[#0284c7]">
              Ringkasan Data Pasien
            </div>
            <div className="mt-3 grid grid-cols-2 gap-2.5 font-mono text-sm">
              <div className="text-slate-600">
                Usia: <span className="font-bold text-slate-900">{result.input.age} thn</span>
              </div>
              <div className="text-slate-600">
                Tensi:{" "}
                <span className="font-bold text-slate-900">
                  {result.input.bp_systolic}/{result.input.bp_diastolic}
                </span>
              </div>
              <div className="text-slate-600">
                Ureum (BUN):{" "}
                <span className="font-bold text-slate-900">
                  {result.input.blood_urea_nitrogen} mg/dL
                </span>
              </div>
              <div className="text-slate-600">
                Albumin:{" "}
                <span className="font-bold text-slate-900">
                  {result.input.albumin_serum} g/dL
                </span>
              </div>
              <div className="text-slate-600">
                Asam Urat:{" "}
                <span className="font-bold text-slate-900">{result.input.uric_acid} mg/dL</span>
              </div>
              <div className="text-slate-600">
                Diabetes:{" "}
                <span className="font-bold text-slate-900">
                  {result.input.diabetes_diagnosed === "1" ? "Ya" : "Tidak"}
                </span>
              </div>
            </div>
          </div>
        </div>

        <div className="glass-panel rounded-3xl p-6 lg:col-span-7">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <BrainCircuit className="h-6 w-6 text-[#0284c7]" />
              <div>
                <h3 className="text-lg font-bold text-slate-900">
                  Faktor yang Berkontribusi pada Prediksi Pasien Ini (SHAP Waterfall)
                </h3>
                <p className="text-sm text-slate-600">
                  Kontribusi matematis terhadap skor prediksi model (bukan bukti sebab-akibat).
                </p>
              </div>
            </div>

            <div className="flex rounded-xl border border-sky-900/10 bg-sky-900/[0.045] p-1">
              {(
                [
                  ["xgboost", "XGBoost"],
                  ["random_forest", "Random Forest"],
                  ["logistic_regression", "LogReg"],
                ] as [ModelKey, string][]
              ).map(([k, lbl]) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setSelectedModel(k)}
                  className={`rounded-lg px-3.5 py-2 text-sm font-semibold transition-colors ${
                    selectedModel === k
                      ? "bg-[#0284c7] text-white shadow-2xs"
                      : "text-slate-700 hover:text-slate-950"
                  }`}
                >
                  {lbl}
                </button>
              ))}
            </div>
          </div>

          <ShapWaterfallChart
            waterfall={result.shap_waterfalls[selectedModel]}
            maxItems={10}
          />
        </div>
      </div>

      <DisclaimerBanner />
    </div>
  );
}

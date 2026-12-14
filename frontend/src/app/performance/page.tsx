"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  AlertCircle,
  CheckCircle2,
  Info,
  Loader2,
  RotateCcw,
  SlidersHorizontal,
} from "lucide-react";
import { getPerformance } from "@/lib/api";
import type { ModelKey, PerformancePayload } from "@/lib/types";
import DisclaimerBanner from "@/components/DisclaimerBanner";

const MODEL_META: { key: ModelKey; label: string; color: string }[] = [
  { key: "logistic_regression", label: "Logistic Regression", color: "#0284c7" },
  { key: "random_forest", label: "Random Forest", color: "#0d9488" },
  { key: "xgboost", label: "XGBoost", color: "#2563eb" },
];

const METRIC_NOTES: Record<string, { title: string; detail: string }> = {
  Akurasi: {
    title: "Akurasi (Ketepatan Keseluruhan)",
    detail:
      "Pada data tidak seimbang (17,1% positif), Random Forest mencapai akurasi tertinggi (85,52% 5-Fold CV / 85,42% Data Uji n = 1.111) karena lebih konservatif memprediksi negatif, namun akurasi saja belum cukup menilai deteksi kasus positif.",
  },
  Presisi: {
    title: "Presisi (Ketepatan Prediksi Positif)",
    detail:
      "Random Forest unggul dalam Presisi (65,54% 5-Fold CV / 65,91% Data Uji n = 1.111), artinya saat model memprediksi positif, proporsi peringatan keliru (false positive) paling rendah.",
  },
  Sensitivitas: {
    title: "Sensitivitas / Recall (Cakupan Deteksi Kasus)",
    detail:
      "Logistic Regression mencapai Sensitivitas tertinggi (71,27% 5-Fold CV / 70,53% Data Uji) diikuti XGBoost (63,38% 5-Fold CV / 62,63% Data Uji), sedangkan Random Forest lebih rendah (32,15% CV / 30,53% Data Uji).",
  },
  "Skor F1": {
    title: "Skor F1 (Keseimbangan Presisi & Sensitivitas)",
    detail:
      "XGBoost memimpin Skor F1 terbaik (51,48% 5-Fold CV / 47,89% Data Uji n = 1.111), menyeimbangkan kemampuan mendeteksi kasus positif sekaligus menjaga ketepatan prediksi.",
  },
  "ROC-AUC": {
    title: "ROC-AUC (Daya Pembeda Model)",
    detail:
      "Ketiga model memiliki daya pembeda kuat ~0,80 (Random Forest 80,49% pada 5-Fold CV; XGBoost tertinggi 81,15% atau dibulatkan 81,2% pada Data Uji n = 1.111).",
  },
  "Average Precision (AP)": {
    title: "Average Precision (AP) — Area Kurva Precision–Recall",
    detail:
      "Dihitung menggunakan average_precision_score (garis dasar acak = prevalensi positif 17,1%). XGBoost unggul baik pada 5-Fold CV (55,51%) maupun Data Uji n = 1.111 (52,98%).",
  },
};

type CmCellInfo = {
  model: ModelKey;
  cell: "TN" | "FP" | "FN" | "TP";
  count: number;
};

export default function PerformancePage() {
  const [perf, setPerf] = useState<PerformancePayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [mode, setMode] = useState<"cv" | "test">("cv");
  const [selectedMetric, setSelectedMetric] = useState<string>("Average Precision (AP)");
  const [cmModel, setCmModel] = useState<ModelKey>("xgboost");
  const [selectedCmCell, setSelectedCmCell] = useState<CmCellInfo | null>(null);
  const [visibleModels, setVisibleModels] = useState<Record<ModelKey, boolean>>({
    logistic_regression: true,
    random_forest: true,
    xgboost: true,
  });

  const loadPerformance = useCallback(() => {
    setLoading(true);
    setError(null);
    getPerformance()
      .then((res) => {
        setPerf(res);
        setSelectedCmCell({
          model: "xgboost",
          cell: "TP",
          count: res.heldout_test.xgboost.confusion_matrix.tp,
        });
      })
      .catch((err: unknown) => {
        setError(
          err instanceof Error
            ? err.message
            : "Gagal memuat metrik performa dari backend."
        );
      })
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    const id = requestAnimationFrame(() => {
      loadPerformance();
    });
    return () => cancelAnimationFrame(id);
  }, [loadPerformance]);

  if (error && !perf) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16 sm:px-6">
        <div className="glass-panel rounded-3xl border-rose-300 p-8 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-rose-200 bg-rose-50 text-rose-600">
            <AlertCircle className="h-6 w-6" />
          </div>
          <h2 className="mt-4 text-xl font-bold text-slate-900">
            Gagal Memuat Metrik Evaluasi
          </h2>
          <p className="mt-2 text-xs text-rose-700">{error}</p>
          <button
            type="button"
            onClick={loadPerformance}
            className="mt-5 inline-flex items-center gap-2 rounded-xl border border-[#0284c7] bg-[#0284c7] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0369a1]"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Coba Lagi</span>
          </button>
        </div>
      </div>
    );
  }

  if (loading || !perf) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <div className="flex items-center gap-3 text-[#0284c7] font-mono text-base">
          <Loader2 className="h-5 w-5 animate-spin" />
          <span>Memuat Data & Grafik Evaluasi Model...</span>
        </div>
      </div>
    );
  }

  const metricsRows = [
    { key: "accuracy", label: "Akurasi" },
    { key: "precision", label: "Presisi" },
    { key: "recall", label: "Sensitivitas" },
    { key: "f1", label: "Skor F1" },
    { key: "roc_auc", label: "ROC-AUC" },
    { key: "pr_auc", label: "Average Precision (AP)" },
  ] as const;

  const comparisonData = metricsRows.map((m) => {
    const getVal = (mk: ModelKey) => {
      if (mode === "cv") {
        return Number((perf.cv_5fold[mk][m.key].mean * 100).toFixed(2));
      }
      return Number((perf.heldout_test[mk][m.key] * 100).toFixed(2));
    };
    return {
      metric: m.label,
      "Logistic Regression": getVal("logistic_regression"),
      "Random Forest": getVal("random_forest"),
      XGBoost: getVal("xgboost"),
    };
  });

  // Merge ROC and PR curve series cleanly using indexed points or normalized grid
  const buildCurveChart = (curves: PerformancePayload["roc_curves"]) => {
    const grid = Array.from({ length: 51 }, (_, i) => Number((i / 50).toFixed(2)));
    return grid.map((xVal) => {
      const row: Record<string, number> = { x: xVal };
      for (const m of MODEL_META) {
        const pts = curves[m.key];
        let nearest = pts[0];
        let bestDist = Infinity;
        for (const p of pts) {
          const d = Math.abs(p.x - xVal);
          if (d < bestDist) {
            bestDist = d;
            nearest = p;
          }
        }
        row[m.key] = Number((nearest.y * 100).toFixed(2));
        row[`${m.key}_thr`] = nearest.threshold;
      }
      return row;
    });
  };

  const rocData = buildCurveChart(perf.roc_curves);
  const prData = buildCurveChart(perf.pr_curves);
  const activeCm = perf.heldout_test[cmModel].confusion_matrix;

  const cmDescriptions: Record<"TN" | "FP" | "FN" | "TP", { title: string; desc: string; tone: string }> = {
    TN: {
      title: "Benar Negatif (TN) — Terklasifikasi Sehat dengan Tepat",
      desc: "Peserta tanpa indikator gangguan ginjal yang berhasil diprediksi negatif oleh model AI.",
      tone: "text-teal-700",
    },
    FP: {
      title: "Positif Palsu (FP) — Peringatan Skrining Tanpa Indikator Asli",
      desc: "Peserta diprediksi berisiko positif namun data asli NHANES negatif. Wajar terjadi bila model dibuat sensitif untuk berjaga-jaga.",
      tone: "text-amber-700",
    },
    FN: {
      title: "Negatif Palsu (FN) — Kasus Positif yang Terlewat",
      desc: "Kasus dengan indikator positif yang terprediksi negatif. Menekan angka ini adalah prioritas skrining awal (Sensitivitas tinggi).",
      tone: "text-rose-700",
    },
    TP: {
      title: "Benar Positif (TP) — Indikator Ginjal Terdeteksi Tepat",
      desc: "Peserta yang memiliki indikator gangguan ginjal nyata pada NHANES dan berhasil terdeteksi positif oleh model.",
      tone: "text-[#0071e3]",
    },
  };

  return (
    <div className="mx-auto max-w-7xl space-y-8 px-4 py-10 sm:px-6 lg:px-8">
      {/* Header + Evaluation Mode Switch */}
      <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
        <div>
          <h1 className="text-3xl font-bold text-slate-900 sm:text-4xl">
            Laboratorium <span className="text-gradient-medical">Performa Model</span>
          </h1>
          <p className="mt-2 max-w-2xl text-base leading-relaxed text-slate-700">
            Perbandingan terpisah antara{" "}
            <strong className="text-slate-900">Validasi Silang 5-Fold (n = 4.441)</strong>{" "}
            dan{" "}
            <strong className="text-slate-900">Data Uji Terpisah (n = 1.111)</strong>{" "}
            dari ketiga model penelitian.
          </p>
        </div>

        <div className="glass-panel inline-flex flex-wrap self-start rounded-2xl p-1.5">
          <button
            type="button"
            onClick={() => setMode("cv")}
            className={`rounded-xl px-4 py-2.5 text-sm font-bold transition-colors ${
              mode === "cv"
                ? "bg-[#0284c7] text-white shadow-xs"
                : "text-slate-700 hover:text-slate-950"
            }`}
          >
            Validasi 5-Fold (n = 4.441)
          </button>
          <button
            type="button"
            onClick={() => setMode("test")}
            className={`rounded-xl px-4 py-2.5 text-sm font-bold transition-colors ${
              mode === "test"
                ? "bg-[#0284c7] text-white shadow-xs"
                : "text-slate-700 hover:text-slate-950"
            }`}
          >
            Data Uji Terpisah (n = 1.111)
          </button>
        </div>
      </div>

      {/* Clickable Metric Strip */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {metricsRows.map((m) => {
          const active = selectedMetric === m.label;
          const bestModel = MODEL_META.reduce((best, cur) => {
            const valCur =
              mode === "cv"
                ? perf.cv_5fold[cur.key][m.key].mean
                : perf.heldout_test[cur.key][m.key];
            const valBest =
              mode === "cv"
                ? perf.cv_5fold[best.key][m.key].mean
                : perf.heldout_test[best.key][m.key];
            return valCur > valBest ? cur : best;
          }, MODEL_META[0]);
          const bestVal =
            mode === "cv"
              ? perf.cv_5fold[bestModel.key][m.key].mean
              : perf.heldout_test[bestModel.key][m.key];

          return (
            <button
              key={m.key}
              type="button"
              onClick={() => setSelectedMetric(m.label)}
              className={`glass-panel rounded-2xl p-4 text-left transition-all ${
                active
                  ? "border-2 border-[#0284c7] bg-white/90 shadow-md"
                  : "hover:border-[#0284c7]/50"
              }`}
            >
              <div className="text-xs font-semibold text-slate-600">{m.label}</div>
              <div className="mt-1 font-mono text-2xl font-bold text-slate-900">
                {(bestVal * 100).toFixed(2)}%
              </div>
              <div className="mt-1 text-xs font-semibold text-[#0284c7] truncate">
                {bestModel.label}
              </div>
              <div className="mt-1 font-mono text-[11px] text-slate-500">
                {mode === "cv" ? "5-Fold CV (n = 4.441)" : "Data Uji (n = 1.111)"}
              </div>
            </button>
          );
        })}
      </div>

      {/* Selected Metric Deep Insight */}
      <div className="glass-panel flex items-start gap-3.5 rounded-2xl px-5 py-4">
        <Info className="mt-0.5 h-5 w-5 shrink-0 text-[#0284c7]" />
        <div>
          <h2 className="text-base font-bold text-slate-900">
            {METRIC_NOTES[selectedMetric]?.title}
          </h2>
          <p className="mt-1 text-sm leading-relaxed text-slate-700">
            {METRIC_NOTES[selectedMetric]?.detail}
          </p>
        </div>
      </div>

      {/* Grouped Bar Chart + Multi-Axis Radar */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="glass-panel min-w-0 rounded-3xl p-6 lg:col-span-7">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h3 className="text-lg font-bold text-slate-900">
                Perbandingan 6 Metrik Antar Model (
                {mode === "cv" ? "Rata-rata 5-Fold CV" : "Data Uji Terpisah"})
              </h3>
              <p className="text-sm text-slate-600">
                Klik bar atau hover untuk memeriksa nilai persentase tiap model.
              </p>
            </div>
          </div>

          <div className="h-80 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={comparisonData}
                margin={{ top: 10, right: 16, left: 0, bottom: 8 }}
                onClick={(state) => {
                  if (state?.activeLabel) {
                    setSelectedMetric(String(state.activeLabel));
                  }
                }}
              >
                <CartesianGrid
                  stroke="rgba(15,23,42,0.1)"
                  strokeDasharray="3 3"
                />
                <XAxis dataKey="metric" stroke="#0f172a" fontSize={12} />
                <YAxis
                  domain={[0, 100]}
                  tickFormatter={(v) => `${v}%`}
                  stroke="#475569"
                  fontSize={12}
                />
                <Tooltip
                  formatter={(v) => [`${v}%`]}
                  contentStyle={{
                    backgroundColor: "rgba(255,255,255,0.96)",
                    borderColor: "rgba(15,23,42,0.12)",
                    borderRadius: "12px",
                    fontSize: "13px",
                    color: "#0f172a",
                  }}
                />
                <Legend wrapperStyle={{ fontSize: "13px" }} />
                <Bar
                  dataKey="Logistic Regression"
                  fill="#0284c7"
                  radius={[6, 6, 0, 0]}
                />
                <Bar
                  dataKey="Random Forest"
                  fill="#0d9488"
                  radius={[6, 6, 0, 0]}
                />
                <Bar dataKey="XGBoost" fill="#2563eb" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="glass-panel min-w-0 rounded-3xl p-6 lg:col-span-5">
          <h3 className="text-lg font-bold text-slate-900">
            Grafik Radar Kemampuan Model
          </h3>
          <p className="text-sm text-slate-600">
            Perbandingan keseimbangan antara Sensitivitas deteksi vs ketepatan Presisi.
          </p>

          <div className="mt-3 h-80 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <RadarChart data={comparisonData}>
                <PolarGrid stroke="rgba(15,23,42,0.14)" />
                <PolarAngleAxis dataKey="metric" stroke="#0f172a" fontSize={12} />
                <PolarRadiusAxis
                  angle={30}
                  domain={[0, 100]}
                  stroke="#64748b"
                  fontSize={11}
                />
                <Radar
                  name="Logistic Regression"
                  dataKey="Logistic Regression"
                  stroke="#0284c7"
                  fill="#0284c7"
                  fillOpacity={0.18}
                />
                <Radar
                  name="Random Forest"
                  dataKey="Random Forest"
                  stroke="#0d9488"
                  fill="#0d9488"
                  fillOpacity={0.18}
                />
                <Radar
                  name="XGBoost"
                  dataKey="XGBoost"
                  stroke="#2563eb"
                  fill="#2563eb"
                  fillOpacity={0.22}
                />
                <Legend wrapperStyle={{ fontSize: "12px" }} />
                <Tooltip
                  formatter={(v) => [`${v}%`]}
                  contentStyle={{
                    backgroundColor: "rgba(255,255,255,0.96)",
                    borderColor: "rgba(15,23,42,0.12)",
                    borderRadius: "12px",
                    fontSize: "13px",
                    color: "#0f172a",
                  }}
                />
              </RadarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Interactive ROC-AUC & PR-AUC Curves */}
      <div className="glass-panel rounded-3xl p-6">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-lg font-bold text-slate-900">
              Kurva ROC-AUC &amp; Precision-Recall Interaktif (Data Uji n = 1.111)
            </h3>
            <p className="text-sm text-slate-600">
              Arahkan kursor pada kurva untuk melihat koordinat sensitivitas/presisi
              dan toggle model di kanan.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <SlidersHorizontal className="h-4 w-4 text-slate-600" />
            {MODEL_META.map((m) => (
              <button
                key={m.key}
                type="button"
                onClick={() =>
                  setVisibleModels((prev) => ({ ...prev, [m.key]: !prev[m.key] }))
                }
                className={`inline-flex items-center gap-2 rounded-xl border px-3.5 py-2 text-xs sm:text-sm font-semibold transition-colors ${
                  visibleModels[m.key]
                    ? "border-sky-200 bg-white/95 text-slate-900 shadow-2xs"
                    : "border-slate-900/10 bg-slate-100/80 text-slate-500 opacity-75"
                }`}
              >
                <span
                  className="h-3 w-3 rounded-full"
                  style={{ backgroundColor: m.color }}
                />
                <span>{m.label}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="grid gap-6 lg:grid-cols-2">
          {/* ROC Curve */}
          <div className="rounded-2xl border border-slate-900/10 bg-white/85 p-4 shadow-2xs">
            <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm">
              <span className="font-bold text-slate-900">
                Kurva ROC (Sensitivitas vs Alarm Palsu)
              </span>
              <span className="font-mono font-semibold text-[#0071e3]">
                XGB {(perf.heldout_test.xgboost.roc_auc * 100).toFixed(1)}% · RF{" "}
                {(perf.heldout_test.random_forest.roc_auc * 100).toFixed(1)}% · LR{" "}
                {(perf.heldout_test.logistic_regression.roc_auc * 100).toFixed(1)}%
              </span>
            </div>
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={rocData} margin={{ top: 10, right: 12, left: 0, bottom: 12 }}>
                  <CartesianGrid stroke="rgba(15,23,42,0.1)" strokeDasharray="3 3" />
                  <XAxis
                    dataKey="x"
                    type="number"
                    domain={[0, 1]}
                    tickFormatter={(v) => `${Math.round(v * 100)}%`}
                    stroke="#475569"
                    fontSize={12}
                    label={{ value: "Laju Positif Palsu (FPR)", position: "insideBottom", offset: -6, fill: "#475569", fontSize: 12 }}
                  />
                  <YAxis
                    domain={[0, 100]}
                    tickFormatter={(v) => `${v}%`}
                    stroke="#475569"
                    fontSize={12}
                  />
                  <Tooltip
                    formatter={(v, name) => [`${v}%`, String(name)]}
                    labelFormatter={(lbl) => `FPR = ${(Number(lbl) * 100).toFixed(0)}%`}
                    contentStyle={{
                      backgroundColor: "rgba(255,255,255,0.96)",
                      borderColor: "rgba(15,23,42,0.12)",
                      borderRadius: "12px",
                      fontSize: "13px",
                      color: "#0f172a",
                    }}
                  />
                  {MODEL_META.map(
                    (m) =>
                      visibleModels[m.key] && (
                        <Line
                          key={m.key}
                          type="monotone"
                          dataKey={m.key}
                          name={m.label}
                          stroke={m.color}
                          strokeWidth={2.8}
                          dot={false}
                        />
                      )
                  )}
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* PR Curve */}
          <div className="rounded-2xl border border-slate-900/10 bg-white/85 p-4 shadow-2xs">
            <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm">
              <span className="font-bold text-slate-900">
                Kurva Precision–Recall &amp; Average Precision (AP)
              </span>
              <span className="font-mono font-semibold text-teal-700">
                XGB {(perf.heldout_test.xgboost.pr_auc * 100).toFixed(1)}% · RF{" "}
                {(perf.heldout_test.random_forest.pr_auc * 100).toFixed(1)}% · LR{" "}
                {(perf.heldout_test.logistic_regression.pr_auc * 100).toFixed(1)}%
              </span>
            </div>
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={prData} margin={{ top: 10, right: 12, left: 0, bottom: 12 }}>
                  <CartesianGrid stroke="rgba(15,23,42,0.1)" strokeDasharray="3 3" />
                  <XAxis
                    dataKey="x"
                    type="number"
                    domain={[0, 1]}
                    tickFormatter={(v) => `${Math.round(v * 100)}%`}
                    stroke="#475569"
                    fontSize={12}
                    label={{ value: "Sensitivitas (Recall)", position: "insideBottom", offset: -6, fill: "#475569", fontSize: 12 }}
                  />
                  <YAxis
                    domain={[0, 100]}
                    tickFormatter={(v) => `${v}%`}
                    stroke="#475569"
                    fontSize={12}
                  />
                  <ReferenceLine
                    y={17.1}
                    stroke="#64748b"
                    strokeDasharray="4 4"
                    label={{ value: "Garis Acak 17.1%", fill: "#475569", fontSize: 11 }}
                  />
                  <Tooltip
                    formatter={(v, name) => [`${v}%`, String(name)]}
                    labelFormatter={(lbl) => `Recall = ${(Number(lbl) * 100).toFixed(0)}%`}
                    contentStyle={{
                      backgroundColor: "rgba(255,255,255,0.96)",
                      borderColor: "rgba(15,23,42,0.12)",
                      borderRadius: "12px",
                      fontSize: "13px",
                      color: "#0f172a",
                    }}
                  />
                  {MODEL_META.map(
                    (m) =>
                      visibleModels[m.key] && (
                        <Line
                          key={m.key}
                          type="monotone"
                          dataKey={m.key}
                          name={m.label}
                          stroke={m.color}
                          strokeWidth={2.8}
                          dot={false}
                        />
                      )
                  )}
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      </div>

      {/* Interactive Confusion Matrix Inspector */}
      <div className="glass-panel rounded-3xl p-6">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-lg font-bold text-slate-900">
              Matriks Evaluasi Interaktif (Confusion Matrix · n = 1.111)
            </h3>
            <p className="text-sm text-slate-600">
              Pilih model lalu klik sel TN / FP / FN / TP untuk melihat analisis
              klinisnya.
            </p>
          </div>

          <div className="flex flex-wrap rounded-xl border border-sky-900/10 bg-sky-900/[0.045] p-1">
            {MODEL_META.map((m) => (
              <button
                key={m.key}
                type="button"
                onClick={() => {
                  setCmModel(m.key);
                  setSelectedCmCell({
                    model: m.key,
                    cell: "TP",
                    count: perf.heldout_test[m.key].confusion_matrix.tp,
                  });
                }}
                className={`rounded-lg px-3.5 py-2 text-sm font-semibold transition-colors ${
                  cmModel === m.key
                    ? "bg-[#0284c7] text-white shadow-2xs"
                    : "text-slate-700 hover:text-slate-950"
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid items-center gap-6 lg:grid-cols-12">
          <div className="lg:col-span-6">
            <div className="grid grid-cols-3 gap-3 text-center text-sm">
              <div />
              <div className="font-mono text-xs font-semibold text-slate-600">
                Prediksi: Negatif (0)
              </div>
              <div className="font-mono text-xs font-semibold text-slate-600">
                Prediksi: Positif (1)
              </div>

              <div className="flex items-center justify-end pr-2 font-mono text-xs font-semibold text-slate-600">
                Asli: Negatif (0)
              </div>
              {(
                [
                  { cell: "TN" as const, val: activeCm.tn, cls: "border-teal-300 bg-teal-50/90 text-teal-800" },
                  { cell: "FP" as const, val: activeCm.fp, cls: "border-amber-300 bg-amber-50/90 text-amber-800" },
                ]
              ).map((item) => {
                const selected = selectedCmCell?.cell === item.cell && selectedCmCell.model === cmModel;
                return (
                  <button
                    key={item.cell}
                    type="button"
                    onClick={() => setSelectedCmCell({ model: cmModel, cell: item.cell, count: item.val })}
                    className={`rounded-2xl border-2 p-5 transition-all ${item.cls} ${
                      selected ? "ring-2 ring-[#0071e3] scale-[1.02]" : "hover:brightness-95"
                    }`}
                  >
                    <div className="font-mono text-xs font-bold">{item.cell}</div>
                    <div className="mt-1 font-mono text-2xl font-bold text-slate-900">
                      {item.val}
                    </div>
                  </button>
                );
              })}

              <div className="flex items-center justify-end pr-2 font-mono text-xs font-semibold text-slate-600">
                Asli: Positif (1)
              </div>
              {(
                [
                  { cell: "FN" as const, val: activeCm.fn, cls: "border-rose-300 bg-rose-50/90 text-rose-800" },
                  { cell: "TP" as const, val: activeCm.tp, cls: "border-sky-300 bg-sky-50/90 text-[#0071e3]" },
                ]
              ).map((item) => {
                const selected = selectedCmCell?.cell === item.cell && selectedCmCell.model === cmModel;
                return (
                  <button
                    key={item.cell}
                    type="button"
                    onClick={() => setSelectedCmCell({ model: cmModel, cell: item.cell, count: item.val })}
                    className={`rounded-2xl border-2 p-5 transition-all ${item.cls} ${
                      selected ? "ring-2 ring-[#0071e3] scale-[1.02]" : "hover:brightness-95"
                    }`}
                  >
                    <div className="font-mono text-xs font-bold">{item.cell}</div>
                    <div className="mt-1 font-mono text-2xl font-bold text-slate-900">
                      {item.val}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-4 lg:col-span-6">
            {selectedCmCell && (
              <div className="rounded-2xl border border-slate-900/10 bg-white/85 p-5 shadow-2xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span
                    className={`text-base font-bold ${
                      cmDescriptions[selectedCmCell.cell].tone
                    }`}
                  >
                    {cmDescriptions[selectedCmCell.cell].title}
                  </span>
                  <span className="font-mono text-lg font-bold text-slate-900">
                    {selectedCmCell.count} pasien
                  </span>
                </div>
                <p className="mt-2.5 text-sm leading-relaxed text-slate-700">
                  {cmDescriptions[selectedCmCell.cell].desc}
                </p>
              </div>
            )}

            <div className="grid grid-cols-2 gap-3 font-mono text-sm">
              <div className="rounded-2xl border border-slate-900/10 bg-white/85 p-4 shadow-2xs">
                <div className="text-xs font-semibold text-slate-600">Spesifisitas (TNR)</div>
                <div className="mt-1 text-2xl font-bold text-teal-700">
                  {(perf.heldout_test[cmModel].specificity * 100).toFixed(1)}%
                </div>
              </div>
              <div className="rounded-2xl border border-slate-900/10 bg-white/85 p-4 shadow-2xs">
                <div className="text-xs font-semibold text-slate-600">Nilai Prediksi Negatif</div>
                <div className="mt-1 text-2xl font-bold text-[#0071e3]">
                  {(perf.heldout_test[cmModel].npv * 100).toFixed(1)}%
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Exact CV Table Summary */}
      <div className="glass-panel overflow-hidden rounded-3xl p-6">
        <div className="mb-4 flex items-center gap-2">
          <CheckCircle2 className="h-5 w-5 text-teal-600" />
          <h3 className="text-base font-bold text-slate-900">
            Tabel Benchmark Validasi Silang 5-Fold (perbandingan_cv_tahap3.csv)
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left font-mono text-sm">
            <thead>
              <tr className="border-b border-slate-900/10 text-slate-600">
                <th className="py-3 pr-4">Algoritma</th>
                <th className="py-3 pr-4">Akurasi</th>
                <th className="py-3 pr-4">Presisi</th>
                <th className="py-3 pr-4">Sensitivitas</th>
                <th className="py-3 pr-4">Skor F1</th>
                <th className="py-3 pr-4">ROC-AUC</th>
                <th className="py-3">Average Precision (AP)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-900/8">
              {MODEL_META.map((m) => {
                const row = perf.cv_5fold[m.key];
                const fmt = (v: { mean: number; std: number }) =>
                  `${(v.mean * 100).toFixed(2)}% ± ${(v.std * 100).toFixed(2)}%`;
                return (
                  <tr key={m.key} className="hover:bg-sky-50/70">
                    <td className="py-3.5 pr-4 font-sans font-bold text-slate-900">
                      {row.model_label}
                    </td>
                    <td className="py-3.5 pr-4 text-slate-700">{fmt(row.accuracy)}</td>
                    <td className="py-3.5 pr-4 text-slate-700">{fmt(row.precision)}</td>
                    <td className="py-3.5 pr-4 font-semibold text-[#0071e3]">{fmt(row.recall)}</td>
                    <td className="py-3.5 pr-4 font-semibold text-teal-700">{fmt(row.f1)}</td>
                    <td className="py-3.5 pr-4 font-semibold text-blue-700">{fmt(row.roc_auc)}</td>
                    <td className="py-3.5 font-semibold text-slate-900">{fmt(row.pr_auc)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      <DisclaimerBanner compact />
    </div>
  );
}

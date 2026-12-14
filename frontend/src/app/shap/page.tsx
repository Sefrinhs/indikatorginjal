"use client";

import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import {
  AlertCircle,
  BrainCircuit,
  Loader2,
  MousePointerClick,
  RotateCcw,
  Sparkles,
} from "lucide-react";
import {
  getLatestPredictionServerSnapshot,
  getShap,
  loadLatestPrediction,
  subscribeLatestPrediction,
} from "@/lib/api";
import type {
  ModelKey,
  ShapPayload,
} from "@/lib/types";
import ShapWaterfallChart from "@/components/ShapWaterfallChart";
import DisclaimerBanner from "@/components/DisclaimerBanner";

function valueToColor(norm: number): string {
  // Smooth Apple-blue (#0284c7) -> indigo (#6366f1) -> rose (#e11d48) for crisp white glass contrast
  const t = Math.min(1, Math.max(0, norm));
  if (t < 0.5) {
    const k = t * 2;
    const r = Math.round(2 + (99 - 2) * k);
    const g = Math.round(132 + (102 - 132) * k);
    const b = Math.round(199 + (241 - 199) * k);
    return `rgb(${r},${g},${b})`;
  }
  const k = (t - 0.5) * 2;
  const r = Math.round(99 + (225 - 99) * k);
  const g = Math.round(102 + (29 - 102) * k);
  const b = Math.round(241 + (72 - 241) * k);
  return `rgb(${r},${g},${b})`;
}

export default function ShapPage() {
  const [model, setModel] = useState<ModelKey>("xgboost");
  const [loaded, setLoaded] = useState<{
    model: ModelKey;
    payload: ShapPayload;
  } | null>(null);
  const [errorState, setErrorState] = useState<{
    model: ModelKey;
    message: string;
  } | null>(null);
  const [retryTick, setRetryTick] = useState(0);
  const [selectedFeature, setSelectedFeature] = useState<string>("blood_urea_nitrogen");
  const [waterfallIdx, setWaterfallIdx] = useState<number>(0);
  const livePred = useSyncExternalStore(
    subscribeLatestPrediction,
    loadLatestPrediction,
    getLatestPredictionServerSnapshot
  );
  const [useLiveWaterfall, setUseLiveWaterfall] = useState(false);

  const [hoveredBee, setHoveredBee] = useState<{
    featureLabel: string;
    raw: string;
    shap: number;
    target: number;
    id: number;
  } | null>(null);

  const [hoveredDep, setHoveredDep] = useState<{
    x: string | number;
    shap: number;
    interRaw: string;
    interLabel: string;
    target: number;
  } | null>(null);

  useEffect(() => {
    let active = true;
    getShap(model)
      .then((res) => {
        if (!active) return;
        setLoaded({ model, payload: res });
        setErrorState(null);
        setSelectedFeature((prev) =>
          res.dependence[prev]
            ? prev
            : res.feature_importance[0]?.feature || "age"
        );
      })
      .catch((err: unknown) => {
        if (!active) return;
        setErrorState({
          model,
          message:
            err instanceof Error
              ? err.message
              : "Gagal memuat data interpretasi SHAP dari backend.",
        });
      });
    return () => {
      active = false;
    };
  }, [model, retryTick]);

  const data = loaded?.model === model ? loaded.payload : null;
  const error = errorState?.model === model ? errorState.message : null;
  const loading = !data && !error;

  const beeswarmExtent = useMemo(() => {
    if (!data) return 1;
    let mx = 0.05;
    for (const row of data.beeswarm) {
      for (const p of row.points) {
        mx = Math.max(mx, Math.abs(p.shap));
      }
    }
    return mx * 1.08;
  }, [data]);

  const depData = data?.dependence[selectedFeature];

  const depStats = useMemo(() => {
    if (!depData || !depData.points.length) return null;
    const shaps = depData.points.map((p) => p.shap);
    const minS = Math.min(...shaps, -0.05);
    const maxS = Math.max(...shaps, 0.05);
    const padS = (maxS - minS) * 0.14 || 0.1;

    if (depData.is_numeric) {
      const xs = depData.points.map((p) => Number(p.x));
      const minX = Math.min(...xs);
      const maxX = Math.max(...xs);
      const padX = (maxX - minX) * 0.06 || 1;
      return {
        minS: minS - padS,
        maxS: maxS + padS,
        minX: minX - padX,
        maxX: maxX + padX,
        categories: [] as string[],
      };
    } else {
      const cats = Array.from(new Set(depData.points.map((p) => String(p.x)))).sort();
      return {
        minS: minS - padS,
        maxS: maxS + padS,
        minX: -0.5,
        maxX: Math.max(0.5, cats.length - 0.5),
        categories: cats,
      };
    }
  }, [depData]);

  if (error && !data) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16 sm:px-6">
        <div className="glass-panel rounded-3xl border-rose-300 p-8 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-rose-200 bg-rose-50 text-rose-600">
            <AlertCircle className="h-6 w-6" />
          </div>
          <h2 className="mt-4 text-xl font-bold text-slate-900">
            Gagal Memuat Data SHAP
          </h2>
          <p className="mt-2 text-xs text-rose-700">{error}</p>
          <button
            type="button"
            onClick={() => {
              setErrorState(null);
              setRetryTick((t) => t + 1);
            }}
            className="mt-5 inline-flex items-center gap-2 rounded-xl border border-[#0284c7] bg-[#0284c7] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0369a1]"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Coba Lagi</span>
          </button>
        </div>
      </div>
    );
  }

  if (loading || !data) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <div className="flex items-center gap-3 font-mono text-base text-[#0284c7]">
          <Loader2 className="h-5 w-5 animate-spin" />
          <span>Menghitung Sebaran Penjelasan SHAP...</span>
        </div>
      </div>
    );
  }

  const maxImportance = Math.max(
    0.01,
    ...data.feature_importance.map((f) => f.mean_abs_shap)
  );

  const activeWaterfall =
    useLiveWaterfall && livePred
      ? livePred.shap_waterfalls[model]
      : data.waterfalls[waterfallIdx] || data.waterfalls[0];

  return (
    <div className="mx-auto max-w-7xl space-y-8 px-4 py-10 sm:px-6 lg:px-8">
      {/* Header & Model Selector */}
      <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
        <div>
          <h1 className="text-3xl font-bold text-slate-900 sm:text-4xl">
            Laboratorium <span className="text-gradient-medical">Interpretasi SHAP</span>
          </h1>
          <p className="mt-2 max-w-2xl text-base leading-relaxed text-slate-700">
            Lihat besaran dan arah kontribusi tiap variabel pada{" "}
            <strong className="text-slate-900">{data.sample_size} data uji</strong>.
            Klik salah satu faktor di daftar kiri untuk melihat pola hubungannya.
          </p>
        </div>

        <div className="glass-panel inline-flex max-w-full flex-wrap self-start rounded-2xl p-1.5">
          {(
            [
              ["xgboost", "XGBoost"],
              ["random_forest", "Random Forest"],
              ["logistic_regression", "Logistic Regression"],
            ] as [ModelKey, string][]
          ).map(([k, lbl]) => (
            <button
              key={k}
              type="button"
              onClick={() => setModel(k)}
              className={`rounded-xl px-4 py-2.5 text-sm font-bold transition-colors ${
                model === k
                  ? "bg-[#0284c7] text-white shadow-xs"
                  : "text-slate-700 hover:text-slate-950"
              }`}
            >
              {lbl}
            </button>
          ))}
        </div>
      </div>

      {/* Methodological Transparency: Sample Size, 28->16 Aggregation, Ranking Note & Non-Causality */}
      <div className="glass-panel rounded-2xl p-4 sm:p-5 text-xs sm:text-sm leading-relaxed text-slate-700">
        <div className="flex flex-wrap items-center gap-2 font-semibold text-[#0284c7]">
          <BrainCircuit className="h-4 w-4" />
          <span>Catatan Metodologi Interpretasi SHAP pada Website</span>
        </div>
        <div className="mt-2.5 grid gap-3 md:grid-cols-2">
          <div className="rounded-xl border border-sky-200/80 bg-white/70 p-3.5">
            <strong className="text-slate-900">Sampel &amp; Agregasi 28 → 16 Fitur:</strong>{" "}
            Dihitung pada <span className="font-mono font-semibold text-[#0284c7]">{data.sample_size}</span> dari{" "}
            <span className="font-mono">1.111</span> data uji (Beeswarm{" "}
            <span className="font-mono">180</span> titik; Dependence <span className="font-mono">250</span> titik),
            menjumlahkan aditif <span className="font-mono">28</span> kolom encoding ke{" "}
            <strong className="text-slate-900">16 fitur asli</strong>.
          </div>
          <div className="rounded-xl border border-sky-200/80 bg-white/70 p-3.5">
            <strong className="text-slate-900">Peringkat &amp; Non-Kausalitas:</strong>{" "}
            Lima besar XGBoost sama dengan studi; BUN (<span className="font-mono">0,2594</span>) vs
            Diabetes (<span className="font-mono">0,2589</span>) hanya berselisih{" "}
            <span className="font-mono">0,0005</span> log-odds pada{" "}
            <code className="font-mono">TreeExplainer</code>.{" "}
            <strong className="text-slate-900">Nilai SHAP bukan bukti hubungan sebab-akibat medis.</strong>
          </div>
        </div>
      </div>

      {/* 1. Feature Importance + 2. Beeswarm Plot */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Global Feature Importance */}
        <div className="glass-panel min-w-0 rounded-3xl p-6 lg:col-span-5">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-lg font-bold text-slate-900">
                1. Peringkat Kontribusi Fitur Global
              </h2>
              <p className="text-sm text-slate-600">
                Rata-rata |SHAP| pada {data.sample_size} data uji ({data.space === "probability" ? "probabilitas" : data.space}) · Klik fitur untuk detail grafik.
              </p>
            </div>
            <MousePointerClick className="h-5 w-5 text-[#0071e3]" />
          </div>

          <div className="space-y-2.5">
            {data.feature_importance.map((f, idx) => {
              const active = selectedFeature === f.feature;
              const pct = (f.mean_abs_shap / maxImportance) * 100;
              return (
                <button
                  key={f.feature}
                  type="button"
                  onClick={() => setSelectedFeature(f.feature)}
                  className={`w-full rounded-xl border px-3.5 py-2.5 text-left transition-all ${
                    active
                      ? "border-2 border-[#0284c7] bg-white/90 shadow-2xs"
                      : "border-sky-200/80 bg-white/60 hover:border-[#0284c7]/50 hover:bg-white/85"
                  }`}
                >
                  <div className="flex items-center justify-between text-sm">
                    <span className="font-semibold text-slate-900">
                      <span className="mr-1.5 font-mono text-xs text-slate-500">
                        #{idx + 1}
                      </span>
                      {f.label}
                    </span>
                    <span className="font-mono text-xs font-bold text-[#0284c7]">
                      {f.mean_abs_shap.toFixed(4)}
                    </span>
                  </div>
                  <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-sky-100">
                    <div
                      className="h-full rounded-full bg-[#0284c7] transition-all duration-300"
                      style={{ width: `${Math.max(4, pct)}%` }}
                    />
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Interactive Beeswarm Plot */}
        <div className="glass-panel min-w-0 rounded-3xl p-6 lg:col-span-7">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-lg font-bold text-slate-900">
                2. Sebaran Dampak Faktor (Beeswarm 14 Teratas)
              </h2>
              <p className="text-sm text-slate-600">
                Setiap titik mewakili 1 pasien NHANES. Warna menunjukkan nilai
                dari rendah (Biru) ke tinggi (Merah Mawar).
              </p>
            </div>
            <div className="flex items-center gap-2 text-xs font-mono font-semibold text-slate-700">
              <span className="inline-flex items-center gap-1 text-[#0284c7]">
                <span className="h-3 w-3 rounded-sm bg-[#0284c7]" />
                Rendah
              </span>
              <span className="inline-flex items-center gap-1 text-indigo-600">
                <span className="h-3 w-3 rounded-sm bg-indigo-500" />
                Sedang
              </span>
              <span className="inline-flex items-center gap-1 text-rose-600">
                <span className="h-3 w-3 rounded-sm bg-rose-600" />
                Tinggi
              </span>
            </div>
          </div>

          <div className="relative overflow-x-auto">
            <svg
              viewBox="0 0 680 475"
              className="w-full min-w-[520px] select-none"
              role="img"
              aria-label="SHAP Beeswarm Plot"
            >
              {/* Zero SHAP vertical line */}
              <line
                x1={420}
                y1={14}
                x2={420}
                y2={446}
                stroke="rgba(15,23,42,0.25)"
                strokeDasharray="4 4"
              />
              <text
                x={420}
                y={465}
                textAnchor="middle"
                fill="#334155"
                fontSize={12}
                fontFamily="monospace"
              >
                SHAP = 0 ({data.space === "probability" ? "probabilitas" : data.space})
              </text>

              {data.beeswarm.map((row, rIdx) => {
                const yCenter = 28 + rIdx * 31;
                const isSelected = selectedFeature === row.feature;
                return (
                  <g key={row.feature}>
                    <rect
                      x={4}
                      y={yCenter - 13}
                      width={670}
                      height={26}
                      rx={6}
                      fill={isSelected ? "rgba(0,113,227,0.09)" : "transparent"}
                    />
                    <line
                      x1={170}
                      y1={yCenter}
                      x2={665}
                      y2={yCenter}
                      stroke="rgba(15,23,42,0.1)"
                    />
                    <text
                      x={162}
                      y={yCenter + 4}
                      textAnchor="end"
                      fill={isSelected ? "#0071e3" : "#1e293b"}
                      fontSize={12}
                      fontWeight={isSelected ? 700 : 500}
                      className="cursor-pointer"
                      onClick={() => setSelectedFeature(row.feature)}
                    >
                      {row.label.length > 21
                        ? `${row.label.slice(0, 20)}…`
                        : row.label}
                    </text>

                    {row.points.map((pt, pIdx) => {
                      const cx = 420 + (pt.shap / beeswarmExtent) * 235;
                      // Deterministic jitter based on index & value
                      const jitter =
                        (((pt.id * 37 + pIdx * 13) % 17) - 8) * 1.15;
                      return (
                        <circle
                          key={`${row.feature}-${pt.id}`}
                          cx={Math.max(176, Math.min(662, cx))}
                          cy={yCenter + jitter}
                          r={3.1}
                          fill={valueToColor(pt.norm)}
                          fillOpacity={0.82}
                          className="cursor-pointer transition-transform hover:scale-150"
                          onMouseEnter={() =>
                            setHoveredBee({
                              featureLabel: row.label,
                              raw: pt.raw,
                              shap: pt.shap,
                              target: pt.target,
                              id: pt.id,
                            })
                          }
                          onMouseLeave={() => setHoveredBee(null)}
                        />
                      );
                    })}
                  </g>
                );
              })}
            </svg>
          </div>

          <div className="mt-3 flex min-h-[44px] items-center justify-between rounded-xl border border-slate-900/10 bg-slate-50/90 px-4 py-2.5 font-mono text-xs sm:text-sm">
            {hoveredBee ? (
              <div className="flex flex-wrap items-center gap-4">
                <span className="text-[#0071e3] font-bold">
                  {hoveredBee.featureLabel}
                </span>
                <span className="text-slate-700">
                  Pasien #{hoveredBee.id} · Nilai:{" "}
                  <strong className="text-slate-900">{hoveredBee.raw}</strong>
                </span>
                <span
                  className={
                    hoveredBee.shap >= 0 ? "font-bold text-rose-700" : "font-bold text-[#0071e3]"
                  }
                >
                  Dampak SHAP: {hoveredBee.shap >= 0 ? "+" : ""}
                  {hoveredBee.shap.toFixed(4)}
                </span>
                <span className="text-slate-600">
                  Indikator Asli: {hoveredBee.target === 1 ? "Positif (1)" : "Negatif (0)"}
                </span>
              </div>
            ) : (
              <span className="text-slate-600">
                Arahkan kursor ke titik pada grafik Beeswarm atau klik nama
                faktor untuk melihat detailnya di bawah.
              </span>
            )}
          </div>
        </div>
      </div>

      {/* 3. Interactive SHAP Dependence Plot */}
      {depData && depStats && (
        <div className="glass-panel min-w-0 rounded-3xl p-6">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold text-slate-900">
                3. Grafik Hubungan Faktor — {depData.label}
              </h2>
              <p className="text-sm text-slate-600">
                Menunjukkan hubungan non-linear nilai{" "}
                <strong className="text-[#0071e3]">{depData.label}</strong> terhadap
                kontribusi SHAP, diwarnai otomatis oleh fitur interaksi terkuat:{" "}
                <strong className="text-teal-700">
                  {depData.interaction_label}
                </strong>
                .
              </p>
            </div>

            <select
              value={selectedFeature}
              onChange={(e) => setSelectedFeature(e.target.value)}
              className="w-full max-w-full rounded-xl border border-slate-300 bg-white/95 px-4 py-2.5 text-sm font-medium text-slate-900 outline-none shadow-2xs focus:border-[#0071e3] sm:w-auto"
            >
              {data.feature_importance.map((f) => (
                <option key={f.feature} value={f.feature}>
                  {f.label} (|SHAP| = {f.mean_abs_shap.toFixed(4)})
                </option>
              ))}
            </select>
          </div>

          <div className="relative overflow-x-auto">
            <svg viewBox="0 0 820 310" className="w-full min-w-[560px]">
              {/* Axes & zero line */}
              {(() => {
                const padL = 70;
                const padR = 30;
                const padT = 20;
                const padB = 46;
                const w = 820 - padL - padR;
                const h = 310 - padT - padB;
                const yZero =
                  padT +
                  h *
                    (1 -
                      (0 - depStats.minS) / (depStats.maxS - depStats.minS));

                const mapX = (xVal: number | string) => {
                  if (depData.is_numeric) {
                    const num = Number(xVal);
                    return (
                      padL +
                      ((num - depStats.minX) / (depStats.maxX - depStats.minX)) *
                        w
                    );
                  }
                  const idx = depStats.categories.indexOf(String(xVal));
                  return (
                    padL +
                    ((idx - depStats.minX) / (depStats.maxX - depStats.minX)) * w
                  );
                };

                const mapY = (sVal: number) =>
                  padT +
                  h *
                    (1 -
                      (sVal - depStats.minS) /
                        (depStats.maxS - depStats.minS));

                return (
                  <g>
                    <line
                      x1={padL}
                      y1={padT}
                      x2={padL}
                      y2={padT + h}
                      stroke="rgba(15,23,42,0.2)"
                    />
                    <line
                      x1={padL}
                      y1={padT + h}
                      x2={padL + w}
                      y2={padT + h}
                      stroke="rgba(15,23,42,0.2)"
                    />
                    {yZero >= padT && yZero <= padT + h && (
                      <line
                        x1={padL}
                        y1={yZero}
                        x2={padL + w}
                        y2={yZero}
                        stroke="rgba(0,113,227,0.35)"
                        strokeDasharray="5 4"
                      />
                    )}

                    {/* Y ticks */}
                    {[depStats.minS, 0, depStats.maxS].map((yv, i) => (
                      <text
                        key={i}
                        x={padL - 8}
                        y={mapY(yv) + 4}
                        textAnchor="end"
                        fill="#334155"
                        fontSize={12}
                        fontFamily="monospace"
                      >
                        {yv.toFixed(2)}
                      </text>
                    ))}

                    {/* X ticks */}
                    {depData.is_numeric
                      ? [0, 0.25, 0.5, 0.75, 1].map((t, i) => {
                          const xv =
                            depStats.minX +
                            t * (depStats.maxX - depStats.minX);
                          return (
                            <text
                              key={i}
                              x={padL + t * w}
                              y={padT + h + 18}
                              textAnchor="middle"
                              fill="#334155"
                              fontSize={12}
                              fontFamily="monospace"
                            >
                              {xv.toFixed(1)}
                            </text>
                          );
                        })
                      : depStats.categories.map((cat) => (
                          <text
                            key={cat}
                            x={mapX(cat)}
                            y={padT + h + 18}
                            textAnchor="middle"
                            fill="#0f172a"
                            fontSize={12}
                          >
                            {cat.length > 16 ? `${cat.slice(0, 15)}…` : cat}
                          </text>
                        ))}

                    <text
                      x={padL + w / 2}
                      y={302}
                      textAnchor="middle"
                      fill="#0f172a"
                      fontSize={13}
                    >
                      {depData.label}
                      {depData.unit ? ` (${depData.unit})` : ""}
                    </text>

                    {depData.points.map((pt, idx) => {
                      const jitterX = depData.is_numeric
                        ? 0
                        : (((idx * 23) % 15) - 7) * 2.1;
                      return (
                        <circle
                          key={idx}
                          cx={mapX(pt.x) + jitterX}
                          cy={mapY(pt.shap)}
                          r={4.2}
                          fill={valueToColor(pt.color_norm)}
                          fillOpacity={0.85}
                          stroke="rgba(255,255,255,0.85)"
                          strokeWidth={0.8}
                          className="cursor-pointer transition-transform hover:scale-150"
                          onMouseEnter={() =>
                            setHoveredDep({
                              x: pt.x,
                              shap: pt.shap,
                              interRaw: pt.inter_raw,
                              interLabel: depData.interaction_label,
                              target: pt.target,
                            })
                          }
                          onMouseLeave={() => setHoveredDep(null)}
                        />
                      );
                    })}
                  </g>
                );
              })()}
            </svg>
          </div>

          <div className="mt-3 flex min-h-[44px] items-center justify-between rounded-xl border border-slate-900/10 bg-slate-50/90 px-4 py-2.5 font-mono text-xs sm:text-sm">
            {hoveredDep ? (
              <div className="flex flex-wrap items-center gap-4">
                <span className="text-slate-900">
                  {depData.label}:{" "}
                  <strong className="text-[#0071e3]">{hoveredDep.x}</strong>
                </span>
                <span
                  className={
                    hoveredDep.shap >= 0 ? "font-bold text-rose-700" : "font-bold text-[#0071e3]"
                  }
                >
                  SHAP: {hoveredDep.shap >= 0 ? "+" : ""}
                  {hoveredDep.shap.toFixed(4)}
                </span>
                <span className="text-teal-700 font-semibold">
                  {hoveredDep.interLabel}: {hoveredDep.interRaw}
                </span>
                <span className="text-slate-600">
                  Indikator Asli: {hoveredDep.target === 1 ? "Positif (1)" : "Negatif (0)"}
                </span>
              </div>
            ) : (
              <span className="text-slate-600">
                Arahkan kursor pada titik grafik untuk melihat nilai data,
                dampak SHAP, dan interaksi {depData.interaction_label}.
              </span>
            )}
          </div>
        </div>
      )}

      {/* 4. Patient Waterfall Explorer */}
      <div className="glass-panel rounded-3xl p-6">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-slate-900">
              4. Rincian Kontribusi Per Pasien (SHAP Waterfall)
            </h2>
            <p className="text-sm text-slate-600">
              Menampilkan bagaimana 16 fitur pasien menggeser skor dari Nilai Awal
              Dasar menuju Skor Akhir Model beserta Label Asli NHANES.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            {data.waterfalls.map((wf, idx) => (
              <button
                key={wf.case_label || idx}
                type="button"
                onClick={() => {
                  setUseLiveWaterfall(false);
                  setWaterfallIdx(idx);
                }}
                className={`rounded-xl border px-3.5 py-2 text-xs sm:text-sm font-semibold transition-colors ${
                  !useLiveWaterfall && waterfallIdx === idx
                    ? "border-[#0284c7] bg-[#0284c7] text-white shadow-xs"
                    : "border-sky-200/90 bg-white/75 text-slate-800 hover:border-[#0284c7]/50"
                }`}
              >
                {wf.case_label}
              </button>
            ))}
            {livePred && (
              <button
                type="button"
                onClick={() => setUseLiveWaterfall(true)}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs sm:text-sm font-bold transition-colors ${
                  useLiveWaterfall
                    ? "border-teal-600 bg-teal-600 text-white shadow-xs"
                    : "border-teal-300 bg-teal-50/90 text-teal-800 hover:border-teal-500"
                }`}
              >
                <Sparkles className="h-4 w-4" />
                <span>Data Input Terakhir Anda</span>
              </button>
            )}
          </div>
        </div>

        <ShapWaterfallChart waterfall={activeWaterfall} maxItems={12} />
      </div>

      <DisclaimerBanner compact />
    </div>
  );
}

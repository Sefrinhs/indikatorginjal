"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  Activity,
  ArrowRight,
  BrainCircuit,
  Cpu,
  Database,
  Layers,
  Microscope,
} from "lucide-react";
import { useEffect, useState } from "react";
import { getPerformance } from "@/lib/api";
import type { PerformancePayload } from "@/lib/types";
import DisclaimerBanner from "@/components/DisclaimerBanner";

const Kidney3DCanvas = dynamic(() => import("@/components/Kidney3DCanvas"), {
  ssr: false,
  loading: () => (
    <div className="glass-panel flex h-[420px] sm:h-[490px] w-full items-center justify-center rounded-3xl">
      <div className="flex flex-col items-center gap-3 text-[#0284c7]">
        <div className="h-10 w-10 animate-spin rounded-full border-2 border-sky-200 border-t-[#0284c7]" />
        <span className="text-sm font-semibold tracking-wide">
          Memuat Model Ginjal 3D...
        </span>
      </div>
    </div>
  ),
});

const MODEL_CARDS = [
  {
    key: "logistic_regression" as const,
    name: "Logistic Regression",
    badge: "Sensitivitas Deteksi Tinggi",
    accent: "border-sky-200/80",
    role: "Model statistik linear yang sensitif menangkap sinyal awal gangguan ginjal dengan pembobotan kelas seimbang.",
  },
  {
    key: "random_forest" as const,
    name: "Random Forest",
    badge: "Ketepatan Prediksi Tinggi",
    accent: "border-teal-200/80",
    role: "Ansambel 200 pohon keputusan untuk membaca interaksi non-linear antar hasil darah, tensi, dan usia.",
  },
  {
    key: "xgboost" as const,
    name: "XGBoost",
    badge: "Keseimbangan F1 & AP Terbaik",
    accent: "border-blue-200/80",
    role: "Algoritma gradient boosting dengan pembobotan kelas positif (scale_pos_weight = 4,85) untuk data tidak seimbang.",
  },
];

export default function HomePage() {
  const [perf, setPerf] = useState<PerformancePayload | null>(null);

  useEffect(() => {
    getPerformance()
      .then(setPerf)
      .catch(() => setPerf(null));
  }, []);

  return (
    <div className="relative overflow-hidden">
      {/* HERO SECTION */}
      <section className="mx-auto max-w-7xl px-4 pb-14 pt-8 sm:px-6 lg:px-8 lg:pt-12">
        <div className="grid items-center gap-10 lg:grid-cols-12">
          {/* Left Hero Copy */}
          <div className="space-y-7 lg:col-span-6">
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45 }}
              className="inline-flex items-center gap-2 rounded-full border border-sky-200/90 bg-white/75 backdrop-blur-xl px-4 py-1.5 text-sm font-semibold text-[#0284c7] shadow-2xs"
            >
              <Activity className="h-4 w-4 text-[#0284c7]" />
              <span>Skrining Indikator Ginjal · NHANES 2021–2023</span>
            </motion.div>

            <motion.h1
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.52, delay: 0.06 }}
              className="text-4xl font-bold tracking-tight text-slate-900 sm:text-5xl lg:text-[50px] lg:leading-[1.14]"
            >
              Deteksi Dini{" "}
              <span className="text-gradient-medical">
                Indikator Gangguan Ginjal
              </span>{" "}
              Berbasis AI
            </motion.h1>

            <motion.p
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.52, delay: 0.12 }}
              className="max-w-xl text-base leading-relaxed text-slate-700 sm:text-lg"
            >
              Analisis 16 faktor kesehatan dan demografi secara simultan menggunakan{" "}
              <strong className="text-[#0284c7]">Logistic Regression</strong>,{" "}
              <strong className="text-teal-700">Random Forest</strong>, dan{" "}
              <strong className="text-blue-700">XGBoost</strong> beserta rincian
              faktor yang berkontribusi terhadap prediksi model melalui{" "}
              <span className="font-bold text-slate-900">SHAP</span>.
            </motion.p>

            {/* Primary CTA Buttons */}
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.52, delay: 0.18 }}
              className="flex flex-wrap items-center gap-4"
            >
              <Link
                href="/classify"
                className="glow-cyan group inline-flex items-center gap-2.5 rounded-2xl bg-[#0284c7] px-7 py-4 text-base font-bold text-white transition-colors hover:bg-[#0369a1]"
              >
                <Activity className="h-5 w-5" />
                <span>Mulai Pemeriksaan</span>
                <ArrowRight className="h-5 w-5 transition-transform group-hover:translate-x-1" />
              </Link>

              <Link
                href="/shap"
                className="glass-panel glass-panel-hover inline-flex items-center gap-2.5 rounded-2xl px-6 py-4 text-base font-semibold text-slate-900"
              >
                <BrainCircuit className="h-5 w-5 text-[#0284c7]" />
                <span>Analisis SHAP</span>
              </Link>
            </motion.div>

            {/* Calm Clinical Telemetry Strip */}
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.55, delay: 0.24 }}
              className="grid grid-cols-1 gap-3.5 pt-2 sm:grid-cols-3"
            >
              <div className="glass-panel rounded-2xl p-4">
                <div className="flex items-center gap-2 text-xs font-semibold text-slate-500">
                  <Database className="h-4 w-4 text-[#0284c7]" />
                  <span>Peserta Studi</span>
                </div>
                <div className="mt-1.5 font-mono text-2xl font-bold text-slate-900">
                  5.552
                </div>
                <div className="text-xs font-medium text-[#0284c7]">
                  Dewasa NHANES
                </div>
              </div>

              <div className="glass-panel rounded-2xl p-4">
                <div className="flex items-center gap-2 text-xs font-semibold text-slate-500">
                  <Cpu className="h-4 w-4 text-teal-600" />
                  <span>Model Paralel</span>
                </div>
                <div className="mt-1.5 font-mono text-2xl font-bold text-slate-900">
                  3 Algoritma
                </div>
                <div className="text-xs font-medium text-teal-700">
                  LR · RF · XGBoost
                </div>
              </div>

              <div className="glass-panel rounded-2xl p-4">
                <div className="flex items-center gap-2 text-xs font-semibold text-slate-500">
                  <Microscope className="h-4 w-4 text-blue-600" />
                  <span>Skor ROC-AUC</span>
                </div>
                <div className="mt-1.5 font-mono text-2xl font-bold text-slate-900">
                  {perf
                    ? `${(perf.heldout_test.xgboost.roc_auc * 100).toFixed(1)}%`
                    : "—"}
                </div>
                <div className="text-xs font-medium text-blue-700">
                  Data Uji XGBoost
                </div>
              </div>
            </motion.div>
          </div>

          {/* Right 3D Interactive Kidney */}
          <motion.div
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.65, delay: 0.1 }}
            className="relative lg:col-span-6"
          >
            <Kidney3DCanvas />
          </motion.div>
        </div>
      </section>

      {/* TRI-ALGORITHM COMPARISON STRIP */}
      <section className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="mb-7 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <h2 className="text-2xl font-bold text-slate-900 sm:text-3xl">
              Perbandingan Tiga Model Klasifikasi
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Evaluasi terukur pada data penelitian NHANES 2021–2023.
            </p>
          </div>
          <Link
            href="/performance"
            className="inline-flex items-center gap-2 text-sm font-semibold text-[#0284c7] hover:text-sky-800"
          >
            <span>Lihat Grafik Performa Lengkap</span>
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        <div className="grid gap-5 md:grid-cols-3">
          {MODEL_CARDS.map((card) => {
            const cv = perf?.cv_5fold[card.key];
            const test = perf?.heldout_test[card.key];
            return (
              <div
                key={card.key}
                className={`glass-panel glass-panel-hover relative overflow-hidden rounded-3xl p-6 ${card.accent}`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="rounded-full border border-sky-200 bg-white/80 px-3 py-1 text-xs font-semibold text-[#0284c7]">
                    {card.badge}
                  </span>
                  <Layers className="h-5 w-5 text-[#0284c7]" />
                </div>
                <h3 className="mt-4 text-xl font-bold text-slate-900">{card.name}</h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-700">
                  {card.role}
                </p>

                <div className="mt-5 space-y-3 border-t border-sky-900/10 pt-4 font-mono">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-[#0284c7]">
                    Data Uji Terpisah (n = 1.111)
                  </div>
                  <div className="grid grid-cols-3 gap-3">
                    <div>
                      <div className="text-xs text-slate-600">ROC-AUC</div>
                      <div className="mt-0.5 text-base font-bold text-slate-900">
                        {test ? `${(test.roc_auc * 100).toFixed(2)}%` : "—"}
                      </div>
                    </div>
                    <div>
                      <div className="text-xs text-slate-600">Sensitivitas</div>
                      <div className="mt-0.5 text-base font-bold text-[#0284c7]">
                        {test ? `${(test.recall * 100).toFixed(2)}%` : "—"}
                      </div>
                    </div>
                    <div>
                      <div className="text-xs text-slate-600">F1-Score</div>
                      <div className="mt-0.5 text-base font-bold text-teal-700">
                        {test ? `${(test.f1 * 100).toFixed(2)}%` : "—"}
                      </div>
                    </div>
                  </div>
                  <div className="rounded-xl border border-sky-200/80 bg-white/70 px-3 py-2 text-xs text-slate-700">
                    <span className="font-semibold text-[#0284c7]">5-Fold CV (n = 4.441):</span>{" "}
                    {cv
                      ? `ROC ${(cv.roc_auc.mean * 100).toFixed(1)}% · Sens ${(cv.recall.mean * 100).toFixed(1)}% · AP ${(cv.pr_auc.mean * 100).toFixed(1)}%`
                      : "—"}
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        <div className="mt-8">
          <DisclaimerBanner />
        </div>
      </section>
    </div>
  );
}

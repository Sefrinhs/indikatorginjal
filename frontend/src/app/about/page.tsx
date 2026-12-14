"use client";

import { useCallback, useEffect, useState } from "react";
import {
  AlertCircle,
  Cpu,
  Database,
  GitBranch,
  Layers,
  Loader2,
  Microscope,
  RotateCcw,
  ShieldCheck,
} from "lucide-react";
import { getAbout } from "@/lib/api";
import type { AboutPayload, ModelKey } from "@/lib/types";
import DisclaimerBanner from "@/components/DisclaimerBanner";

const PIPELINE_STAGES = [
  {
    step: "01",
    title: "Pengumpulan Data NHANES 2021–2023",
    summary:
      "Penggabungan data demografi, pemeriksaan fisik (BMI & tekanan darah), tes laboratorium darah, serta riwayat diabetes & merokok menjadi 5.552 peserta dewasa (usia 18–80 tahun).",
    detail:
      "Target biner indikator_gangguan_ginjal berdistribusi 949 positif (17,09%) dan 4.603 negatif (82,91%), mencerminkan rasio ketidakseimbangan alami 1 : 4,85.",
  },
  {
    step: "02",
    title: "Pembersihan & Transformasi Pipeline (.joblib)",
    summary:
      "Normalisasi kode kategori sebelum memproses 11 fitur numerik dan 5 fitur kategorik menjadi 28 dimensi fitur numerik siap model.",
    detail:
      "Fitur numerik melalui imputasi median data latih + StandardScaler. Fitur kategorik melalui imputasi modus data latih + One-Hot Encoding (handle_unknown='ignore').",
  },
  {
    step: "03",
    title: "Pembagian Data 80/20 & Penanganan Data Tidak Seimbang",
    summary:
      "Data dipisah secara terstratifikasi menjadi 4.441 data latih dan 1.111 data uji terpisah (80% / 20%).",
    detail:
      "Ketidakseimbangan jumlah kasus positif ditangani di dalam algoritma: class_weight='balanced' untuk Logistic Regression & Random Forest, serta scale_pos_weight = 4,85112 untuk XGBoost.",
  },
  {
    step: "04",
    title: "Pelatihan 3 Model & Validasi Silang 5-Fold",
    summary:
      "Ketiga model dievaluasi memakai validasi silang 5-Fold pada 4.441 data latih dan disimpan utuh sebagai pipeline .joblib.",
    detail:
      "Menggabungkan model linear yang mudah ditafsirkan (Logistic Regression), ansambel 200 pohon (Random Forest), dan gradient boosting akurat (XGBoost).",
  },
  {
    step: "05",
    title: "Interpretasi Kontribusi SHAP & Website Interaktif",
    summary:
      "Integrasi FastAPI + Next.js + Three.js menjalankan prediksi tiga model sekaligus lengkap dengan rincian faktor yang berkontribusi terhadap prediksi model (SHAP) secara langsung.",
    detail:
      "Kontribusi SHAP dari 28 kolom encoding dijumlahkan secara aditif kembali ke 16 variabel kesehatan asli tanpa mengklaim hubungan sebab-akibat medis.",
  },
];

export default function AboutPage() {
  const [about, setAbout] = useState<AboutPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeStage, setActiveStage] = useState(0);

  const loadAbout = useCallback(() => {
    setLoading(true);
    setError(null);
    getAbout()
      .then(setAbout)
      .catch((err: unknown) => {
        setError(
          err instanceof Error
            ? err.message
            : "Gagal memuat metadata dataset dan arsitektur model."
        );
      })
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    const id = requestAnimationFrame(() => {
      loadAbout();
    });
    return () => cancelAnimationFrame(id);
  }, [loadAbout]);

  if (error && !about) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16 sm:px-6">
        <div className="glass-panel rounded-3xl border-rose-300 p-8 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-rose-200 bg-rose-50 text-rose-600">
            <AlertCircle className="h-6 w-6" />
          </div>
          <h2 className="mt-4 text-xl font-bold text-slate-900">
            Gagal Memuat Metadata Project
          </h2>
          <p className="mt-2 text-xs text-rose-700">{error}</p>
          <button
            type="button"
            onClick={loadAbout}
            className="mt-5 inline-flex items-center gap-2 rounded-xl border border-[#0284c7] bg-[#0284c7] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0369a1]"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Coba Lagi</span>
          </button>
        </div>
      </div>
    );
  }

  if (loading || !about) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <div className="flex items-center gap-3 font-mono text-base text-[#0284c7]">
          <Loader2 className="h-5 w-5 animate-spin" />
          <span>Memuat Informasi Dataset & Arsitektur Model...</span>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl space-y-8 px-4 py-10 sm:px-6 lg:px-8">
      {/* Header */}
      <div>
        <h1 className="text-3xl font-bold text-slate-900 sm:text-4xl">
          Tentang <span className="text-gradient-medical">Proyek & Studi NHANES</span>
        </h1>
        <p className="mt-2 max-w-3xl text-base leading-relaxed text-slate-700">
          Ringkasan kohort penelitian{" "}
          <strong className="text-slate-900">{about.dataset.name}</strong>,
          tahapan pemrosesan pipeline terlatih (<code className="font-mono">.joblib</code>),
          definisi target, serta keterbatasan metodologis penelitian.
        </p>
      </div>

      {/* Dataset Cohort KPIs */}
      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        <div className="glass-panel rounded-2xl p-5">
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-500">
            <Database className="h-4 w-4 text-[#0284c7]" />
            <span>Total Peserta</span>
          </div>
          <div className="mt-2 font-mono text-2xl sm:text-3xl font-bold text-slate-900">
            {about.dataset.total_samples.toLocaleString("id-ID")}
          </div>
          <div className="mt-1.5 text-sm text-slate-600">
            Latih {about.dataset.train_samples.toLocaleString("id-ID")} · Uji{" "}
            {about.dataset.test_samples.toLocaleString("id-ID")}
          </div>
        </div>

        <div className="glass-panel rounded-2xl p-5">
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-500">
            <Microscope className="h-4 w-4 text-rose-600" />
            <span>Indikator Positif</span>
          </div>
          <div className="mt-2 font-mono text-2xl sm:text-3xl font-bold text-rose-700">
            {about.dataset.positive_count.toLocaleString("id-ID")}
          </div>
          <div className="mt-1.5 text-sm text-slate-600">
            {(about.dataset.positive_rate * 100).toFixed(2)}% dari total data
          </div>
        </div>

        <div className="glass-panel rounded-2xl p-5">
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-500">
            <ShieldCheck className="h-4 w-4 text-teal-600" />
            <span>Rasio Ketimpangan</span>
          </div>
          <div className="mt-2 font-mono text-2xl sm:text-3xl font-bold text-teal-700">
            1 : {about.dataset.imbalance_ratio}
          </div>
          <div className="mt-1.5 text-sm text-slate-600">
            {about.dataset.negative_count.toLocaleString("id-ID")} data negatif
          </div>
        </div>

        <div className="glass-panel rounded-2xl p-5">
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-500">
            <Layers className="h-4 w-4 text-blue-600" />
            <span>Dimensi Fitur</span>
          </div>
          <div className="mt-2 font-mono text-2xl sm:text-3xl font-bold text-[#0284c7]">
            {about.dataset.n_features} → {about.dataset.n_transformed_features}
          </div>
          <div className="mt-1.5 text-sm text-slate-600">
            16 data asli → 28 fitur model
          </div>
        </div>
      </div>

      {/* Interactive 5-Stage Research Pipeline */}
      <div className="glass-panel rounded-3xl p-6">
        <div className="mb-5 flex items-center gap-2">
          <GitBranch className="h-5 w-5 text-[#0284c7]" />
          <h2 className="text-xl font-bold text-slate-900">
            Tahapan Pengembangan Model
          </h2>
        </div>

        <div className="grid gap-3 md:grid-cols-5">
          {PIPELINE_STAGES.map((st, idx) => {
            const active = activeStage === idx;
            return (
              <button
                key={st.step}
                type="button"
                onClick={() => setActiveStage(idx)}
                className={`rounded-2xl border p-4 text-left transition-all ${
                  active
                    ? "border-2 border-[#0284c7] bg-white/90 shadow-xs"
                    : "border-sky-200/80 bg-white/60 hover:border-[#0284c7]/50"
                }`}
              >
                <div className="font-mono text-xs font-bold text-[#0284c7]">
                  TAHAP {st.step}
                </div>
                <div className="mt-1.5 text-sm font-bold text-slate-900">
                  {st.title}
                </div>
              </button>
            );
          })}
        </div>

        <div className="mt-5 rounded-2xl border border-sky-200/80 bg-white/75 p-5 shadow-2xs">
          <div className="font-mono text-xs font-bold text-[#0284c7]">
            TAHAP {PIPELINE_STAGES[activeStage].step}
          </div>
          <h3 className="mt-1 text-lg font-bold text-slate-900">
            {PIPELINE_STAGES[activeStage].title}
          </h3>
          <p className="mt-2.5 text-sm sm:text-base leading-relaxed text-slate-800">
            {PIPELINE_STAGES[activeStage].summary}
          </p>
          <p className="mt-2 text-sm leading-relaxed text-slate-600">
            {PIPELINE_STAGES[activeStage].detail}
          </p>
        </div>
      </div>

      {/* Model Hyperparameters Read Directly From .joblib */}
      <div className="space-y-4">
        <div className="flex items-center gap-2">
          <Cpu className="h-5 w-5 text-[#0284c7]" />
          <h2 className="text-xl font-bold text-slate-900">
            Konfigurasi Model Terlatih (.joblib)
          </h2>
        </div>
        <div className="grid gap-5 md:grid-cols-3">
          {(["logistic_regression", "random_forest", "xgboost"] as ModelKey[]).map(
            (k) => {
              const cfg = about.model_configs[k];
              return (
                <div key={k} className="glass-panel min-w-0 rounded-3xl p-6">
                  <h3 className="text-lg font-bold text-slate-900">{cfg.name}</h3>
                  <div className="mt-4 space-y-2.5 font-mono text-sm">
                    {Object.entries(cfg.params).map(([pk, pv]) => (
                      <div
                        key={pk}
                        className="flex items-center justify-between gap-2 border-b border-sky-900/8 pb-2"
                      >
                        <span className="shrink-0 text-slate-600">{pk}</span>
                        <span className="min-w-0 truncate text-right font-semibold text-[#0284c7]" title={pv}>
                          {pv}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              );
            }
          )}
        </div>
      </div>

      {/* Biomarker Cohort Distribution Table */}
      <div className="glass-panel min-w-0 rounded-3xl p-6">
        <h2 className="text-xl font-bold text-slate-900">
          Profil Statistik Data Angka Kesehatan (NHANES 2021–2023)
        </h2>
        <p className="mt-1 text-sm text-slate-600">
          Perbandingan rata-rata kelompok indikator Positif vs Negatif beserta
          jumlah data kosong yang diisi nilai tengah oleh sistem.
        </p>

        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left font-mono text-sm">
            <thead>
              <tr className="border-b border-sky-200 text-slate-600">
                <th className="py-3 pr-4">Variabel</th>
                <th className="py-3 pr-4">Satuan</th>
                <th className="py-3 pr-4">Nilai Tengah</th>
                <th className="py-3 pr-4">Rata-rata Negatif (4.603)</th>
                <th className="py-3 pr-4">Rata-rata Positif (949)</th>
                <th className="py-3">Data Kosong Diisi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-sky-900/8">
              {Object.entries(about.dataset.numeric_stats).map(([col, st]) => (
                <tr key={col} className="hover:bg-white/75">
                  <td className="py-3 pr-4 font-sans font-bold text-slate-900">
                    {st.label}
                  </td>
                  <td className="py-3 pr-4 text-slate-600">{st.unit || "—"}</td>
                  <td className="py-3 pr-4 text-slate-900">
                    {st.overall_median}
                  </td>
                  <td className="py-3 pr-4 font-semibold text-teal-700">
                    {st.negative_mean}
                  </td>
                  <td className="py-3 pr-4 font-semibold text-rose-700">
                    {st.positive_mean}
                  </td>
                  <td className="py-3 font-semibold text-[#0284c7]">{st.missing}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Target Definition & eGFR/ACR Verification Transparency */}
      <div className="glass-panel rounded-3xl p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-xl font-bold text-slate-900">
            Definisi Target <code className="font-mono text-[#0284c7]">indikator_gangguan_ginjal</code> &amp; Status eGFR / ACR
          </h2>
          <span className="rounded-full border border-amber-300 bg-amber-50/90 px-3 py-1 font-mono text-xs font-semibold text-amber-800">
            Formula Mentah Tahap 1: Merujuk Dokumentasi Penelitian
          </span>
        </div>
        <p className="text-sm sm:text-base leading-relaxed text-slate-700">
          Variabel target biner <code className="font-mono font-semibold text-[#0284c7]">indikator_gangguan_ginjal</code>{" "}
          (<span className="font-mono">1</span> = positif pada{" "}
          <span className="font-mono">949</span> peserta / <span className="font-mono">17,09%</span>;{" "}
          <span className="font-mono">0</span> = negatif pada{" "}
          <span className="font-mono">4.603</span> peserta / <span className="font-mono">82,91%</span>) berasal
          dari dataset hasil pra-pemrosesan penelitian{" "}
          <code className="font-mono">CKD_NHANES_dataset_penelitian_tahap1.csv</code> pada kohort dewasa
          NHANES 2021–2023 (usia 18–80 tahun).
        </p>
        <div className="grid gap-4 md:grid-cols-2 text-sm leading-relaxed">
          <div className="rounded-2xl border border-sky-200/80 bg-white/75 p-4 text-slate-700 shadow-2xs">
            <div className="font-bold text-teal-700">
              Pencegahan Kebocoran Target (Terverifikasi di Repositori)
            </div>
            <p className="mt-1.5 text-slate-700">
              Dalam standar epidemiologi ginjal (KDIGO/NHANES), penanda indikator gangguan ginjal
              ditentukan dari penurunan estimasi laju filtrasi glomerulus (<strong>eGFR</strong>)
              dan/atau peningkatan rasio albumin-kreatinin urin (<strong>ACR / albuminuria</strong>).
              Seluruh variabel pembentuk label langsung tersebut (kreatinin serum, eGFR, albumin urin,
              kreatinin urin, dan ACR) <strong>telah dikeluarkan sepenuhnya dari 16 fitur input</strong>,
              dan parameter <code className="font-mono">SimpleImputer</code> serta{" "}
              <code className="font-mono">StandardScaler</code> terbukti hanya di-<em>fit</em> pada
              4.441 data latih (selisih <span className="font-mono">0,00</span>).
            </p>
          </div>
          <div className="rounded-2xl border border-amber-300/90 bg-amber-50/75 p-4 text-slate-800 shadow-2xs">
            <div className="font-bold text-amber-900">
              Status Verifikasi Rumus eGFR &amp; Ambang ACR
            </div>
            <p className="mt-1.5 text-slate-700">
              File mentah NHANES (<code className="font-mono">.XPT</code>) dan notebook pra-pemrosesan
              Tahap 1 pembentuk kolom <code className="font-mono">indikator_gangguan_ginjal</code> tidak
              disimpan di dalam repositori aplikasi web ini. Oleh karena itu, persamaan eGFR spesifik
              (misalnya CKD-EPI 2021) dan ambang potong persis saat konstruksi label awal berstatus{" "}
              <strong className="text-amber-900">tidak diverifikasi ulang dari kode website saja</strong>{" "}
              dan mengacu langsung pada laporan/notebook eksperimen penelitian.
            </p>
          </div>
        </div>
      </div>

      {/* Research Limitations & Critical Model Notes */}
      <div className="glass-panel rounded-3xl p-6 space-y-4">
        <div className="flex items-center gap-2">
          <AlertCircle className="h-5 w-5 text-amber-600" />
          <h2 className="text-xl font-bold text-slate-900">
            Keterbatasan Penelitian &amp; Catatan Kritis Interpretasi
          </h2>
        </div>
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3 text-sm leading-relaxed">
          <div className="rounded-2xl border border-sky-200/80 bg-white/75 p-4 shadow-2xs">
            <div className="font-bold text-[#0284c7]">1. Desain Potong-Lintang &amp; Bias NHANES</div>
            <p className="mt-1.5 text-slate-700">
              Data NHANES 2021–2023 bersifat <em>cross-sectional</em> (pengukuran tunggal, bukan
              pemantauan klinis ≥3 bulan) pada populasi sipil Amerika Serikat, dengan potensi bias
              pelaporan mandiri pada variabel kuesioner serta data kosong (mis. rasio pendapatan{" "}
              <span className="font-mono">750</span> baris) yang diimputasi dengan median/modus data latih.
            </p>
          </div>
          <div className="rounded-2xl border border-sky-200/80 bg-white/75 p-4 shadow-2xs">
            <div className="font-bold text-[#0284c7]">2. Ketidakseimbangan Kelas (1 : 4,85)</div>
            <p className="mt-1.5 text-slate-700">
              Proporsi indikator positif hanya <span className="font-mono">17,09%</span> (
              <span className="font-mono">949</span> vs <span className="font-mono">4.603</span>).
              Akibatnya, akurasi tinggi tidak menjamin sensitivitas deteksi, dan nilai{" "}
              <em>Precision</em> kelas positif berada pada rentang moderat (
              <span className="font-mono">35,73%–65,91%</span> pada data uji).
            </p>
          </div>
          <div className="rounded-2xl border border-sky-200/80 bg-white/75 p-4 shadow-2xs">
            <div className="font-bold text-[#0284c7]">3. Sensitivitas Random Forest Rendah</div>
            <p className="mt-1.5 text-slate-700">
              Meskipun Random Forest meraih akurasi (<span className="font-mono">85,42%</span>) dan
              presisi (<span className="font-mono">65,91%</span>) tertinggi pada data uji, sensitivitasnya
              hanya <span className="font-mono">30,53%</span> (<span className="font-mono">58</span> TP
              vs <span className="font-mono">132</span> FN), jauh di bawah Logistic Regression (
              <span className="font-mono">70,53%</span>) dan XGBoost (<span className="font-mono">62,63%</span>).
            </p>
          </div>
          <div className="rounded-2xl border border-sky-200/80 bg-white/75 p-4 shadow-2xs">
            <div className="font-bold text-[#0284c7]">4. Tidak Ada Validasi Eksternal</div>
            <p className="mt-1.5 text-slate-700">
              Seluruh evaluasi menggunakan 5-Fold Cross-Validation (<span className="font-mono">n = 4.441</span>)
              dan Held-Out Test (<span className="font-mono">n = 1.111</span>) dari kohort NHANES 2021–2023;
              model belum diuji pada populasi pasien rumah sakit/klinik di Indonesia.
            </p>
          </div>
          <div className="rounded-2xl border border-sky-200/80 bg-white/75 p-4 shadow-2xs">
            <div className="font-bold text-[#0284c7]">5. Skor Probabilitas Belum Dikalibrasi</div>
            <p className="mt-1.5 text-slate-700">
              Pembobotan <code className="font-mono">class_weight=&apos;balanced&apos;</code> dan{" "}
              <code className="font-mono">scale_pos_weight = 4,85112</code> meningkatkan deteksi kelas
              positif namun menggeser distribusi <code className="font-mono">predict_proba</code> tanpa
              kalibrasi pasca-latih, sehingga skor output bukan peluang penyakit klinis sesungguhnya.
            </p>
          </div>
          <div className="rounded-2xl border border-amber-300/90 bg-amber-50/75 p-4 shadow-2xs">
            <div className="font-bold text-amber-900">6. Bukan Alat Diagnosis Medis &amp; Non-Kausal</div>
            <p className="mt-1.5 text-slate-700">
              Website ini adalah media demonstrasi penelitian perbandingan algoritma Machine Learning.
              Nilai SHAP tidak membuktikan hubungan sebab-akibat biologis, dan hasil klasifikasi bukan
              pengganti diagnosis dokter maupun uji laboratorium eGFR dan ACR.
            </p>
          </div>
        </div>
      </div>

      <DisclaimerBanner />
    </div>
  );
}

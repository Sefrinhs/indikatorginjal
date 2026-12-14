"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import {
  Activity,
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  FlaskConical,
  HeartPulse,
  RotateCcw,
  UserCheck,
  Loader2,
} from "lucide-react";
import { getMetadata, runPrediction, saveLatestPrediction } from "@/lib/api";
import type { FeatureMeta, PatientPayload, PresetProfile } from "@/lib/types";
import DisclaimerBanner from "@/components/DisclaimerBanner";

const DEFAULT_INPUT: PatientPayload = {
  age: 52,
  gender: "Male",
  ethnicity: "Non-Hispanic White",
  education_level: "4",
  poverty_income_ratio: 2.5,
  bmi: 27.4,
  bp_systolic: 126,
  bp_diastolic: 78,
  blood_urea_nitrogen: 15,
  albumin_serum: 4.1,
  phosphorus: 3.5,
  bicarbonate: 25,
  calcium: 9.4,
  uric_acid: 5.4,
  diabetes_diagnosed: "2",
  ever_smoked: "2",
};

const GROUPS: {
  id: FeatureMeta["group"];
  title: string;
  subtitle: string;
  icon: typeof UserCheck;
  accent: string;
}[] = [
  {
    id: "demographics",
    title: "Data Diri & Sosial Ekonomi",
    subtitle: "5 data dasar usia, jenis kelamin, pendidikan & pendapatan",
    icon: UserCheck,
    accent: "text-[#0284c7] border-sky-200 bg-white/80",
  },
  {
    id: "vitals",
    title: "Tekanan Darah & Ukuran Tubuh",
    subtitle: "Indeks Massa Tubuh (BMI) dan tekanan darah atas/bawah",
    icon: HeartPulse,
    accent: "text-teal-700 border-teal-200 bg-white/80",
  },
  {
    id: "renal_panel",
    title: "Hasil Laboratorium Darah & Ginjal",
    subtitle: "6 hasil tes darah fungsi ginjal dan elektrolit tubuh",
    icon: FlaskConical,
    accent: "text-blue-700 border-blue-200 bg-white/80",
  },
  {
    id: "history",
    title: "Riwayat Penyakit & Kebiasaan",
    subtitle: "Riwayat kencing manis (diabetes) dan kebiasaan merokok",
    icon: Activity,
    accent: "text-indigo-700 border-indigo-200 bg-white/80",
  },
];

export default function ClassifyPage() {
  const router = useRouter();
  const [form, setForm] = useState<PatientPayload>(DEFAULT_INPUT);
  const [features, setFeatures] = useState<FeatureMeta[]>([]);
  const [presets, setPresets] = useState<PresetProfile[]>([]);
  const [loadingMeta, setLoadingMeta] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [apiError, setApiError] = useState<string | null>(null);
  const [activePreset, setActivePreset] = useState<string | null>(null);

  useEffect(() => {
    getMetadata()
      .then((res) => {
        setFeatures(res.features);
        setPresets(res.presets);
      })
      .catch((err) => {
        setApiError(err instanceof Error ? err.message : "Gagal memuat data formulir dari server.");
      })
      .finally(() => setLoadingMeta(false));
  }, []);

  const validationErrors = useMemo(() => {
    const errs: Record<string, string> = {};
    for (const f of features) {
      if (f.type === "number") {
        const val = Number(form[f.name as keyof PatientPayload]);
        if (Number.isNaN(val)) {
          errs[f.name] = "Nilai numerik wajib diisi.";
        } else if (f.min !== undefined && val < f.min) {
          errs[f.name] = `Minimum ${f.min}${f.unit ? ` ${f.unit}` : ""}`;
        } else if (f.max !== undefined && val > f.max) {
          errs[f.name] = `Maksimum ${f.max}${f.unit ? ` ${f.unit}` : ""}`;
        }
      }
    }
    if (form.bp_diastolic >= form.bp_systolic) {
      errs.bp_diastolic = "Tekanan diastolik harus lebih rendah dari sistolik.";
    }
    return errs;
  }, [features, form]);

  const isValid = Object.keys(validationErrors).length === 0;

  const handleNumberChange = (name: keyof PatientPayload, raw: string) => {
    setActivePreset(null);
    const num = raw === "" ? NaN : Number(raw);
    setForm((prev) => ({ ...prev, [name]: num }));
  };

  const handleSelectChange = (name: keyof PatientPayload, value: string) => {
    setActivePreset(null);
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const applyPreset = (preset: PresetProfile) => {
    setActivePreset(preset.id);
    setForm(preset.values);
    setApiError(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isValid) return;
    setSubmitting(true);
    setApiError(null);
    try {
      const result = await runPrediction(form);
      saveLatestPrediction(result);
      router.push("/result");
    } catch (err) {
      setApiError(
        err instanceof Error
          ? err.message
          : "Gagal menjalankan inferensi pada FastAPI backend."
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-7xl space-y-8 px-4 py-10 sm:px-6 lg:px-8">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
        <div>
          <h1 className="text-3xl font-bold text-slate-900 sm:text-4xl">
            Formulir Skrining{" "}
            <span className="text-gradient-medical">Indikator Ginjal</span>
          </h1>
          <p className="mt-2 max-w-2xl text-base leading-relaxed text-slate-700">
            Lengkapi 16 data kesehatan berikut atau pilih contoh pasien nyata di
            bawah untuk menjalankan prediksi tiga model AI secara bersamaan.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setForm(DEFAULT_INPUT);
            setActivePreset(null);
            setApiError(null);
          }}
          className="glass-panel glass-panel-hover inline-flex items-center gap-2 self-start rounded-xl px-4 py-2.5 text-sm font-semibold text-slate-800"
        >
          <RotateCcw className="h-4 w-4 text-[#0284c7]" />
          <span>Kembalikan Nilai Awal</span>
        </button>
      </div>

      {/* Real NHANES Archetype Presets */}
      <div className="glass-panel rounded-3xl p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              Contoh Profil Pasien Nyata (NHANES 2021–2023)
            </h2>
            <p className="mt-0.5 text-sm text-slate-600">
              Klik salah satu profil untuk mengisi 16 kolom secara otomatis.
            </p>
          </div>
          {loadingMeta && (
            <span className="inline-flex items-center gap-2 text-sm text-[#0284c7]">
              <Loader2 className="h-4 w-4 animate-spin" />
              Memuat formulir...
            </span>
          )}
        </div>

        <div className="grid gap-4 md:grid-cols-3">
          {presets.map((p) => {
            const selected = activePreset === p.id;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => applyPreset(p)}
                className={`rounded-2xl border p-4 text-left backdrop-blur-md transition-all ${
                  selected
                    ? "border-2 border-[#0284c7] bg-white/90 shadow-sm"
                    : "border-sky-200/80 bg-white/60 hover:border-[#0284c7]/50 hover:bg-white/85"
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-sm font-bold text-slate-900">{p.title}</span>
                  <span
                    className={`rounded-full px-2.5 py-0.5 font-mono text-xs font-semibold ${
                      p.actual_indicator === 1
                        ? "border border-rose-200 bg-rose-50/90 text-rose-700"
                        : "border border-teal-200 bg-teal-50/90 text-teal-700"
                    }`}
                  >
                    Data Asli: {p.actual_indicator === 1 ? "Positif (1)" : "Negatif (0)"}
                  </span>
                </div>
                <p className="mt-1.5 text-xs sm:text-sm leading-relaxed text-slate-600">
                  {p.subtitle}
                </p>
              </button>
            );
          })}
        </div>
      </div>

      {/* Form Clusters */}
      <form onSubmit={handleSubmit} className="space-y-6">
        <div className="grid gap-6 lg:grid-cols-2">
          {GROUPS.map((grp, gIdx) => {
            const Icon = grp.icon;
            const grpFeatures = features.filter((f) => f.group === grp.id);
            return (
              <motion.div
                key={grp.id}
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.35, delay: gIdx * 0.05 }}
                className="glass-panel rounded-3xl p-6"
              >
                <div className="mb-5 flex items-center gap-3.5 border-b border-sky-900/10 pb-4">
                  <div
                    className={`flex h-11 w-11 items-center justify-center rounded-xl border ${grp.accent}`}
                  >
                    <Icon className="h-5 w-5" />
                  </div>
                  <div>
                    <h2 className="text-lg font-bold text-slate-900">
                      {grp.title}
                    </h2>
                    <p className="text-sm text-slate-600">{grp.subtitle}</p>
                  </div>
                </div>

                <div className="grid gap-5 sm:grid-cols-2">
                  {grpFeatures.map((feat) => {
                    const key = feat.name as keyof PatientPayload;
                    const err = validationErrors[feat.name];
                    const val = form[key];

                    return (
                      <div
                        key={feat.name}
                        className={`space-y-2 ${
                          feat.name === "ethnicity" || feat.name === "education_level"
                            ? "sm:col-span-2"
                            : ""
                        }`}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <label
                            htmlFor={feat.name}
                            className="text-sm font-semibold text-slate-900"
                          >
                            {feat.label}
                          </label>
                          {feat.normal_range && (
                            <span className="font-mono text-xs font-medium text-[#0284c7]">
                              Normal: {feat.normal_range}
                            </span>
                          )}
                        </div>

                        {feat.type === "select" ? (
                          <select
                            id={feat.name}
                            value={String(val)}
                            onChange={(e) => handleSelectChange(key, e.target.value)}
                            className="w-full rounded-xl border border-sky-200 bg-white/80 backdrop-blur-md px-4 py-3 text-base text-slate-900 outline-none shadow-2xs transition-colors focus:border-[#0284c7]"
                          >
                            {feat.options?.map((opt) => (
                              <option key={opt.value} value={opt.value}>
                                {opt.label}
                              </option>
                            ))}
                          </select>
                        ) : (
                          <div className="relative">
                            <input
                              id={feat.name}
                              type="number"
                              step={feat.step ?? "any"}
                              min={feat.min}
                              max={feat.max}
                              value={Number.isNaN(Number(val)) ? "" : Number(val)}
                              onChange={(e) => handleNumberChange(key, e.target.value)}
                              className={`w-full rounded-xl border bg-white/80 backdrop-blur-md px-4 py-3 pr-20 font-mono text-base font-semibold text-slate-900 outline-none shadow-2xs transition-colors ${
                                err
                                  ? "border-rose-500 focus:border-rose-600"
                                  : "border-sky-200 focus:border-[#0284c7]"
                              }`}
                            />
                            {feat.unit && (
                              <span className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 font-mono text-xs font-semibold text-slate-500">
                                {feat.unit}
                              </span>
                            )}
                          </div>
                        )}

                        {err ? (
                          <p className="flex items-center gap-1.5 text-xs sm:text-sm font-medium text-rose-700">
                            <AlertCircle className="h-4 w-4 shrink-0" />
                            <span>{err}</span>
                          </p>
                        ) : (
                          <p className="text-xs leading-snug text-slate-500">
                            {feat.description}
                          </p>
                        )}
                      </div>
                    );
                  })}
                </div>
              </motion.div>
            );
          })}
        </div>

        {apiError && (
          <div className="rounded-2xl border border-rose-300 bg-rose-50/90 px-5 py-4 text-sm text-rose-800 shadow-xs">
            <strong>Terjadi Kesalahan:</strong> {apiError}
          </div>
        )}

        {/* Submit Action Bar */}
        <div className="glass-panel flex flex-col items-start justify-between gap-4 rounded-3xl p-6 sm:flex-row sm:items-center">
          <div className="flex items-center gap-3.5">
            {isValid ? (
              <CheckCircle2 className="h-6 w-6 shrink-0 text-teal-600" />
            ) : (
              <AlertCircle className="h-6 w-6 shrink-0 text-amber-600" />
            )}
            <div>
              <div className="text-base font-bold text-slate-900">
                {isValid
                  ? "16 Data Valid · Siap Dianalisis"
                  : "Periksa data yang belum memenuhi batas nilai wajar"}
              </div>
              <div className="text-sm text-slate-600">
                Menjalankan Logistic Regression, Random Forest, XGBoost &amp; SHAP.
              </div>
            </div>
          </div>

          <button
            type="submit"
            disabled={!isValid || submitting || loadingMeta}
            className="glow-cyan inline-flex w-full items-center justify-center gap-2.5 rounded-2xl bg-[#0284c7] px-8 py-4 text-base font-bold text-white transition-colors hover:bg-[#0369a1] disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto"
          >
            {submitting ? (
              <>
                <Loader2 className="h-5 w-5 animate-spin" />
                <span>Sedang Menganalisis 3 Model + SHAP...</span>
              </>
            ) : (
              <>
                <Activity className="h-5 w-5" />
                <span>Jalankan Klasifikasi 3 Model</span>
                <ArrowRight className="h-5 w-5" />
              </>
            )}
          </button>
        </div>
      </form>

      <DisclaimerBanner compact />
    </div>
  );
}

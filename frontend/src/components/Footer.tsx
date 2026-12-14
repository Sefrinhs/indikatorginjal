import Link from "next/link";

export default function Footer() {
  return (
    <footer className="relative z-10 mt-16 border-t border-sky-900/10 bg-[#eef6ff]/70 backdrop-blur-2xl">
      <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-4 px-4 py-7 text-sm text-slate-600 sm:flex-row sm:items-center sm:px-6 lg:px-8">
        <div>
          <span className="font-bold text-slate-900">NephroAI</span> · Klasifikasi
          Indikator Gangguan Ginjal (NHANES 2021–2023) ·{" "}
          <span className="text-slate-700 font-medium">
            Untuk edukasi &amp; riset, bukan diagnosis medis.
          </span>
        </div>
        <div className="flex flex-wrap gap-5 font-medium">
          <Link href="/classify" className="text-[#0284c7] hover:text-sky-800 underline-offset-4 hover:underline">
            Klasifikasi
          </Link>
          <Link href="/performance" className="text-[#0284c7] hover:text-sky-800 underline-offset-4 hover:underline">
            Performa Model
          </Link>
          <Link href="/shap" className="text-[#0284c7] hover:text-sky-800 underline-offset-4 hover:underline">
            Analisis SHAP
          </Link>
          <Link href="/about" className="text-[#0284c7] hover:text-sky-800 underline-offset-4 hover:underline">
            Tentang Proyek
          </Link>
        </div>
      </div>
    </footer>
  );
}

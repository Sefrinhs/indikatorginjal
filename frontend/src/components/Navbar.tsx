"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import {
  Activity,
  BarChart3,
  BookOpen,
  BrainCircuit,
  ClipboardCheck,
  Menu,
  Sparkles,
  X,
} from "lucide-react";
import { getHealth } from "@/lib/api";

const NAV_ITEMS = [
  { href: "/", label: "Beranda", icon: Sparkles },
  { href: "/classify", label: "Klasifikasi", icon: ClipboardCheck },
  { href: "/result", label: "Hasil Prediksi", icon: Activity },
  { href: "/performance", label: "Performa Model", icon: BarChart3 },
  { href: "/shap", label: "Analisis SHAP", icon: BrainCircuit },
  { href: "/about", label: "Tentang Proyek", icon: BookOpen },
];

export default function Navbar() {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [apiOnline, setApiOnline] = useState<boolean | null>(null);

  useEffect(() => {
    let mounted = true;
    getHealth()
      .then((res) => {
        if (mounted) setApiOnline(res.status === "ok");
      })
      .catch(() => {
        if (mounted) setApiOnline(false);
      });
    return () => {
      mounted = false;
    };
  }, []);

  return (
    <header className="sticky top-0 z-50 border-b border-sky-900/10 bg-[#eef6ff]/72 backdrop-blur-2xl shadow-[0_2px_16px_rgba(2,132,199,0.06)]">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3 sm:px-6 lg:px-8">
        <Link href="/" className="group flex items-center gap-3 shrink-0">
          <div className="relative flex h-10 w-10 items-center justify-center rounded-xl border border-sky-200/90 bg-white/80 backdrop-blur-md shadow-2xs">
            <Activity className="h-5 w-5 text-[#0284c7] transition-transform duration-300 group-hover:scale-110" />
            <span className="absolute -right-1 -top-1 flex h-2.5 w-2.5">
              <span
                className={`relative inline-flex h-2.5 w-2.5 rounded-full border border-white ${
                  apiOnline === false
                    ? "bg-rose-500"
                    : apiOnline === true
                    ? "bg-emerald-500"
                    : "bg-amber-400"
                }`}
              />
            </span>
          </div>
          <div>
            <span className="text-base font-bold tracking-tight text-slate-900 sm:text-lg">
              Nephro<span className="text-[#0284c7]">AI</span>
            </span>
            <p className="text-[11px] text-slate-600">
              Skrining Indikator Ginjal
            </p>
          </div>
        </Link>

        <nav className="hidden items-center gap-1 lg:flex rounded-2xl border border-sky-900/10 bg-sky-900/[0.045] p-1 backdrop-blur-md">
          {NAV_ITEMS.map((item) => {
            const active = pathname === item.href;
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center gap-2 rounded-xl px-3.5 py-2 text-sm font-semibold transition-all duration-150 ${
                  active
                    ? "border border-[#0284c7] bg-[#0284c7] text-white shadow-xs"
                    : "border border-transparent text-slate-700 hover:bg-white/75 hover:text-[#0369a1]"
                }`}
              >
                <Icon
                  className={`h-4 w-4 ${
                    active ? "text-white" : "text-[#0284c7]"
                  }`}
                />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="flex items-center gap-3 shrink-0">
          <div className="hidden items-center gap-2 rounded-full border border-sky-200/90 bg-white/75 backdrop-blur-md px-3.5 py-1.5 text-xs font-medium shadow-2xs sm:flex">
            <span
              className={`h-2 w-2 rounded-full ${
                apiOnline === true
                  ? "bg-emerald-500"
                  : apiOnline === false
                  ? "bg-rose-500"
                  : "bg-amber-400"
              }`}
            />
            <span className="text-slate-700">
              {apiOnline === true
                ? "Sistem Siap"
                : apiOnline === false
                ? "Server Offline"
                : "Menghubungkan..."}
            </span>
          </div>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-sky-200 bg-white/80 text-slate-800 shadow-2xs lg:hidden"
            aria-label="Buka atau tutup menu navigasi"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <div className="border-t border-sky-900/10 bg-[#eef6ff]/95 backdrop-blur-2xl px-4 py-4 lg:hidden">
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {NAV_ITEMS.map((item) => {
              const active = pathname === item.href;
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileOpen(false)}
                  className={`flex items-center gap-2.5 rounded-xl px-4 py-3 text-sm font-semibold transition-colors ${
                    active
                      ? "border border-[#0284c7] bg-[#0284c7] text-white"
                      : "border border-sky-200/80 bg-white/75 text-slate-800"
                  }`}
                >
                  <Icon
                    className={`h-4 w-4 ${
                      active ? "text-white" : "text-[#0284c7]"
                    }`}
                  />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </div>
        </div>
      )}
    </header>
  );
}

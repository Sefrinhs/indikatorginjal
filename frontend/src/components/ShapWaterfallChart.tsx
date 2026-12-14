"use client";

import { useState } from "react";
import type { ShapWaterfall } from "@/lib/types";
import { ArrowDownRight, ArrowUpRight } from "lucide-react";

export default function ShapWaterfallChart({
  waterfall,
  maxItems = 12,
}: {
  waterfall: ShapWaterfall;
  maxItems?: number;
}) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const items = waterfall.contributions.slice(0, maxItems);
  const maxAbs = Math.max(0.05, ...items.map((c) => c.abs_shap));

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-sky-200/80 bg-white/75 backdrop-blur-md px-4 py-3 text-sm shadow-2xs">
        <div className="flex flex-wrap items-center gap-4">
          <div>
            <span className="text-slate-600">Nilai Awal Dasar: </span>
            <span className="font-mono font-bold text-slate-900">
              {waterfall.base_value.toFixed(4)}
            </span>
          </div>
          <div>
            <span className="text-slate-600">Skor Akhir Model: </span>
            <span className="font-mono font-bold text-[#0284c7]">
              {waterfall.output_value.toFixed(4)}
            </span>
          </div>
          <div>
            <span className="text-slate-600">Skala: </span>
            <span className="font-mono font-semibold text-teal-700">
              {waterfall.space === "probability" ? "probabilitas" : waterfall.space}
            </span>
          </div>
          {waterfall.actual_target !== undefined && (
            <span
              className={`rounded-full border px-2.5 py-0.5 font-mono text-xs font-semibold ${
                waterfall.actual_target === 1
                  ? "border-rose-200 bg-rose-50/90 text-rose-700"
                  : "border-teal-200 bg-teal-50/90 text-teal-700"
              }`}
            >
              Label Asli NHANES:{" "}
              {waterfall.actual_target === 1 ? "Positif (1)" : "Negatif (0)"}
            </span>
          )}
        </div>
        <div className="font-mono text-sm">
          <span className="text-slate-600">Skor Output Model: </span>
          <span className="font-bold text-slate-900">
            {(waterfall.predicted_probability * 100).toFixed(1)}%
          </span>
        </div>
      </div>

      <div className="space-y-2">
        {items.map((item, idx) => {
          const isPositive = item.shap_value >= 0;
          const pct = Math.min(100, (item.abs_shap / maxAbs) * 100);
          const isHovered = hoveredIdx === idx;

          return (
            <div
              key={item.feature}
              onMouseEnter={() => setHoveredIdx(idx)}
              onMouseLeave={() => setHoveredIdx(null)}
              className={`group grid grid-cols-12 items-center gap-3 rounded-xl border px-3.5 py-2.5 transition-colors ${
                isHovered
                  ? "border-[#0284c7]/50 bg-sky-50/85"
                  : "border-sky-900/10 bg-white/70"
              }`}
            >
              {/* Feature Name + Patient Value */}
              <div className="col-span-5 sm:col-span-4">
                <div className="truncate text-sm font-semibold text-slate-900">
                  {item.label}
                </div>
                <div className="font-mono text-xs text-slate-600">
                  nilai ={" "}
                  <span className="font-semibold text-[#0284c7]">
                    {item.value === "Female"
                      ? "Perempuan"
                      : item.value === "Male"
                      ? "Laki-laki"
                      : item.value}
                    {item.unit ? ` ${item.unit}` : ""}
                  </span>
                </div>
              </div>

              {/* Solid High-Contrast Diverging Bar */}
              <div className="col-span-4 sm:col-span-5 flex items-center">
                <div className="relative h-5 w-full overflow-hidden rounded-md bg-sky-100/80">
                  <div className="absolute bottom-0 left-1/2 top-0 w-0.5 bg-slate-400" />
                  <div
                    className={`absolute bottom-1 top-1 rounded-sm transition-all duration-300 ${
                      isPositive ? "left-1/2 bg-rose-500" : "right-1/2 bg-[#0284c7]"
                    }`}
                    style={{ width: `${pct * 0.48}%` }}
                  />
                </div>
              </div>

              {/* Signed SHAP Value */}
              <div className="col-span-3 flex items-center justify-end gap-1 font-mono text-sm font-bold">
                {isPositive ? (
                  <ArrowUpRight className="h-4 w-4 text-rose-600" />
                ) : (
                  <ArrowDownRight className="h-4 w-4 text-[#0284c7]" />
                )}
                <span className={isPositive ? "text-rose-700" : "text-[#0284c7]"}>
                  {isPositive ? "+" : ""}
                  {item.shap_value.toFixed(4)}
                </span>
              </div>
            </div>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
        <div className="flex flex-wrap items-center gap-4">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm bg-rose-500" />
            <span>Meningkatkan skor (+)</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm bg-[#0284c7]" />
            <span>Menurunkan skor (−)</span>
          </span>
        </div>
        <span className="font-mono">
          {items.length} faktor teratas dari {waterfall.contributions.length} variabel
        </span>
      </div>
      <p className="text-xs leading-relaxed text-slate-500">
        Nilai Awal Dasar + total kontribusi 16 variabel = Skor Akhir Model (
        {waterfall.space === "probability" ? "probabilitas" : "log-odds sebelum sigmoid"}
        ); nilai SHAP bukan bukti sebab-akibat medis.
      </p>
    </div>
  );
}

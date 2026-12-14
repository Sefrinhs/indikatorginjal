import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import ParticleField from "@/components/ParticleField";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "NephroAI — Klasifikasi Indikator Gangguan Ginjal (NHANES 2021–2023)",
  description:
    "Platform kecerdasan medis untuk mengklasifikasikan indikator risiko gangguan ginjal menggunakan Logistic Regression, Random Forest, XGBoost, dan penjelasan SHAP.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="id"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-screen flex flex-col bg-[#eaf3fc] text-[#0f253e] selection:bg-sky-600/15 selection:text-sky-800">
        {/* Soft ambient solid-color glass orbs behind frosted panels (no CSS gradients) */}
        <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
          <div className="absolute -left-24 -top-24 h-96 w-96 rounded-full bg-sky-300/35 blur-3xl" />
          <div className="absolute right-[-6rem] top-1/4 h-[28rem] w-[28rem] rounded-full bg-blue-300/25 blur-3xl" />
          <div className="absolute bottom-[-6rem] left-1/3 h-80 w-80 rounded-full bg-cyan-200/40 blur-3xl" />
        </div>
        <div className="bg-medical-grid pointer-events-none fixed inset-0 z-0" />
        <ParticleField />
        <Navbar />
        <main className="relative z-10 flex-1">{children}</main>
        <Footer />
      </body>
    </html>
  );
}

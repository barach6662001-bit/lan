"use client";

import { useState } from "react";
import Link from "next/link";
import { useLang } from "@/components/LanguageProvider";

export default function LandingPage() {
  const { lang, setLang, t } = useLang();
  const [hectares, setHectares] = useState(3500);
  const annualSavings = hectares * 32;

  return (
    <div className="min-h-screen bg-obsidian text-bone flex flex-col">
      <header className="h-16 border-b border-white/10 px-6 flex items-center justify-between max-w-7xl w-full mx-auto">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-volt text-obsidian font-extrabold flex items-center justify-center">
            L
          </div>
          <span className="font-bold tracking-wider text-lg">{t("brand")}</span>
          <span className="text-[11px] font-mono text-muted hidden sm:inline">ENTERPRISE AGRO-OS v2.0</span>
        </div>
        <div className="flex items-center gap-3">
          <div className="flex rounded-lg border border-white/10 p-0.5 bg-surface text-xs font-mono">
            <button
              type="button"
              onClick={() => setLang("uk")}
              className={`px-2.5 py-1 rounded-md ${lang === "uk" ? "bg-volt text-obsidian font-semibold" : "text-muted"}`}
            >
              UA
            </button>
            <button
              type="button"
              onClick={() => setLang("en")}
              className={`px-2.5 py-1 rounded-md ${lang === "en" ? "bg-volt text-obsidian font-semibold" : "text-muted"}`}
            >
              EN
            </button>
          </div>
          <Link
            href="/login"
            className="px-4 py-2 rounded-lg bg-volt text-obsidian font-semibold text-sm hover:brightness-110 transition"
          >
            {t("cta_login")} →
          </Link>
        </div>
      </header>

      <main className="flex-1 max-w-7xl w-full mx-auto px-6 py-16 space-y-20">
        {/* Hero */}
        <section className="grid lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-7 space-y-6">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full border border-volt/30 bg-volt/10 text-volt text-xs font-mono">
              <span className="w-2 h-2 rounded-full bg-volt animate-pulse" />
              {t("hero_badge")}
            </div>
            <h1 className="text-4xl sm:text-6xl font-bold tracking-tight leading-[1.05]">
              {t("tagline")}
            </h1>
            <p className="text-muted text-base sm:text-lg leading-relaxed">{t("hero_desc")}</p>
            <div className="flex flex-wrap gap-4 pt-2">
              <Link
                href="/login"
                className="px-6 py-3.5 rounded-xl bg-volt text-obsidian font-semibold text-sm hover:brightness-110 transition"
              >
                {t("cta_start")} →
              </Link>
              <Link
                href="/app"
                className="px-6 py-3.5 rounded-xl border border-white/15 bg-surface text-sm font-medium hover:border-volt/50 transition"
              >
                {t("cta_login")}
              </Link>
            </div>
          </div>

          {/* ROI Savings Calculator */}
          <div className="lg:col-span-5 p-6 rounded-3xl bg-surface border border-white/10 space-y-5">
            <div className="text-xs font-mono text-volt uppercase tracking-wider">{t("calc_title")}</div>
            <div className="space-y-2">
              <div className="flex justify-between text-sm font-mono">
                <span className="text-muted">{t("calc_ha")}:</span>
                <span className="text-bone font-bold">{hectares.toLocaleString()} ha</span>
              </div>
              <input
                type="range"
                min={300}
                max={30000}
                step={100}
                value={hectares}
                onChange={(e) => setHectares(Number(e.target.value))}
                className="w-full accent-[#CEFA4D] cursor-pointer"
              />
            </div>
            <div className="p-4 rounded-2xl bg-obsidian border border-white/10">
              <div className="text-[11px] font-mono text-muted">{t("calc_save")}</div>
              <div className="text-4xl font-bold text-volt mt-1">+${annualSavings.toLocaleString()}</div>
            </div>
            <p className="text-xs text-muted leading-relaxed">{t("calc_note")}</p>
          </div>
        </section>

        {/* Core Modules */}
        <section className="grid md:grid-cols-2 lg:grid-cols-4 gap-5">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="p-6 rounded-2xl bg-surface border border-white/10 space-y-2 hover:border-volt/40 transition">
              <div className="text-volt font-mono text-xs">0{n}</div>
              <h3 className="font-semibold text-base">{t(`m${n}_t`)}</h3>
              <p className="text-xs text-muted leading-relaxed">{t(`m${n}_d`)}</p>
            </div>
          ))}
        </section>
      </main>
    </div>
  );
}

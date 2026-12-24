"use client";

import { useState } from "react";
import Link from "next/link";
import { useLang } from "@/components/LanguageProvider";
import { useTheme } from "@/components/ThemeProvider";

export default function LandingPage() {
  const { lang, setLang } = useLang();
  const { theme, toggleTheme } = useTheme();
  const uk = lang === "uk";
  const [hectares, setHectares] = useState(2500);

  // Conservative agricultural loss-prevention ROI estimate ($18-$34/ha saved on fuel, norms & weighbridge shrinkage)
  const yearlySavings = Math.round(hectares * 26);

  return (
    <div className="min-h-screen bg-canvas text-ink flex flex-col">
      {/* Header */}
      <header className="sticky top-0 z-30 border-b border-line bg-card/90 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-4 lg:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-brand text-white font-extrabold flex items-center justify-center shadow-sm">
              Л
            </div>
            <div>
              <span className="font-extrabold text-lg tracking-tight">ЛАН OS</span>
              <span className="ml-2 text-[10px] font-mono uppercase px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 dark:bg-emerald-900/50 dark:text-emerald-300">
                Enterprise v3
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={toggleTheme}
              className="w-8 h-8 rounded-xl border border-line bg-card2 flex items-center justify-center text-sm"
            >
              {theme === "light" ? "🌙" : "☀️"}
            </button>
            <div className="flex rounded-xl border border-line p-0.5 bg-card2 text-xs font-mono">
              <button type="button" onClick={() => setLang("uk")} className={`px-2 py-1 rounded-lg ${uk ? "bg-brand text-white font-bold" : "text-muted"}`}>UA</button>
              <button type="button" onClick={() => setLang("en")} className={`px-2 py-1 rounded-lg ${!uk ? "bg-brand text-white font-bold" : "text-muted"}`}>EN</button>
            </div>
            <Link
              href="/login"
              className="px-4 py-2 rounded-xl bg-brand text-white font-semibold text-xs hover:bg-brand-dark transition shadow-sm"
            >
              {uk ? "Увійти в кабінет →" : "Client Login →"}
            </Link>
          </div>
        </div>
      </header>

      {/* Hero */}
      <main className="flex-1">
        <section className="max-w-7xl mx-auto px-4 lg:px-8 py-16 lg:py-24 grid lg:grid-cols-2 gap-12 items-center">
          <div className="space-y-6">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 text-xs font-semibold text-brand dark:text-brand-volt">
              <span>●</span>
              {uk ? "Закрита B2B-платформа для агропідприємств 500–50 000 га" : "B2B Operating System for 500–50,000 ha Farms"}
            </div>
            <h1 className="text-4xl lg:text-5xl font-extrabold tracking-tight leading-[1.12]">
              {uk
                ? "Повний фінансовий контроль кожного гектара в одному вікні"
                : "Real-Time Financial Control Over Every Single Hectare"}
            </h1>
            <p className="text-base text-muted leading-relaxed">
              {uk
                ? "ЛАН OS об'єднує супутникову карту полів, прихід і списання ТМЦ, готові техкарти, вагову з перерахунком залікової ваги, паї та інтеграцію з 1С / BAS. Ви бачите реальну собівартість і перевитрати в день виконання робіт."
                : "Unify satellite field mapping, weighted-average warehouse receipts, crop tech-cards, DSTU weighbridge accounting, and 1C/BAS sync in one workspace."}
            </p>
            <div className="flex flex-wrap gap-3">
              <Link
                href="/login"
                className="px-6 py-3.5 rounded-xl bg-brand text-white font-semibold text-sm hover:bg-brand-dark transition shadow-soft"
              >
                {uk ? "Вхід для підключених господарств" : "Sign In to Workspace"}
              </Link>
              <a
                href="#roi"
                className="px-6 py-3.5 rounded-xl bg-card border border-line font-semibold text-sm hover:border-brand transition"
              >
                {uk ? "Порахувати економію" : "Calculate Savings"}
              </a>
            </div>
          </div>

          {/* Interactive ROI Card */}
          <div id="roi" className="p-6 lg:p-8 rounded-3xl bg-card border border-line shadow-soft space-y-6">
            <div>
              <div className="text-xs font-mono uppercase text-brand dark:text-brand-volt font-bold">
                {uk ? "Калькулятор економії ЛАН OS" : "Loss-Prevention ROI Calculator"}
              </div>
              <h2 className="text-xl font-bold mt-1">
                {uk ? "Скільки господарство втрачає без контролю норм?" : "Estimated Annual Savings"}
              </h2>
            </div>

            <div className="space-y-2">
              <div className="flex justify-between text-sm">
                <span className="text-muted">{uk ? "Ваш земельний банк:" : "Your Land Bank:"}</span>
                <span className="font-mono font-bold text-lg">{hectares.toLocaleString()} га</span>
              </div>
              <input
                type="range"
                min={300}
                max={20000}
                step={100}
                value={hectares}
                onChange={(e) => setHectares(Number(e.target.value))}
                className="w-full accent-[#15803D]"
              />
            </div>

            <div className="p-5 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 space-y-1">
              <div className="text-xs text-emerald-800 dark:text-emerald-300">
                {uk ? "Потенційна економія за сезон (ПММ, норми ЗЗР, вагова):" : "Projected annual savings:"}
              </div>
              <div className="text-4xl font-extrabold text-brand dark:text-brand-volt font-mono">
                +${yearlySavings.toLocaleString()} / {uk ? "рік" : "yr"}
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3 text-center text-xs">
              <div className="p-3 rounded-xl bg-card2 border border-line">
                <div className="font-bold text-base">-12%</div>
                <div className="text-muted mt-0.5">{uk ? "перевитрат ЗЗР" : "CPP overrun"}</div>
              </div>
              <div className="p-3 rounded-xl bg-card2 border border-line">
                <div className="font-bold text-base">100%</div>
                <div className="text-muted mt-0.5">{uk ? "прозорий склад" : "stock visibility"}</div>
              </div>
              <div className="p-3 rounded-xl bg-card2 border border-line">
                <div className="font-bold text-base">1С/BAS</div>
                <div className="text-muted mt-0.5">{uk ? "готовий обмін" : "API sync"}</div>
              </div>
            </div>
          </div>
        </section>

        {/* Feature Grid */}
        <section className="max-w-7xl mx-auto px-4 lg:px-8 pb-20">
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {[
              { icon: "📊", title: uk ? "P&L та Точка беззбитковості" : "Field P&L & Break-Even", desc: uk ? "Прямі витрати + пропорційні непрямі. Бачите точну мінімальну врожайність у т/га по кожному полю." : "Full direct + overhead allocation and break-even yield per field." },
              { icon: "🗺️", title: uk ? "Малювання полів на супутнику" : "Satellite Polygon Drawing", desc: uk ? "Малюйте контури прямо на карті або імпортуйте KML/GeoJSON — площа в гектарах рахується миттєво." : "Sketch contours directly on Esri satellite or import KML/GeoJSON." },
              { icon: "📦", title: uk ? "Прихід ТМЦ та Прогноз дефіциту" : "Warehouse Receipts & Gaps", desc: uk ? "Оприбуткування накладних із середньозваженою ціною та автоматичний розрахунок нестачі під техкарту." : "Weighted-average stock receipts and planned procurement shortfall alerts." },
              { icon: "🌱", title: uk ? "Готові техкарти в 1 клік" : "1-Click Crop Tech-Cards", desc: uk ? "Вбудовані шаблони операцій під кукурудзу, пшеницю, соняшник, сою та ріпак з нормами витрат." : "Instant seasonal templates for Corn, Wheat, Sunflower, Soy & Rapeseed." },
              { icon: "⚖️", title: uk ? "Вагова та залікова вага" : "DSTU Weighbridge", desc: uk ? "Миттєвий перерахунок нетто у залікову вагу за вологістю і сміттям та автоматична виручка по полю." : "Automatic moisture/impurity reduction and revenue attribution." },
              { icon: "🛡️", title: uk ? "Ізоляція даних і RBAC" : "Enterprise Isolation & RBAC", desc: uk ? "Кожне підприємство працює у власній ізольованій базі під контролем ролей та журналу безпеки." : "Strict multi-tenant RLS isolation with granular team roles." },
            ].map((item, i) => (
              <div key={i} className="p-6 rounded-2xl bg-card border border-line shadow-soft space-y-2.5">
                <div className="text-2xl">{item.icon}</div>
                <h3 className="font-bold text-base">{item.title}</h3>
                <p className="text-xs text-muted leading-relaxed">{item.desc}</p>
              </div>
            ))}
          </div>
        </section>
      </main>
    </div>
  );
}

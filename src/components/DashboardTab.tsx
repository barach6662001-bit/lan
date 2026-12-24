"use client";

import { useState } from "react";
import { downloadCsv } from "@/lib/csv";
import { CROP_COLORS, CROP_MARKET_PRICES_USD_T } from "@/lib/techCards";
import type {
  FieldRecord,
  FleetRecord,
  HarvestRecord,
  InventoryRecord,
  LandLeaseRecord,
  OperationRecord,
  OverheadRecord,
} from "@/types/agro";

interface DashboardTabProps {
  lang: "uk" | "en";
  fields: FieldRecord[];
  inventory: InventoryRecord[];
  operations: OperationRecord[];
  leases: LandLeaseRecord[];
  overheads: OverheadRecord[];
  harvests: HarvestRecord[];
  fleet: FleetRecord[];
  onOpenModal: (m: string) => void;
  onNavigateTab: (t: "fields" | "operations" | "harvest" | "fleet") => void;
  onSeedDemo: () => Promise<void>;
  seeding: boolean;
}

export default function DashboardTab({
  lang,
  fields,
  inventory,
  operations,
  leases,
  overheads,
  harvests,
  fleet,
  onOpenModal,
  onNavigateTab,
  onSeedDemo,
  seeding,
}: DashboardTabProps) {
  const uk = lang === "uk";
  const [hideGuide, setHideGuide] = useState(false);

  const totalHa = fields.reduce((s, f) => s + Number(f.area_ha || 0), 0);
  const directCost = fields.reduce((s, f) => s + Number(f.cost_usd || 0), 0);
  const totalOverhead = overheads.reduce((s, o) => s + Number(o.amount_usd || 0), 0);
  const fullCost = directCost + totalOverhead;
  const totalRevenue = fields.reduce((s, f) => s + Number(f.revenue_usd || 0), 0);
  const netProfit = totalRevenue - fullCost;
  const roi = fullCost > 0 ? Math.round((netProfit / fullCost) * 100) : 0;

  const totalAccountableTons = harvests.reduce((s, h) => s + Number(h.accountable_kg || 0) / 1000, 0);
  const costPerTon = totalAccountableTons > 0 ? Math.round(fullCost / totalAccountableTons) : 0;

  // Alerts: norm overruns (>5%), low stock, overdue leases, planned material deficits
  const overruns = operations.filter((op) => {
    const area = Number(op.fields?.area_ha || 0);
    const plannedTotal = Number(op.planned_rate_ha || 0) * area;
    return op.status === "Done" && plannedTotal > 0 && Number(op.material_qty || 0) > plannedTotal * 1.05;
  });

  const lowStock = inventory.filter((i) => Number(i.qty) <= Number(i.min_qty));
  const overdueLeases = leases.filter((l) => l.payment_status === "Overdue");

  // Material Deficit Forecast across Planned operations
  const plannedDemand: Record<string, number> = {};
  operations
    .filter((o) => o.status === "Planned" && o.inventory_item_id)
    .forEach((o) => {
      const id = o.inventory_item_id as string;
      const area = Number(o.fields?.area_ha || 0);
      const qtyNeeded = Number(o.material_qty) > 0 ? Number(o.material_qty) : Number(o.planned_rate_ha || 0) * area;
      plannedDemand[id] = (plannedDemand[id] || 0) + qtyNeeded;
    });

  const deficits = inventory
    .map((item) => {
      const need = plannedDemand[item.id] || 0;
      const gap = Math.max(0, need - Number(item.qty || 0));
      return {
        item,
        need,
        gap,
        costUsd: Math.round(gap * Number(item.unit_price_usd || 0)),
      };
    })
    .filter((d) => d.gap > 0);

  // Onboarding checklist progress
  const steps = [
    {
      done: fields.length > 0,
      label: uk ? "Додати поля на карту" : "Add fields to map",
      cta: uk ? "На карту" : "Open Map",
      action: () => onNavigateTab("fields"),
    },
    {
      done: inventory.length > 0,
      label: uk ? "Оприбуткувати склад ТМЦ" : "Record warehouse stock-in",
      cta: uk ? "+ Прихід" : "+ Stock-In",
      action: () => onOpenModal("receipt"),
    },
    {
      done: operations.length > 0,
      label: uk ? "Запустити техкарту / операцію" : "Plan or log agro-operation",
      cta: uk ? "+ Операція" : "+ Operation",
      action: () => onOpenModal("op"),
    },
    {
      done: fleet.length > 0,
      label: uk ? "Додати техніку та норми ПММ" : "Add fleet & fuel norms",
      cta: uk ? "+ Техніка" : "+ Fleet",
      action: () => onOpenModal("fleet"),
    },
    {
      done: harvests.length > 0,
      label: uk ? "Зафіксувати зважування (ТТН)" : "Log weighbridge harvest",
      cta: uk ? "+ Вагова" : "+ Weighbridge",
      action: () => onOpenModal("harvest"),
    },
  ];
  const doneSteps = steps.filter((s) => s.done).length;
  const pctComplete = Math.round((doneSteps / steps.length) * 100);

  // Crop mix aggregation
  const cropMap: Record<string, { ha: number; cost: number; rev: number }> = {};
  fields.forEach((f) => {
    if (!cropMap[f.crop]) cropMap[f.crop] = { ha: 0, cost: 0, rev: 0 };
    const allocOh = totalHa > 0 ? (Number(f.area_ha) / totalHa) * totalOverhead : 0;
    cropMap[f.crop].ha += Number(f.area_ha || 0);
    cropMap[f.crop].cost += Number(f.cost_usd || 0) + allocOh;
    cropMap[f.crop].rev += Number(f.revenue_usd || 0);
  });
  const cropEntries = Object.entries(cropMap).sort((a, b) => b[1].ha - a[1].ha);

  const exportPnlCsv = () => {
    downloadCsv(
      "lan-pnl-report.csv",
      ["Поле", "Культура", "Площа (га)", "Прямі витрати ($)", "Непрямі ($)", "Повні ($/га)", "Виручка ($)", "Прибуток ($)", "Точка беззб. (т/га)"],
      fields.map((f) => {
        const area = Number(f.area_ha || 0);
        const ohShare = totalHa > 0 ? (area / totalHa) * totalOverhead : 0;
        const fieldFull = Number(f.cost_usd || 0) + ohShare;
        const perHa = area > 0 ? fieldFull / area : 0;
        const marketPrice = CROP_MARKET_PRICES_USD_T[f.crop] || 200;
        const breakEven = marketPrice > 0 ? Math.round((perHa / marketPrice) * 100) / 100 : 0;
        return [
          f.name,
          f.crop,
          area,
          Math.round(Number(f.cost_usd || 0)),
          Math.round(ohShare),
          Math.round(perHa),
          Math.round(Number(f.revenue_usd || 0)),
          Math.round(Number(f.revenue_usd || 0) - fieldFull),
          breakEven,
        ];
      })
    );
  };

  return (
    <div className="space-y-6">
      {/* Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
            {uk ? "Командний центр та P&L господарства" : "Farm Command Center & P&L"}
          </h1>
          <p className="text-sm text-muted mt-0.5">
            {uk
              ? "Прямі витрати, пропорційне рознесення непрямих, точка беззбитковості та контроль втрат"
              : "Direct costs, allocated overheads, break-even yields & real-time loss prevention"}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onOpenModal("receipt")}
            className="px-4 py-2 rounded-xl bg-brand text-white font-semibold text-xs shadow-sm hover:bg-brand-dark transition"
          >
            + {uk ? "Прихід на склад" : "Stock Receipt"}
          </button>
          <button
            type="button"
            onClick={() => onOpenModal("op")}
            className="px-4 py-2 rounded-xl bg-card border border-line font-semibold text-xs hover:border-brand transition"
          >
            + {uk ? "Агрооперація" : "Operation"}
          </button>
          <button
            type="button"
            onClick={() => onOpenModal("field")}
            className="px-4 py-2 rounded-xl bg-card border border-line font-semibold text-xs hover:border-brand transition"
          >
            + {uk ? "Поле" : "Field"}
          </button>
          <button
            type="button"
            onClick={exportPnlCsv}
            className="px-3.5 py-2 rounded-xl bg-card2 border border-line text-xs font-medium text-muted hover:text-ink transition"
          >
            ↓ CSV P&amp;L
          </button>
        </div>
      </div>

      {/* Onboarding Setup Wizard (shows until dismissed or 100% done) */}
      {!hideGuide && (doneSteps < steps.length || fields.length === 0) && (
        <div className="p-5 rounded-2xl bg-gradient-to-r from-emerald-50 via-card to-card dark:from-emerald-950/40 dark:via-card dark:to-card border border-emerald-200 dark:border-emerald-900 shadow-soft space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <span className="px-2 py-0.5 rounded-full bg-brand text-white text-[10px] font-bold uppercase">
                  {uk ? "Майстер запуску" : "Setup Guide"}
                </span>
                <span className="text-xs font-semibold text-brand dark:text-brand-volt">
                  {pctComplete}% {uk ? "готово" : "complete"}
                </span>
              </div>
              <h2 className="font-bold text-base mt-1">
                {uk ? "Покроковий запуск обліку вашого господарства" : "Step-by-step Farm Onboarding"}
              </h2>
            </div>

            <div className="flex items-center gap-2">
              {fields.length === 0 && (
                <button
                  type="button"
                  disabled={seeding}
                  onClick={onSeedDemo}
                  className="px-3.5 py-2 rounded-xl bg-brand text-white font-semibold text-xs hover:bg-brand-dark transition disabled:opacity-50"
                >
                  ⚡ {seeding ? "..." : uk ? "Заповнити демо-даними (4 поля)" : "Load Starter Demo Data"}
                </button>
              )}
              <button
                type="button"
                onClick={() => setHideGuide(true)}
                className="text-xs text-muted hover:text-ink px-2 py-1"
              >
                {uk ? "Сховати" : "Dismiss"}
              </button>
            </div>
          </div>

          <div className="w-full h-2 rounded-full bg-card2 overflow-hidden">
            <div className="h-full bg-brand transition-all duration-500 rounded-full" style={{ width: `${pctComplete}%` }} />
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
            {steps.map((st, idx) => (
              <div
                key={idx}
                className={`p-3 rounded-xl border flex flex-col justify-between gap-2 ${
                  st.done
                    ? "bg-emerald-50/70 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800"
                    : "bg-card border-line"
                }`}
              >
                <div className="flex items-start gap-2 text-xs">
                  <span
                    className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 text-[11px] font-bold ${
                      st.done ? "bg-brand text-white" : "bg-card2 text-muted"
                    }`}
                  >
                    {st.done ? "✓" : idx + 1}
                  </span>
                  <span className={st.done ? "line-through text-muted" : "font-medium"}>{st.label}</span>
                </div>
                {!st.done && (
                  <button
                    type="button"
                    onClick={st.action}
                    className="self-start text-[11px] font-semibold text-brand dark:text-brand-volt hover:underline"
                  >
                    {st.cta} →
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Top 5 KPI Cards */}
      <div className="grid sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="p-5 rounded-2xl bg-card border border-line shadow-soft relative overflow-hidden">
          <div className="absolute top-0 left-0 right-0 h-1 bg-emerald-600" />
          <div className="text-[11px] font-semibold uppercase tracking-wider text-muted">{uk ? "Земельний банк" : "Land Bank"}</div>
          <div className="text-3xl font-extrabold mt-2">
            {Math.round(totalHa).toLocaleString()} <span className="text-sm font-medium text-muted">га</span>
          </div>
          <div className="text-xs text-muted mt-1">{fields.length} {uk ? "полів у сезоні" : "active fields"}</div>
        </div>

        <div className="p-5 rounded-2xl bg-card border border-line shadow-soft relative overflow-hidden">
          <div className="absolute top-0 left-0 right-0 h-1 bg-amber-500" />
          <div className="text-[11px] font-semibold uppercase tracking-wider text-muted">{uk ? "Повні витрати" : "Total Costs"}</div>
          <div className="text-3xl font-extrabold mt-2 text-amber-600 dark:text-amber-400">
            ${Math.round(fullCost).toLocaleString()}
          </div>
          <div className="text-xs text-muted mt-1">
            ${totalHa > 0 ? Math.round(fullCost / totalHa) : 0}/га ({uk ? "непрямі" : "OH"}: ${Math.round(totalOverhead).toLocaleString()})
          </div>
        </div>

        <div className="p-5 rounded-2xl bg-card border border-line shadow-soft relative overflow-hidden">
          <div className="absolute top-0 left-0 right-0 h-1 bg-sky-500" />
          <div className="text-[11px] font-semibold uppercase tracking-wider text-muted">{uk ? "Виручка (Вагова)" : "Revenue"}</div>
          <div className="text-3xl font-extrabold mt-2">
            ${Math.round(totalRevenue).toLocaleString()}
          </div>
          <div className="text-xs text-muted mt-1">
            {totalAccountableTons.toFixed(1)} т {uk ? "залікової" : "accountable"}
          </div>
        </div>

        <div className="p-5 rounded-2xl bg-card border border-line shadow-soft relative overflow-hidden">
          <div className={`absolute top-0 left-0 right-0 h-1 ${netProfit >= 0 ? "bg-brand" : "bg-rose-500"}`} />
          <div className="text-[11px] font-semibold uppercase tracking-wider text-muted">{uk ? "Чистий результат" : "Net EBITDA"}</div>
          <div className={`text-3xl font-extrabold mt-2 ${netProfit >= 0 ? "text-brand dark:text-brand-volt" : "text-rose-600 dark:text-rose-400"}`}>
            {netProfit >= 0 ? "+" : "-"}${Math.abs(Math.round(netProfit)).toLocaleString()}
          </div>
          <div className="text-xs text-muted mt-1">ROI: {roi}%</div>
        </div>

        <div className="p-5 rounded-2xl bg-card border border-line shadow-soft relative overflow-hidden">
          <div className="absolute top-0 left-0 right-0 h-1 bg-violet-500" />
          <div className="text-[11px] font-semibold uppercase tracking-wider text-muted">{uk ? "Собівартість 1 т" : "Cost per Ton"}</div>
          <div className="text-3xl font-extrabold mt-2">${costPerTon}</div>
          <div className="text-xs text-muted mt-1">{uk ? "середня по врожаю" : "blended average"}</div>
        </div>
      </div>

      {/* Loss Prevention & Procurement Alerts */}
      {(overruns.length > 0 || lowStock.length > 0 || overdueLeases.length > 0 || deficits.length > 0) && (
        <div className="p-5 rounded-2xl bg-rose-50/70 dark:bg-rose-950/20 border border-rose-200 dark:border-rose-900/60 space-y-3">
          <div className="flex items-center justify-between">
            <div className="font-bold text-sm text-rose-700 dark:text-rose-300 flex items-center gap-2">
              ⚠️ {uk ? "Контроль втрат, перевитрат і дефіциту закупівель" : "Loss Prevention & Procurement Alerts"}
            </div>
            <span className="text-xs font-mono text-rose-600 dark:text-rose-400">
              {overruns.length + lowStock.length + overdueLeases.length + deficits.length} {uk ? "сигналів" : "alerts"}
            </span>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {overruns.map((op) => {
              const plan = Math.round(Number(op.planned_rate_ha || 0) * Number(op.fields?.area_ha || 0) * 10) / 10;
              const diff = Math.round((Number(op.material_qty) - plan) * 10) / 10;
              return (
                <div key={op.id} className="p-3.5 rounded-xl bg-card border border-rose-200 dark:border-rose-800/70 shadow-sm">
                  <div className="text-[10px] font-bold uppercase text-rose-600 dark:text-rose-400">
                    {uk ? "Перевитрата норми" : "Rate Overrun"}
                  </div>
                  <div className="font-semibold text-sm mt-0.5">{op.title}</div>
                  <div className="text-xs text-muted mt-1">
                    {op.fields?.name} • {uk ? "План" : "Plan"}: {plan} → {uk ? "Факт" : "Actual"}: <strong className="text-rose-600">{op.material_qty} (+{diff})</strong>
                  </div>
                </div>
              );
            })}

            {deficits.map((d) => (
              <div key={d.item.id} className="p-3.5 rounded-xl bg-card border border-amber-300 dark:border-amber-700 shadow-sm">
                <div className="text-[10px] font-bold uppercase text-amber-600 dark:text-amber-400">
                  {uk ? "Дефіцит під план робіт" : "Planned Deficit"}
                </div>
                <div className="font-semibold text-sm mt-0.5">{d.item.name}</div>
                <div className="text-xs text-muted mt-1">
                  {uk ? "Не вистачає" : "Shortfall"}: <strong className="text-amber-700 dark:text-amber-300">{d.gap.toFixed(1)} {d.item.unit}</strong> (~${d.costUsd.toLocaleString()})
                </div>
              </div>
            ))}

            {lowStock.map((item) => (
              <div key={item.id} className="p-3.5 rounded-xl bg-card border border-amber-200 dark:border-amber-800/70 shadow-sm flex items-center justify-between gap-2">
                <div>
                  <div className="text-[10px] font-bold uppercase text-amber-600 dark:text-amber-400">
                    {uk ? "Критичний залишок ТМЦ" : "Low Stock Alert"}
                  </div>
                  <div className="font-semibold text-sm mt-0.5">{item.name}</div>
                  <div className="text-xs text-muted">
                    {uk ? "Залишок" : "Stock"}: {item.qty} {item.unit} (min: {item.min_qty})
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onOpenModal("receipt")}
                  className="px-2.5 py-1.5 rounded-lg bg-brand/10 text-brand dark:text-brand-volt text-[11px] font-semibold shrink-0 hover:bg-brand/20"
                >
                  + {uk ? "Прихід" : "Add"}
                </button>
              </div>
            ))}

            {overdueLeases.map((l) => (
              <div key={l.id} className="p-3.5 rounded-xl bg-card border border-rose-200 dark:border-rose-800/70 shadow-sm">
                <div className="text-[10px] font-bold uppercase text-rose-600 dark:text-rose-400">
                  {uk ? "Прострочений пай" : "Overdue Lease"}
                </div>
                <div className="font-semibold text-sm mt-0.5">{l.owner_name} ({l.area_ha} га)</div>
                <div className="text-xs text-muted">{l.cadastral_number} • ${l.annual_rent_usd}</div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Main Economics Grid: Field P&L + Break-Even + Crop Allocation Chart */}
      <div className="grid lg:grid-cols-3 gap-6">
        {/* Field P&L Table with Break-Even Yield */}
        <div className="lg:col-span-2 p-5 rounded-2xl bg-card border border-line shadow-soft space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-bold text-base">
                {uk ? "Економіка та Точка беззбитковості по кожному полю" : "Field Economics & Break-Even Yield"}
              </h2>
              <p className="text-xs text-muted">
                {uk ? "Враховані прямі операції + пропорційні непрямі витрати" : "Includes direct operations + allocated overhead"}
              </p>
            </div>
            <span className="text-xs font-mono text-muted">USD / т/га</span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-line text-muted uppercase text-[10px]">
                  <th className="py-2.5 pr-3">{uk ? "Поле" : "Field"}</th>
                  <th className="py-2.5 pr-3">{uk ? "Культура" : "Crop"}</th>
                  <th className="py-2.5 pr-3 text-right">{uk ? "Га" : "Ha"}</th>
                  <th className="py-2.5 pr-3 text-right">{uk ? "Витрати" : "Cost"}</th>
                  <th className="py-2.5 pr-3 text-right">$/га</th>
                  <th className="py-2.5 pr-3 text-right">{uk ? "Точка 0" : "Break-even"}</th>
                  <th className="py-2.5 pr-3 text-right">{uk ? "Виручка" : "Revenue"}</th>
                  <th className="py-2.5 text-right">{uk ? "Прибуток" : "Profit"}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {fields.map((f) => {
                  const area = Number(f.area_ha || 0);
                  const ohShare = totalHa > 0 ? (area / totalHa) * totalOverhead : 0;
                  const fCost = Number(f.cost_usd || 0) + ohShare;
                  const perHa = area > 0 ? fCost / area : 0;
                  const marketPrice = CROP_MARKET_PRICES_USD_T[f.crop] || 200;
                  const breakEvenTha = marketPrice > 0 ? perHa / marketPrice : 0;
                  const fProfit = Number(f.revenue_usd || 0) - fCost;
                  const color = CROP_COLORS[f.crop] || "#16A34A";

                  return (
                    <tr key={f.id} className="hover:bg-card2/60 transition">
                      <td className="py-3 pr-3 font-semibold">{f.name}</td>
                      <td className="py-3 pr-3">
                        <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-card2 text-[11px] font-medium">
                          <span className="w-2 h-2 rounded-full" style={{ backgroundColor: color }} />
                          {f.crop}
                        </span>
                      </td>
                      <td className="py-3 pr-3 text-right font-mono">{area}</td>
                      <td className="py-3 pr-3 text-right font-mono">${Math.round(fCost).toLocaleString()}</td>
                      <td className="py-3 pr-3 text-right font-mono text-muted">${Math.round(perHa)}</td>
                      <td className="py-3 pr-3 text-right font-mono">
                        <span className="px-2 py-0.5 rounded bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300 font-semibold">
                          {breakEvenTha.toFixed(1)} т/га
                        </span>
                      </td>
                      <td className="py-3 pr-3 text-right font-mono">${Math.round(Number(f.revenue_usd || 0)).toLocaleString()}</td>
                      <td
                        className={`py-3 text-right font-mono font-bold ${
                          fProfit >= 0 ? "text-brand dark:text-brand-volt" : "text-rose-600 dark:text-rose-400"
                        }`}
                      >
                        {fProfit >= 0 ? "+" : "-"}${Math.abs(Math.round(fProfit)).toLocaleString()}
                      </td>
                    </tr>
                  );
                })}
                {fields.length === 0 && (
                  <tr>
                    <td colSpan={8} className="py-8 text-center text-muted">
                      {uk
                        ? "Полів ще немає. Натисніть «+ Поле» або завантажте демо-набір у Майстрі запуску вище."
                        : "No fields yet. Click '+ Field' or load starter data above."}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Crop Allocation Visual Chart */}
        <div className="p-5 rounded-2xl bg-card border border-line shadow-soft space-y-4">
          <div>
            <h2 className="font-bold text-base">{uk ? "Структура посівів та маржа" : "Crop Mix & Margin"}</h2>
            <p className="text-xs text-muted">{uk ? "Розподіл земельного банку по культурах" : "Hectare share & net profit by crop"}</p>
          </div>

          {/* Stacked Bar */}
          {totalHa > 0 && (
            <div className="w-full h-3.5 rounded-full overflow-hidden flex bg-card2">
              {cropEntries.map(([crop, info]) => {
                const w = (info.ha / totalHa) * 100;
                return (
                  <div
                    key={crop}
                    style={{ width: `${w}%`, backgroundColor: CROP_COLORS[crop] || "#16A34A" }}
                    title={`${crop}: ${Math.round(w)}%`}
                  />
                );
              })}
            </div>
          )}

          <div className="space-y-3 pt-1">
            {cropEntries.map(([crop, info]) => {
              const pct = totalHa > 0 ? Math.round((info.ha / totalHa) * 100) : 0;
              const margin = info.rev - info.cost;
              const color = CROP_COLORS[crop] || "#16A34A";
              return (
                <div key={crop} className="p-3 rounded-xl bg-card2/70 border border-line space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold flex items-center gap-2">
                      <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: color }} />
                      {crop}
                    </span>
                    <span className="font-mono text-muted">
                      {Math.round(info.ha)} га ({pct}%)
                    </span>
                  </div>
                  <div className="w-full h-1.5 rounded-full bg-card overflow-hidden">
                    <div className="h-full rounded-full" style={{ width: `${pct}%`, backgroundColor: color }} />
                  </div>
                  <div className="flex items-center justify-between text-[11px] font-mono">
                    <span className="text-muted">${Math.round(info.cost).toLocaleString()} {uk ? "витрат" : "cost"}</span>
                    <span className={margin >= 0 ? "text-brand dark:text-brand-volt font-semibold" : "text-rose-600"}>
                      {margin >= 0 ? "+" : "-"}${Math.abs(Math.round(margin)).toLocaleString()}
                    </span>
                  </div>
                </div>
              );
            })}
            {cropEntries.length === 0 && (
              <div className="text-xs text-muted py-6 text-center">{uk ? "Додайте поля, щоб побачити графік." : "Add fields to see breakdown."}</div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

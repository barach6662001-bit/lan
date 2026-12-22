"use client";

import type {
  FieldRecord,
  InventoryRecord,
  LandLeaseRecord,
  OperationRecord,
  OverheadRecord,
  HarvestRecord,
} from "@/types/agro";
import type { Lang } from "@/lib/i18n";
import { downloadCSV } from "@/lib/csv";

interface DashboardTabProps {
  lang: Lang;
  fields: FieldRecord[];
  inventory: InventoryRecord[];
  operations: OperationRecord[];
  leases: LandLeaseRecord[];
  overheads: OverheadRecord[];
  harvests: HarvestRecord[];
  onOpenModal: (modal: string) => void;
  onSeedDemo: () => void;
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
  onOpenModal,
  onSeedDemo,
  seeding,
}: DashboardTabProps) {
  const uk = lang === "uk";

  const totalHa = fields.reduce((s, f) => s + Number(f.area_ha || 0), 0);
  const directCosts = fields.reduce((s, f) => s + Number(f.cost_usd || 0), 0);
  const overheadTotal = overheads.reduce((s, o) => s + Number(o.amount_usd || 0), 0);
  const totalCosts = directCosts + overheadTotal;
  const totalRevenue = fields.reduce((s, f) => s + Number(f.revenue_usd || 0), 0);
  const netProfit = totalRevenue - totalCosts;
  const costPerHa = totalHa > 0 ? Math.round(totalCosts / totalHa) : 0;
  const overheadPerHa = totalHa > 0 ? overheadTotal / totalHa : 0;
  const totalTons = harvests.reduce((s, h) => s + Number(h.accountable_kg || 0) / 1000, 0);
  const costPerTon = totalTons > 0 ? Math.round(totalCosts / totalTons) : 0;
  const roiPct = totalCosts > 0 ? Math.round((netProfit / totalCosts) * 100) : 0;

  // Loss Prevention & Control Alerts
  const lowStock = inventory.filter((i) => Number(i.qty) <= Number(i.min_qty));
  const overrunOps = operations.filter((o) => {
    const area = Number(o.fields?.area_ha || 0);
    const plannedTotal = Number(o.planned_rate_ha || 0) * area;
    return plannedTotal > 0 && Number(o.material_qty) > plannedTotal * 1.05;
  });
  const urgentLeases = leases.filter((l) => l.payment_status === "Overdue");

  // Crop aggregation
  const cropMap: Record<string, { ha: number; cost: number; rev: number }> = {};
  fields.forEach((f) => {
    const c = f.crop || "Other";
    if (!cropMap[c]) cropMap[c] = { ha: 0, cost: 0, rev: 0 };
    cropMap[c].ha += Number(f.area_ha || 0);
    cropMap[c].cost += Number(f.cost_usd || 0) + Number(f.area_ha || 0) * overheadPerHa;
    cropMap[c].rev += Number(f.revenue_usd || 0);
  });
  const cropEntries = Object.entries(cropMap);

  const exportPLReport = () => {
    downloadCSV(
      "lan_field_pnl_report.csv",
      ["Code", "Field", "Crop", "Area_ha", "DirectCost_USD", "OverheadShare_USD", "TotalCost_USD", "Revenue_USD", "NetProfit_USD", "CostPerHa_USD"],
      fields.map((f) => {
        const ohShare = Math.round(Number(f.area_ha || 0) * overheadPerHa);
        const fTotalCost = Number(f.cost_usd || 0) + ohShare;
        const fProfit = Number(f.revenue_usd || 0) - fTotalCost;
        return [
          f.code,
          f.name,
          f.crop,
          f.area_ha,
          f.cost_usd,
          ohShare,
          fTotalCost,
          f.revenue_usd,
          fProfit,
          f.area_ha > 0 ? Math.round(fTotalCost / f.area_ha) : 0,
        ];
      })
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold">
            {uk ? "Командний центр та P&L по полях" : "Command Center & Per-Field P&L"}
          </h1>
          <p className="text-xs font-mono text-muted mt-0.5">
            {uk
              ? "Прямі витрати + пропорційне рознесення непрямих витрат господарства в реальному часі"
              : "Direct costs + proportional overhead allocation in real time"}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {fields.length === 0 && (
            <button
              type="button"
              disabled={seeding}
              onClick={onSeedDemo}
              className="px-4 py-2 rounded-xl border border-volt/50 bg-volt/10 text-volt font-semibold text-xs hover:bg-volt/20 transition"
            >
              {seeding ? "..." : uk ? "⚡ Заповнити стартовими даними" : "⚡ Load Starter Farm Data"}
            </button>
          )}
          <button
            type="button"
            onClick={() => onOpenModal("field")}
            className="px-4 py-2 rounded-xl bg-volt text-obsidian font-semibold text-xs hover:brightness-110 transition"
          >
            + {uk ? "Додати поле (KML)" : "Add Field (KML)"}
          </button>
          <button
            type="button"
            onClick={() => onOpenModal("op")}
            className="px-4 py-2 rounded-xl border border-white/15 bg-surface text-xs hover:border-volt transition"
          >
            + {uk ? "Агрооперація" : "Operation"}
          </button>
          <button
            type="button"
            onClick={exportPLReport}
            className="px-4 py-2 rounded-xl border border-white/15 bg-surface text-xs hover:border-volt transition"
          >
            ⬇ CSV P&L
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid sm:grid-cols-2 xl:grid-cols-5 gap-4">
        <div className="p-5 rounded-2xl bg-surface border border-white/10">
          <div className="text-[11px] font-mono text-muted">{uk ? "ЗЕМЕЛЬНИЙ БАНК" : "LAND BANK"}</div>
          <div className="text-2xl font-bold mt-1">{totalHa.toLocaleString()} <span className="text-xs text-muted">{uk ? "га" : "ha"}</span></div>
          <div className="text-[11px] font-mono text-muted mt-1">{fields.length} {uk ? "полів" : "fields"}</div>
        </div>
        <div className="p-5 rounded-2xl bg-surface border border-white/10">
          <div className="text-[11px] font-mono text-muted">{uk ? "ПОВНІ ВИТРАТИ" : "TOTAL COSTS"}</div>
          <div className="text-2xl font-bold mt-1 text-amber-300">${Math.round(totalCosts).toLocaleString()}</div>
          <div className="text-[11px] font-mono text-muted mt-1">${costPerHa}/{uk ? "га" : "ha"} ({uk ? "непрямі" : "OH"}: ${Math.round(overheadTotal).toLocaleString()})</div>
        </div>
        <div className="p-5 rounded-2xl bg-surface border border-white/10">
          <div className="text-[11px] font-mono text-muted">{uk ? "ВИРУЧКА (ВАГОВА)" : "REVENUE (HARVEST)"}</div>
          <div className="text-2xl font-bold mt-1">${Math.round(totalRevenue).toLocaleString()}</div>
          <div className="text-[11px] font-mono text-muted mt-1">{totalTons.toFixed(1)} т {uk ? "залікової" : "accountable"}</div>
        </div>
        <div className="p-5 rounded-2xl bg-surface border border-white/10">
          <div className="text-[11px] font-mono text-muted">{uk ? "ЧИСТИЙ РЕЗУЛЬТАТ" : "NET P&L"}</div>
          <div className={`text-2xl font-bold mt-1 ${netProfit >= 0 ? "text-volt" : "text-rose-400"}`}>
            {netProfit >= 0 ? "+" : ""}${Math.round(netProfit).toLocaleString()}
          </div>
          <div className="text-[11px] font-mono text-muted mt-1">ROI: {roiPct}%</div>
        </div>
        <div className="p-5 rounded-2xl bg-surface border border-white/10">
          <div className="text-[11px] font-mono text-muted">{uk ? "СОБІВАРТІСТЬ 1 ТОННИ" : "COST PER TON"}</div>
          <div className="text-2xl font-bold mt-1">{costPerTon > 0 ? `$${costPerTon}` : "—"}</div>
          <div className="text-[11px] font-mono text-muted mt-1">{uk ? "середня по господарству" : "blended average"}</div>
        </div>
      </div>

      {/* Loss Prevention & Control Panel */}
      {(lowStock.length > 0 || overrunOps.length > 0 || urgentLeases.length > 0) && (
        <div className="p-5 rounded-2xl bg-rose-500/5 border border-rose-500/30 space-y-3">
          <div className="text-xs font-mono uppercase tracking-wider text-rose-300 font-semibold">
            ⚠ {uk ? "КОНТРОЛЬ ВТРАТ ТА ПЕРЕВИТРАТ (ЕКОНОМІЯ БЮДЖЕТУ)" : "LOSS & OVERRUN CONTROL ALERTS"}
          </div>
          <div className="grid md:grid-cols-3 gap-3 text-xs">
            {overrunOps.map((o) => {
              const planned = Math.round(Number(o.planned_rate_ha) * Number(o.fields?.area_ha || 0));
              const diff = Math.round(Number(o.material_qty) - planned);
              return (
                <div key={o.id} className="p-3 rounded-xl bg-obsidian border border-rose-500/40">
                  <div className="font-mono text-rose-400 font-semibold">{uk ? "ПЕРЕВИТРАТА НОРМИ" : "RATE OVERRUN"}</div>
                  <div className="font-medium mt-0.5">{o.title} ({o.fields?.name})</div>
                  <div className="text-muted mt-1">
                    {uk ? "План" : "Plan"}: {planned} • {uk ? "Факт" : "Actual"}: {o.material_qty} (+{diff})
                  </div>
                </div>
              );
            })}
            {lowStock.map((i) => (
              <div key={i.id} className="p-3 rounded-xl bg-obsidian border border-amber-500/40">
                <div className="font-mono text-amber-300 font-semibold">{uk ? "КРИТИЧНИЙ ЗАЛИШОК ТМЦ" : "LOW STOCK ALERT"}</div>
                <div className="font-medium mt-0.5">{i.name}</div>
                <div className="text-muted mt-1">
                  {uk ? "Залишок" : "Left"}: {i.qty} {i.unit} (min: {i.min_qty})
                </div>
              </div>
            ))}
            {urgentLeases.map((l) => (
              <div key={l.id} className="p-3 rounded-xl bg-obsidian border border-rose-500/40">
                <div className="font-mono text-rose-400 font-semibold">{uk ? "ПРОСТРОЧЕНИЙ ПАЙ" : "OVERDUE LEASE"}</div>
                <div className="font-medium mt-0.5">{l.owner_name} ({l.area_ha} ha)</div>
                <div className="text-muted mt-1">{l.cadastral_number} • ${l.annual_rent_usd}</div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Per-Field P&L Table + Crop Breakdown */}
      <div className="grid lg:grid-cols-12 gap-6">
        <div className="lg:col-span-8 p-5 rounded-2xl bg-surface border border-white/10 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-semibold text-sm">{uk ? "Економіка по кожному полю (з урахуванням непрямих витрат)" : "Per-Field Unit Economics (incl. Overheads)"}</h2>
            <span className="text-xs font-mono text-muted">USD</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs font-mono">
              <thead className="text-muted border-b border-white/10">
                <tr>
                  <th className="py-2.5 pr-3">{uk ? "ПОЛЕ" : "FIELD"}</th>
                  <th className="py-2.5 pr-3">{uk ? "КУЛЬТУРА" : "CROP"}</th>
                  <th className="py-2.5 pr-3">{uk ? "ГА" : "HA"}</th>
                  <th className="py-2.5 pr-3">{uk ? "ВИТРАТИ" : "COSTS"}</th>
                  <th className="py-2.5 pr-3">$/HA</th>
                  <th className="py-2.5 pr-3">{uk ? "ВИРУЧКА" : "REVENUE"}</th>
                  <th className="py-2.5">{uk ? "ПРИБУТОК" : "PROFIT"}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/10">
                {fields.map((f) => {
                  const fullCost = Number(f.cost_usd || 0) + Number(f.area_ha || 0) * overheadPerHa;
                  const profit = Number(f.revenue_usd || 0) - fullCost;
                  const perHa = f.area_ha > 0 ? Math.round(fullCost / f.area_ha) : 0;
                  return (
                    <tr key={f.id} className="hover:bg-white/[0.02]">
                      <td className="py-3 pr-3 font-sans font-medium text-bone">{f.name}</td>
                      <td className="py-3 pr-3 text-muted">{f.crop}</td>
                      <td className="py-3 pr-3">{f.area_ha}</td>
                      <td className="py-3 pr-3 text-amber-300">${Math.round(fullCost).toLocaleString()}</td>
                      <td className="py-3 pr-3">${perHa}</td>
                      <td className="py-3 pr-3">${Math.round(Number(f.revenue_usd || 0)).toLocaleString()}</td>
                      <td className={`py-3 font-bold ${profit >= 0 ? "text-volt" : "text-rose-400"}`}>
                        {profit >= 0 ? "+" : ""}${Math.round(profit).toLocaleString()}
                      </td>
                    </tr>
                  );
                })}
                {fields.length === 0 && (
                  <tr>
                    <td colSpan={7} className="py-8 text-center text-muted font-sans">
                      {uk ? "Полів ще немає. Додайте перше поле або завантажте стартові дані." : "No fields yet. Add a field or load starter data."}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        <div className="lg:col-span-4 p-5 rounded-2xl bg-surface border border-white/10 space-y-4">
          <h2 className="font-semibold text-sm">{uk ? "Структура посівів та маржа по культурах" : "Crop Mix & Margin"}</h2>
          <div className="space-y-3">
            {cropEntries.map(([crop, stats]) => {
              const pct = totalHa > 0 ? Math.round((stats.ha / totalHa) * 100) : 0;
              const margin = stats.rev - stats.cost;
              return (
                <div key={crop} className="p-3 rounded-xl bg-obsidian border border-white/10 space-y-2">
                  <div className="flex justify-between text-xs">
                    <span className="font-semibold">{crop}</span>
                    <span className="font-mono text-muted">{stats.ha} ha ({pct}%)</span>
                  </div>
                  <div className="h-1.5 rounded-full bg-surface2 overflow-hidden">
                    <div className="h-full bg-volt rounded-full" style={{ width: `${Math.max(4, pct)}%` }} />
                  </div>
                  <div className="flex justify-between text-[11px] font-mono">
                    <span className="text-muted">Cost: ${Math.round(stats.cost).toLocaleString()}</span>
                    <span className={margin >= 0 ? "text-volt" : "text-rose-400"}>
                      {margin >= 0 ? "+" : ""}${Math.round(margin).toLocaleString()}
                    </span>
                  </div>
                </div>
              );
            })}
            {cropEntries.length === 0 && (
              <div className="text-xs text-muted">{uk ? "Додайте поля для аналітики культур." : "Add fields to see crop analytics."}</div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

"use client";

import type { HarvestRecord, OverheadRecord } from "@/types/agro";
import type { Lang } from "@/lib/i18n";
import { downloadCSV } from "@/lib/csv";

interface HarvestFinanceTabProps {
  lang: Lang;
  harvests: HarvestRecord[];
  overheads: OverheadRecord[];
  onOpenModal: (modal: string) => void;
}

export default function HarvestFinanceTab({ lang, harvests, overheads, onOpenModal }: HarvestFinanceTabProps) {
  const uk = lang === "uk";
  const totalBunkerT = harvests.reduce((s, h) => s + Number(h.net_kg || 0) / 1000, 0);
  const totalAccT = harvests.reduce((s, h) => s + Number(h.accountable_kg || 0) / 1000, 0);
  const shrinkageT = Math.max(0, totalBunkerT - totalAccT);
  const totalSales = harvests.reduce((s, h) => s + Number(h.total_revenue_usd || 0), 0);
  const totalOverhead = overheads.reduce((s, o) => s + Number(o.amount_usd || 0), 0);

  return (
    <div className="space-y-8">
      {/* Weighbridge Section */}
      <div className="space-y-4">
        <div className="flex flex-wrap justify-between items-center gap-4">
          <div>
            <h1 className="text-2xl font-bold">{uk ? "Вагова (ТТН), Залікова вага та Реалізація" : "Weighbridge (TTN), Accountable Weight & Sales"}</h1>
            <p className="text-xs font-mono text-muted">
              {uk ? "Автоматичний розрахунок усушки по вологості/смітності та зарахування виручки в P&L поля" : "Automatic moisture/impurity shrinkage calculation and field P&L revenue crediting"}
            </p>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() =>
                downloadCSV(
                  "lan_weighbridge_harvest.csv",
                  ["Date", "TTN", "Field", "Truck", "Net_kg", "Moisture_pct", "Impurity_pct", "Accountable_kg", "Price_USD_t", "Revenue_USD", "Buyer"],
                  harvests.map((h) => [
                    h.harvested_at,
                    h.ttn_number,
                    h.fields?.name || "",
                    h.truck_plate || "",
                    h.net_kg,
                    h.moisture_pct,
                    h.impurity_pct,
                    h.accountable_kg,
                    h.price_per_ton_usd,
                    h.total_revenue_usd,
                    h.buyer_name || "",
                  ])
                )
              }
              className="px-3 py-2 rounded-xl border border-white/15 bg-surface text-xs hover:border-volt"
            >
              ⬇ CSV {uk ? "Вагова" : "Weighbridge"}
            </button>
            <button
              type="button"
              onClick={() => onOpenModal("harvest")}
              className="px-4 py-2 rounded-xl bg-volt text-obsidian font-semibold text-xs"
            >
              + {uk ? "Нове зважування (ТТН)" : "Log Weighbridge TTN"}
            </button>
          </div>
        </div>

        <div className="grid sm:grid-cols-4 gap-4">
          <div className="p-4 rounded-2xl bg-surface border border-white/10">
            <div className="text-[11px] font-mono text-muted">{uk ? "БУНКЕРНА ВАГА" : "NET BUNKER WEIGHT"}</div>
            <div className="text-2xl font-bold mt-1">{totalBunkerT.toFixed(2)} т</div>
          </div>
          <div className="p-4 rounded-2xl bg-surface border border-white/10">
            <div className="text-[11px] font-mono text-muted">{uk ? "ЗАЛІКОВА ВАГА" : "ACCOUNTABLE WEIGHT"}</div>
            <div className="text-2xl font-bold mt-1 text-volt">{totalAccT.toFixed(2)} т</div>
          </div>
          <div className="p-4 rounded-2xl bg-surface border border-white/10">
            <div className="text-[11px] font-mono text-muted">{uk ? "ВТРАТИ (ВОЛОГА/СМІТТЯ)" : "SHRINKAGE LOSS"}</div>
            <div className="text-2xl font-bold mt-1 text-amber-300">-{shrinkageT.toFixed(2)} т</div>
          </div>
          <div className="p-4 rounded-2xl bg-surface border border-white/10">
            <div className="text-[11px] font-mono text-muted">{uk ? "ВИРУЧКА ВІД РЕАЛІЗАЦІЇ" : "TOTAL SALES"}</div>
            <div className="text-2xl font-bold mt-1 text-emerald-400">${Math.round(totalSales).toLocaleString()}</div>
          </div>
        </div>

        <div className="rounded-2xl bg-surface border border-white/10 overflow-x-auto">
          <table className="w-full text-left text-xs font-mono">
            <thead className="bg-obsidian text-muted border-b border-white/10">
              <tr>
                <th className="p-3.5">{uk ? "ДАТА / ТТН" : "DATE / TTN"}</th>
                <th className="p-3.5">{uk ? "ПОЛЕ" : "FIELD"}</th>
                <th className="p-3.5">{uk ? "НЕТТО (КГ)" : "NET (KG)"}</th>
                <th className="p-3.5">{uk ? "ВОЛОГА / СМІТТЯ" : "MOIST / IMPUR"}</th>
                <th className="p-3.5">{uk ? "ЗАЛІК (КГ)" : "ACCOUNTABLE"}</th>
                <th className="p-3.5">{uk ? "ПОКУПЕЦЬ" : "BUYER"}</th>
                <th className="p-3.5">{uk ? "ВИРУЧКА" : "REVENUE"}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/10">
              {harvests.map((h) => (
                <tr key={h.id}>
                  <td className="p-3.5">
                    <div className="text-volt">{h.ttn_number}</div>
                    <div className="text-muted text-[11px]">{h.harvested_at} • {h.truck_plate || "—"}</div>
                  </td>
                  <td className="p-3.5 font-sans font-medium">{h.fields?.name || "—"}</td>
                  <td className="p-3.5">{Number(h.net_kg).toLocaleString()}</td>
                  <td className="p-3.5 text-amber-300">{h.moisture_pct}% / {h.impurity_pct}%</td>
                  <td className="p-3.5 font-bold text-bone">{Number(h.accountable_kg).toLocaleString()}</td>
                  <td className="p-3.5 font-sans text-muted">{h.buyer_name || "—"} (${h.price_per_ton_usd}/т)</td>
                  <td className="p-3.5 font-bold text-emerald-400">${Math.round(Number(h.total_revenue_usd)).toLocaleString()}</td>
                </tr>
              ))}
              {harvests.length === 0 && (
                <tr>
                  <td colSpan={7} className="p-6 text-center text-muted font-sans">
                    {uk ? "Записів вагової ще немає." : "No weighbridge tickets yet."}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Overhead Expenses Section */}
      <div className="p-5 rounded-2xl bg-surface border border-white/10 space-y-4">
        <div className="flex flex-wrap justify-between items-center gap-4">
          <div>
            <h2 className="text-lg font-bold">{uk ? "Загальновиробничі (непрямі) витрати" : "Farm Overhead Expenses"}</h2>
            <p className="text-xs font-mono text-muted">
              {uk ? "Автоматично розподіляються на кожен гектар у P&L" : "Automatically allocated per hectare across all fields in P&L"}: <span className="text-amber-300">${Math.round(totalOverhead).toLocaleString()}</span>
            </p>
          </div>
          <button
            type="button"
            onClick={() => onOpenModal("overhead")}
            className="px-4 py-2 rounded-xl bg-volt text-obsidian font-semibold text-xs"
          >
            + {uk ? "Додати витрату" : "Add Expense"}
          </button>
        </div>

        <div className="space-y-2">
          {overheads.map((o) => (
            <div key={o.id} className="p-3 rounded-xl bg-obsidian border border-white/10 flex items-center justify-between text-xs">
              <div>
                <span className="font-mono text-volt mr-2">[{o.category}]</span>
                <span className="font-medium">{o.description}</span>
                <span className="text-muted font-mono ml-2">({o.expense_date})</span>
              </div>
              <span className="font-mono font-bold text-amber-300">${Number(o.amount_usd).toLocaleString()}</span>
            </div>
          ))}
          {overheads.length === 0 && <div className="text-xs text-muted">{uk ? "Непрямих витрат ще не додано." : "No overhead expenses recorded."}</div>}
        </div>
      </div>
    </div>
  );
}

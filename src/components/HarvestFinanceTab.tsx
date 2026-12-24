"use client";

import type { HarvestRecord, OverheadRecord } from "@/types/agro";

interface HarvestFinanceTabProps {
  lang: "uk" | "en";
  harvests: HarvestRecord[];
  overheads: OverheadRecord[];
  onOpenModal: (m: string) => void;
}

export default function HarvestFinanceTab({ lang, harvests, overheads, onOpenModal }: HarvestFinanceTabProps) {
  const uk = lang === "uk";
  const totalNetTons = harvests.reduce((s, h) => s + Number(h.net_kg || 0) / 1000, 0);
  const totalAcctTons = harvests.reduce((s, h) => s + Number(h.accountable_kg || 0) / 1000, 0);
  const totalRev = harvests.reduce((s, h) => s + Number(h.total_revenue_usd || 0), 0);
  const totalOh = overheads.reduce((s, o) => s + Number(o.amount_usd || 0), 0);
  const shrinkagePct = totalNetTons > 0 ? ((totalNetTons - totalAcctTons) / totalNetTons) * 100 : 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
            {uk ? "Вагова (ТТН), Врожай та Непрямі витрати" : "Weighbridge, Harvest & Overheads"}
          </h1>
          <p className="text-sm text-muted mt-0.5">
            {uk
              ? "Автоматичний перерахунок залікової ваги за вологістю і сміттям + рознесення офісних і земельних витрат"
              : "DSTU moisture/impurity weight adjustment & enterprise overhead cost tracking"}
          </p>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => onOpenModal("harvest")}
            className="px-4 py-2 rounded-xl bg-brand text-white font-semibold text-xs shadow-sm hover:bg-brand-dark"
          >
            + {uk ? "Нове зважування (ТТН)" : "Log Weighbridge TTN"}
          </button>
          <button
            type="button"
            onClick={() => onOpenModal("overhead")}
            className="px-4 py-2 rounded-xl bg-card border border-line font-semibold text-xs hover:border-brand"
          >
            + {uk ? "Непряма витрата" : "Add Overhead"}
          </button>
        </div>
      </div>

      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-5 rounded-2xl bg-card border border-line shadow-soft">
          <div className="text-[11px] font-semibold uppercase text-muted">{uk ? "Бункерна (Нетто)" : "Physical Net"}</div>
          <div className="text-2xl font-extrabold mt-1">{totalNetTons.toFixed(1)} т</div>
        </div>
        <div className="p-5 rounded-2xl bg-card border border-line shadow-soft">
          <div className="text-[11px] font-semibold uppercase text-muted">{uk ? "Залікова вага" : "Accountable Weight"}</div>
          <div className="text-2xl font-extrabold mt-1 text-brand dark:text-brand-volt">{totalAcctTons.toFixed(1)} т</div>
          <div className="text-xs text-muted mt-0.5">{uk ? "Усушка/доробка" : "Shrinkage"}: {shrinkagePct.toFixed(1)}%</div>
        </div>
        <div className="p-5 rounded-2xl bg-card border border-line shadow-soft">
          <div className="text-[11px] font-semibold uppercase text-muted">{uk ? "Виручка по ТТН" : "TTN Revenue"}</div>
          <div className="text-2xl font-extrabold mt-1">${Math.round(totalRev).toLocaleString()}</div>
        </div>
        <div className="p-5 rounded-2xl bg-card border border-line shadow-soft">
          <div className="text-[11px] font-semibold uppercase text-muted">{uk ? "Непрямі витрати" : "Total Overheads"}</div>
          <div className="text-2xl font-extrabold mt-1 text-amber-600 dark:text-amber-400">${Math.round(totalOh).toLocaleString()}</div>
        </div>
      </div>

      {/* Harvest Logs */}
      <div className="p-5 rounded-2xl bg-card border border-line shadow-soft space-y-3">
        <h2 className="font-bold text-base">{uk ? "Журнал вагової (ТТН)" : "Weighbridge Journal"}</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-line text-muted uppercase text-[10px]">
                <th className="py-2 pr-3">ТТН / {uk ? "Авто" : "Truck"}</th>
                <th className="py-2 pr-3">{uk ? "Поле" : "Field"}</th>
                <th className="py-2 pr-3 text-right">{uk ? "Нетто (кг)" : "Net kg"}</th>
                <th className="py-2 pr-3 text-right">{uk ? "Вол. / Сміт." : "Moist / Imp"}</th>
                <th className="py-2 pr-3 text-right">{uk ? "Залікова (кг)" : "Acct kg"}</th>
                <th className="py-2 pr-3 text-right">$/т</th>
                <th className="py-2 text-right">{uk ? "Виручка" : "Revenue"}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {harvests.map((h) => (
                <tr key={h.id} className="hover:bg-card2/50">
                  <td className="py-2.5 pr-3">
                    <div className="font-mono font-semibold">{h.ttn_number}</div>
                    <div className="text-[10px] text-muted">{h.truck_plate || "—"} • {h.buyer_name || "—"}</div>
                  </td>
                  <td className="py-2.5 pr-3 font-medium">{h.fields?.name || "—"} ({h.fields?.crop || ""})</td>
                  <td className="py-2.5 pr-3 text-right font-mono">{Number(h.net_kg).toLocaleString()}</td>
                  <td className="py-2.5 pr-3 text-right font-mono">{h.moisture_pct}% / {h.impurity_pct}%</td>
                  <td className="py-2.5 pr-3 text-right font-mono font-bold text-brand dark:text-brand-volt">
                    {Number(h.accountable_kg).toLocaleString()}
                  </td>
                  <td className="py-2.5 pr-3 text-right font-mono">${h.price_per_ton_usd}</td>
                  <td className="py-2.5 text-right font-mono font-bold">${Math.round(Number(h.total_revenue_usd)).toLocaleString()}</td>
                </tr>
              ))}
              {harvests.length === 0 && (
                <tr>
                  <td colSpan={7} className="py-6 text-center text-muted">{uk ? "Зважувань ще немає." : "No weighbridge tickets yet."}</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Overhead Expenses */}
      <div className="p-5 rounded-2xl bg-card border border-line shadow-soft space-y-3">
        <h2 className="font-bold text-base">{uk ? "Непрямі та загальногосподарські витрати" : "Overhead Expenses"}</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-line text-muted uppercase text-[10px]">
                <th className="py-2 pr-3">{uk ? "Дата" : "Date"}</th>
                <th className="py-2 pr-3">{uk ? "Стаття" : "Category"}</th>
                <th className="py-2 pr-3">{uk ? "Опис" : "Description"}</th>
                <th className="py-2 text-right">{uk ? "Сума" : "Amount"}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {overheads.map((o) => (
                <tr key={o.id} className="hover:bg-card2/50">
                  <td className="py-2.5 pr-3 font-mono">{o.expense_date}</td>
                  <td className="py-2.5 pr-3">
                    <span className="px-2 py-0.5 rounded-full bg-card2 text-[11px]">{o.category}</span>
                  </td>
                  <td className="py-2.5 pr-3 font-medium">{o.description}</td>
                  <td className="py-2.5 text-right font-mono font-bold text-amber-600 dark:text-amber-400">
                    ${Math.round(Number(o.amount_usd)).toLocaleString()}
                  </td>
                </tr>
              ))}
              {overheads.length === 0 && (
                <tr>
                  <td colSpan={4} className="py-6 text-center text-muted">{uk ? "Непрямих витрат ще не додано." : "No overheads added yet."}</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

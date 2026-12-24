"use client";

import { downloadCsv } from "@/lib/csv";
import type { FleetRecord, OperationRecord } from "@/types/agro";

interface FleetPayrollTabProps {
  lang: "uk" | "en";
  fleet: FleetRecord[];
  operations: OperationRecord[];
  onOpenModal: (m: string) => void;
}

export default function FleetPayrollTab({ lang, fleet, operations, onOpenModal }: FleetPayrollTabProps) {
  const uk = lang === "uk";

  // Aggregate operator payroll & fuel from completed operations
  const payrollMap: Record<string, { ops: number; ha: number; fuel: number; pay: number }> = {};
  operations
    .filter((o) => o.status === "Done" && o.operator_name)
    .forEach((o) => {
      const name = o.operator_name as string;
      if (!payrollMap[name]) payrollMap[name] = { ops: 0, ha: 0, fuel: 0, pay: 0 };
      payrollMap[name].ops += 1;
      payrollMap[name].ha += Number(o.fields?.area_ha || 0);
      payrollMap[name].fuel += Number(o.fuel_liters || 0);
      payrollMap[name].pay += Number(o.labor_cost_usd || 0);
    });
  const payrollRows = Object.entries(payrollMap).sort((a, b) => b[1].pay - a[1].pay);

  const exportPayrollCsv = () => {
    downloadCsv(
      "lan-payroll.csv",
      ["Механізатор", "Операцій", "Оброблено (га)", "Пальне (л)", "Нараховано ($)"],
      payrollRows.map(([name, d]) => [name, d.ops, Math.round(d.ha), Math.round(d.fuel), Math.round(d.pay)])
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
            {uk ? "Техніка, ПММ та Зарплата механізаторів" : "Fleet, Fuel Telemetry & Payroll"}
          </h1>
          <p className="text-sm text-muted mt-0.5">
            {uk ? "Контроль паливних баків, GPS-трекерів та автоматична відомість оплати праці" : "Fuel tank tracking, GPS units & automatic operator payroll"}
          </p>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => onOpenModal("fleet")}
            className="px-4 py-2 rounded-xl bg-brand text-white font-semibold text-xs shadow-sm hover:bg-brand-dark"
          >
            + {uk ? "Додати техніку" : "Add Fleet Unit"}
          </button>
          <button
            type="button"
            onClick={exportPayrollCsv}
            className="px-3.5 py-2 rounded-xl bg-card2 border border-line text-xs font-medium text-muted hover:text-ink"
          >
            ↓ CSV {uk ? "Відомість" : "Payroll"}
          </button>
        </div>
      </div>

      {/* Fleet Cards */}
      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {fleet.map((u) => {
          const fuelPct = Math.max(0, Math.min(100, Number(u.fuel_pct || 0)));
          const fuelColor = fuelPct < 25 ? "bg-rose-500" : fuelPct < 50 ? "bg-amber-500" : "bg-brand";
          return (
            <div key={u.id} className="p-5 rounded-2xl bg-card border border-line shadow-soft space-y-3">
              <div className="flex items-start justify-between">
                <div>
                  <div className="text-[11px] font-mono text-muted">{u.machine_type} • {u.external_tracker_id || "No GPS"}</div>
                  <h3 className="font-bold text-base mt-0.5">{u.name}</h3>
                </div>
                <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300 text-[10px] font-semibold">
                  {u.status}
                </span>
              </div>

              <div className="space-y-1">
                <div className="flex justify-between text-xs">
                  <span className="text-muted">{uk ? "Рівень пального" : "Fuel Level"}</span>
                  <span className="font-mono font-bold">{fuelPct}%</span>
                </div>
                <div className="w-full h-2 rounded-full bg-card2 overflow-hidden">
                  <div className={`h-full rounded-full ${fuelColor}`} style={{ width: `${fuelPct}%` }} />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2 pt-1 text-center text-xs">
                <div className="p-2 rounded-lg bg-card2">
                  <div className="text-[10px] text-muted">{uk ? "Норма" : "Norm"}</div>
                  <div className="font-mono font-semibold">{u.fuel_norm_l_ha} л/га</div>
                </div>
                <div className="p-2 rounded-lg bg-card2">
                  <div className="text-[10px] text-muted">{uk ? "Мотогодини" : "Hours"}</div>
                  <div className="font-mono font-semibold">{u.engine_hours}</div>
                </div>
                <div className="p-2 rounded-lg bg-card2">
                  <div className="text-[10px] text-muted">{uk ? "Механізатор" : "Operator"}</div>
                  <div className="font-medium truncate">{u.operator_name || "—"}</div>
                </div>
              </div>
            </div>
          );
        })}
        {fleet.length === 0 && (
          <div className="sm:col-span-2 lg:col-span-3 p-8 rounded-2xl bg-card border border-line text-center text-sm text-muted">
            {uk ? "Техніки ще немає. Натисніть «+ Додати техніку»." : "No fleet machines added yet."}
          </div>
        )}
      </div>

      {/* Operator Payroll */}
      <div className="p-5 rounded-2xl bg-card border border-line shadow-soft space-y-3">
        <h2 className="font-bold text-base">{uk ? "Відомість нарахування зарплати механізаторам" : "Operator Payroll Summary"}</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-line text-muted uppercase text-[10px]">
                <th className="py-2 pr-3">{uk ? "Механізатор" : "Operator"}</th>
                <th className="py-2 pr-3 text-right">{uk ? "Операцій" : "Ops"}</th>
                <th className="py-2 pr-3 text-right">{uk ? "Площа (га)" : "Area (ha)"}</th>
                <th className="py-2 pr-3 text-right">{uk ? "Пальне (л)" : "Fuel (L)"}</th>
                <th className="py-2 text-right">{uk ? "До виплати" : "Payroll"}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {payrollRows.map(([name, d]) => (
                <tr key={name} className="hover:bg-card2/50">
                  <td className="py-2.5 pr-3 font-semibold">{name}</td>
                  <td className="py-2.5 pr-3 text-right font-mono">{d.ops}</td>
                  <td className="py-2.5 pr-3 text-right font-mono">{Math.round(d.ha)}</td>
                  <td className="py-2.5 pr-3 text-right font-mono">{Math.round(d.fuel)} л</td>
                  <td className="py-2.5 text-right font-mono font-bold text-brand dark:text-brand-volt">
                    ${Math.round(d.pay).toLocaleString()}
                  </td>
                </tr>
              ))}
              {payrollRows.length === 0 && (
                <tr>
                  <td colSpan={5} className="py-6 text-center text-muted">
                    {uk ? "Відомість формується автоматично після виконання агрооперацій із зазначенням механізатора." : "Payroll populates from completed operations."}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

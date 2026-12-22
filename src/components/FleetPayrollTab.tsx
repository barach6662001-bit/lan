"use client";

import type { FleetRecord, OperationRecord } from "@/types/agro";
import type { Lang } from "@/lib/i18n";

interface FleetPayrollTabProps {
  lang: Lang;
  fleet: FleetRecord[];
  operations: OperationRecord[];
  onOpenModal: (modal: string) => void;
}

export default function FleetPayrollTab({ lang, fleet, operations, onOpenModal }: FleetPayrollTabProps) {
  const uk = lang === "uk";

  // Aggregate operator payroll & fuel usage from completed operations
  const payrollMap: Record<string, { ops: number; ha: number; fuel: number; pay: number }> = {};
  operations
    .filter((o) => o.status === "Done")
    .forEach((o) => {
      const opName = o.operator_name || (uk ? "Не вказано" : "Unassigned");
      if (!payrollMap[opName]) payrollMap[opName] = { ops: 0, ha: 0, fuel: 0, pay: 0 };
      payrollMap[opName].ops += 1;
      payrollMap[opName].ha += Number(o.fields?.area_ha || 0);
      payrollMap[opName].fuel += Number(o.fuel_liters || 0);
      payrollMap[opName].pay += Number(o.labor_cost_usd || 0);
    });
  const payrollEntries = Object.entries(payrollMap);

  return (
    <div className="space-y-8">
      <div className="space-y-4">
        <div className="flex flex-wrap justify-between items-center gap-4">
          <div>
            <h1 className="text-2xl font-bold">{uk ? "Парк техніки та CAN-Bus Телематика" : "Machinery Fleet & CAN-Bus Telematics"}</h1>
            <p className="text-xs font-mono text-muted">
              {uk ? "Прив'язка GPS-трекерів, мотогодини, норми витрати пального" : "GPS tracker binding, engine hours, and fuel consumption norms"}
            </p>
          </div>
          <button
            type="button"
            onClick={() => onOpenModal("fleet")}
            className="px-4 py-2 rounded-xl bg-volt text-obsidian font-semibold text-xs"
          >
            + {uk ? "Додати техніку" : "Add Machine"}
          </button>
        </div>

        <div className="grid md:grid-cols-3 gap-4">
          {fleet.map((fl) => (
            <div key={fl.id} className="p-5 rounded-2xl bg-surface border border-white/10 space-y-3">
              <div className="flex items-start justify-between">
                <div>
                  <div className="text-[11px] font-mono text-muted">{fl.machine_type} • {fl.external_tracker_id || "NO-GPS"}</div>
                  <div className="font-bold text-base mt-0.5">{fl.name}</div>
                </div>
                <span className={`px-2 py-0.5 rounded text-[11px] font-mono ${fl.status === "Active" ? "bg-emerald-500/20 text-emerald-300" : "bg-surface2 text-muted"}`}>
                  {fl.status}
                </span>
              </div>
              <div className="text-xs text-muted">{uk ? "Механізатор" : "Operator"}: <span className="text-bone">{fl.operator_name || "—"}</span></div>
              <div className="grid grid-cols-3 gap-2 text-xs font-mono">
                <div className="p-2.5 rounded-xl bg-obsidian border border-white/10">
                  <div className="text-muted">FUEL</div>
                  <div className="text-volt font-bold">{fl.fuel_pct}%</div>
                </div>
                <div className="p-2.5 rounded-xl bg-obsidian border border-white/10">
                  <div className="text-muted">HOURS</div>
                  <div className="font-bold">{fl.engine_hours}</div>
                </div>
                <div className="p-2.5 rounded-xl bg-obsidian border border-white/10">
                  <div className="text-muted">L/HA</div>
                  <div className="font-bold">{fl.fuel_norm_l_ha}</div>
                </div>
              </div>
            </div>
          ))}
          {fleet.length === 0 && (
            <div className="text-sm text-muted">{uk ? "Техніки ще не додано." : "No fleet units yet."}</div>
          )}
        </div>
      </div>

      {/* Operator Payroll & Fuel Accounting */}
      <div className="p-5 rounded-2xl bg-surface border border-white/10 space-y-4">
        <h2 className="text-lg font-bold">{uk ? "Виробіток, ПММ та нарахована зарплата механізаторів" : "Operator Productivity, Fuel & Piece-Rate Payroll"}</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs font-mono">
            <thead className="text-muted border-b border-white/10">
              <tr>
                <th className="py-2.5 pr-3">{uk ? "МЕХАНІЗАТОР" : "OPERATOR"}</th>
                <th className="py-2.5 pr-3">{uk ? "ОПЕРАЦІЙ" : "OPS"}</th>
                <th className="py-2.5 pr-3">{uk ? "ОБРОБЛЕНО ГА" : "AREA HA"}</th>
                <th className="py-2.5 pr-3">{uk ? "СПИСАНО ПММ (Л)" : "FUEL (L)"}</th>
                <th className="py-2.5">{uk ? "НАРАХОВАНО ЗП" : "PAYROLL (USD)"}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/10">
              {payrollEntries.map(([name, st]) => (
                <tr key={name}>
                  <td className="py-3 pr-3 font-sans font-medium text-bone">{name}</td>
                  <td className="py-3 pr-3">{st.ops}</td>
                  <td className="py-3 pr-3">{st.ha} ha</td>
                  <td className="py-3 pr-3 text-amber-300">{st.fuel} L</td>
                  <td className="py-3 font-bold text-volt">${Math.round(st.pay).toLocaleString()}</td>
                </tr>
              ))}
              {payrollEntries.length === 0 && (
                <tr>
                  <td colSpan={5} className="py-6 text-center text-muted font-sans">
                    {uk ? "Проведіть агрооперації, щоб побачити розрахунок виробітку та ЗП." : "Complete agro-operations to see operator payroll."}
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

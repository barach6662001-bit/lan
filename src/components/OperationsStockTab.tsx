"use client";

import type { InventoryRecord, OperationRecord } from "@/types/agro";
import type { Lang } from "@/lib/i18n";
import { downloadCSV } from "@/lib/csv";

interface OperationsStockTabProps {
  lang: Lang;
  operations: OperationRecord[];
  inventory: InventoryRecord[];
  onOpenModal: (modal: string) => void;
  onCompleteOp: (id: string) => void;
  onTopUpStock: (item: InventoryRecord) => void;
}

export default function OperationsStockTab({
  lang,
  operations,
  inventory,
  onOpenModal,
  onCompleteOp,
  onTopUpStock,
}: OperationsStockTabProps) {
  const uk = lang === "uk";
  const stockValue = inventory.reduce((s, i) => s + Number(i.qty || 0) * Number(i.unit_price_usd || 0), 0);

  return (
    <div className="space-y-8">
      {/* Operations Section */}
      <div className="space-y-4">
        <div className="flex flex-wrap justify-between items-center gap-4">
          <div>
            <h1 className="text-2xl font-bold">{uk ? "Агрооперації (План / Факт та контроль норм)" : "Agro-Operations (Plan / Actual & Rate Control)"}</h1>
            <p className="text-xs font-mono text-muted">
              {uk ? "При статусі Done тригер БД автоматично списує ТМЦ зі складу та оновлює P&L поля" : "Status 'Done' triggers automatic PostgreSQL stock write-off and field P&L update"}
            </p>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() =>
                downloadCSV(
                  "lan_operations_writeoff.csv",
                  ["Date", "Field", "Type", "Operation", "Material", "PlannedRate_ha", "ActualQty", "Fuel_L", "Labor_USD", "TotalCost_USD", "Status"],
                  operations.map((o) => [
                    o.performed_at,
                    o.fields?.name || "",
                    o.op_type,
                    o.title,
                    o.inventory_items?.name || "",
                    o.planned_rate_ha,
                    o.material_qty,
                    o.fuel_liters,
                    o.labor_cost_usd,
                    o.total_cost_usd,
                    o.status,
                  ])
                )
              }
              className="px-3 py-2 rounded-xl border border-white/15 bg-surface text-xs hover:border-volt"
            >
              ⬇ CSV {uk ? "Акт списання" : "Write-Offs"}
            </button>
            <button
              type="button"
              onClick={() => onOpenModal("op")}
              className="px-4 py-2 rounded-xl bg-volt text-obsidian font-semibold text-xs"
            >
              + {uk ? "Нова операція" : "New Operation"}
            </button>
          </div>
        </div>

        <div className="rounded-2xl bg-surface border border-white/10 overflow-x-auto">
          <table className="w-full text-left text-xs font-mono">
            <thead className="bg-obsidian text-muted border-b border-white/10">
              <tr>
                <th className="p-3.5">{uk ? "ДАТА" : "DATE"}</th>
                <th className="p-3.5">{uk ? "ПОЛЕ" : "FIELD"}</th>
                <th className="p-3.5">{uk ? "ОПЕРАЦІЯ" : "OPERATION"}</th>
                <th className="p-3.5">{uk ? "ПЛАН / ФАКТ ТМЦ" : "PLAN / ACTUAL"}</th>
                <th className="p-3.5">{uk ? "ПММ / ЗП" : "FUEL / LABOR"}</th>
                <th className="p-3.5">{uk ? "СУМА" : "TOTAL"}</th>
                <th className="p-3.5">{uk ? "СТАТУС" : "STATUS"}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/10">
              {operations.map((o) => {
                const area = Number(o.fields?.area_ha || 0);
                const plannedQty = Math.round(Number(o.planned_rate_ha || 0) * area);
                const isOverrun = plannedQty > 0 && Number(o.material_qty) > plannedQty * 1.05;
                return (
                  <tr key={o.id}>
                    <td className="p-3.5">{o.performed_at}</td>
                    <td className="p-3.5 font-sans font-medium">{o.fields?.name || "—"}</td>
                    <td className="p-3.5 font-sans">
                      <div>{o.title}</div>
                      <div className="text-[11px] text-muted">{o.op_type} • {o.operator_name || "—"}</div>
                    </td>
                    <td className="p-3.5">
                      <div>{o.inventory_items?.name || "—"}</div>
                      <div className={isOverrun ? "text-rose-400 font-bold" : "text-muted"}>
                        {plannedQty > 0 ? `${uk ? "План" : "Plan"}: ${plannedQty} → ` : ""}
                        {o.material_qty} {o.inventory_items?.unit || ""}
                        {isOverrun ? ` (${uk ? "ПЕРЕВИТРАТА!" : "OVERRUN!"})` : ""}
                      </div>
                    </td>
                    <td className="p-3.5 text-muted">
                      {o.fuel_liters} L / ${o.labor_cost_usd}
                    </td>
                    <td className="p-3.5 text-amber-300 font-semibold">${Math.round(Number(o.total_cost_usd)).toLocaleString()}</td>
                    <td className="p-3.5">
                      {o.status === "Done" ? (
                        <span className="px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300">Done</span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => onCompleteOp(o.id)}
                          className="px-2.5 py-1 rounded bg-volt text-obsidian font-semibold hover:brightness-110"
                        >
                          ✓ {uk ? "Провести (списати)" : "Complete"}
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
              {operations.length === 0 && (
                <tr>
                  <td colSpan={7} className="p-6 text-center text-muted font-sans">
                    {uk ? "Операцій ще немає." : "No operations recorded yet."}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Warehouse Inventory Section */}
      <div className="space-y-4">
        <div className="flex flex-wrap justify-between items-center gap-4">
          <div>
            <h2 className="text-xl font-bold">{uk ? "Склад ТМЦ" : "Warehouse Inventory"}</h2>
            <p className="text-xs font-mono text-muted">
              {uk ? "Оціночна вартість залишків на складі" : "Total warehouse stock value"}: <span className="text-volt">${Math.round(stockValue).toLocaleString()}</span>
            </p>
          </div>
          <button
            type="button"
            onClick={() => onOpenModal("inv")}
            className="px-4 py-2 rounded-xl bg-volt text-obsidian font-semibold text-xs"
          >
            + {uk ? "Нова позиція ТМЦ" : "Add Material"}
          </button>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {inventory.map((item) => {
            const isLow = Number(item.qty) <= Number(item.min_qty);
            return (
              <div
                key={item.id}
                className={`p-5 rounded-2xl bg-surface border space-y-3 ${isLow ? "border-amber-400/50" : "border-white/10"}`}
              >
                <div className="flex justify-between items-center text-[11px] font-mono">
                  <span className="text-muted">{item.category}</span>
                  {isLow && <span className="px-2 py-0.5 rounded bg-amber-500/20 text-amber-300">{uk ? "МАЛО" : "LOW"}</span>}
                </div>
                <div className="font-semibold text-sm">{item.name}</div>
                <div className="text-2xl font-bold text-volt">
                  {Number(item.qty).toLocaleString()} <span className="text-xs text-muted">{item.unit}</span>
                </div>
                <div className="flex items-center justify-between text-xs font-mono text-muted pt-1 border-t border-white/10">
                  <span>${item.unit_price_usd}/{item.unit}</span>
                  <button
                    type="button"
                    onClick={() => onTopUpStock(item)}
                    className="text-volt hover:underline"
                  >
                    + {uk ? "Прихід" : "Restock"}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

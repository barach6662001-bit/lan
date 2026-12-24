"use client";

import { useState } from "react";
import { downloadCsv } from "@/lib/csv";
import type { InventoryRecord, OperationRecord, StockReceiptRecord } from "@/types/agro";

interface OperationsStockTabProps {
  lang: "uk" | "en";
  operations: OperationRecord[];
  inventory: InventoryRecord[];
  receipts: StockReceiptRecord[];
  onOpenModal: (m: string) => void;
  onCompleteOp: (id: string) => Promise<void>;
  onOpenReceiptForItem: (item: InventoryRecord) => void;
}

export default function OperationsStockTab({
  lang,
  operations,
  inventory,
  receipts,
  onOpenModal,
  onCompleteOp,
  onOpenReceiptForItem,
}: OperationsStockTabProps) {
  const uk = lang === "uk";
  const [subTab, setSubTab] = useState<"stock" | "ops" | "ledger">("stock");

  const totalStockValue = inventory.reduce((s, i) => s + Number(i.qty || 0) * Number(i.unit_price_usd || 0), 0);

  // Calculate planned material demand per inventory item
  const demandByItem: Record<string, number> = {};
  operations
    .filter((o) => o.status === "Planned" && o.inventory_item_id)
    .forEach((o) => {
      const id = o.inventory_item_id as string;
      const area = Number(o.fields?.area_ha || 0);
      const need = Number(o.material_qty) > 0 ? Number(o.material_qty) : Number(o.planned_rate_ha || 0) * area;
      demandByItem[id] = (demandByItem[id] || 0) + need;
    });

  const exportStockCsv = () => {
    downloadCsv(
      "lan-warehouse.csv",
      ["SKU", "Категорія", "Назва ТМЦ", "Залишок", "Од.", "Мін. поріг", "Середня ціна ($)", "Вартість ($)"],
      inventory.map((i) => [
        i.sku || "",
        i.category,
        i.name,
        i.qty,
        i.unit,
        i.min_qty,
        i.unit_price_usd,
        Math.round(Number(i.qty) * Number(i.unit_price_usd)),
      ])
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
            {uk ? "Склад ТМЦ та Агрооперації" : "Warehouse & Agro-Operations"}
          </h1>
          <p className="text-sm text-muted mt-0.5">
            {uk
              ? "Оприбуткування накладних із середньозваженою ціною, автосписання та контроль дефіциту"
              : "Stock receipts with weighted-average pricing, auto write-offs & procurement planning"}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => onOpenModal("receipt")}
            className="px-4 py-2 rounded-xl bg-brand text-white font-semibold text-xs shadow-sm hover:bg-brand-dark transition"
          >
            + {uk ? "Прихід на склад" : "Record Stock-In"}
          </button>
          <button
            type="button"
            onClick={() => onOpenModal("op")}
            className="px-4 py-2 rounded-xl bg-card border border-line font-semibold text-xs hover:border-brand transition"
          >
            + {uk ? "Нова агрооперація" : "New Operation"}
          </button>
          <button
            type="button"
            onClick={exportStockCsv}
            className="px-3.5 py-2 rounded-xl bg-card2 border border-line text-xs font-medium text-muted hover:text-ink"
          >
            ↓ CSV
          </button>
        </div>
      </div>

      {/* Sub-navigation + Summary KPI strip */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-xl bg-card2 p-1 border border-line">
          <button
            type="button"
            onClick={() => setSubTab("stock")}
            className={`px-4 py-1.5 rounded-lg text-xs font-semibold transition ${
              subTab === "stock" ? "bg-card text-ink shadow-sm" : "text-muted hover:text-ink"
            }`}
          >
            📦 {uk ? `Склад ТМЦ (${inventory.length})` : `Warehouse (${inventory.length})`}
          </button>
          <button
            type="button"
            onClick={() => setSubTab("ops")}
            className={`px-4 py-1.5 rounded-lg text-xs font-semibold transition ${
              subTab === "ops" ? "bg-card text-ink shadow-sm" : "text-muted hover:text-ink"
            }`}
          >
            🚜 {uk ? `Агрооперації (${operations.length})` : `Operations (${operations.length})`}
          </button>
          <button
            type="button"
            onClick={() => setSubTab("ledger")}
            className={`px-4 py-1.5 rounded-lg text-xs font-semibold transition ${
              subTab === "ledger" ? "bg-card text-ink shadow-sm" : "text-muted hover:text-ink"
            }`}
          >
            📋 {uk ? `Журнал приходів (${receipts.length})` : `Receipt Ledger (${receipts.length})`}
          </button>
        </div>

        <div className="px-4 py-2 rounded-xl bg-card border border-line text-xs flex items-center gap-3">
          <span className="text-muted">{uk ? "Вартість залишків:" : "Total Stock Value:"}</span>
          <span className="font-mono font-bold text-base text-brand dark:text-brand-volt">
            ${Math.round(totalStockValue).toLocaleString()}
          </span>
        </div>
      </div>

      {/* WAREHOUSE VIEW */}
      {subTab === "stock" && (
        <div className="p-5 rounded-2xl bg-card border border-line shadow-soft space-y-4">
          <div className="p-3.5 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900 text-xs text-emerald-900 dark:text-emerald-200 flex flex-wrap items-center justify-between gap-2">
            <span>
              💡{" "}
              {uk
                ? "Натисніть «+ Прихід» біля будь-якої позиції або зверху, щоб оформити накладну: кількість збільшиться, а ціна за одиницю перерахується за середньозваженою формулою."
                : "Click '+ Stock-In' on any row or top right to record a supplier invoice with automatic weighted-average cost recalculation."}
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-line text-muted uppercase text-[10px]">
                  <th className="py-2.5 pr-3">{uk ? "Назва ТМЦ" : "Item"}</th>
                  <th className="py-2.5 pr-3">{uk ? "Категорія" : "Category"}</th>
                  <th className="py-2.5 pr-3 text-right">{uk ? "Залишок" : "In Stock"}</th>
                  <th className="py-2.5 pr-3 text-right">{uk ? "Під план" : "Planned Need"}</th>
                  <th className="py-2.5 pr-3 text-right">{uk ? "Ціна/од." : "Avg Price"}</th>
                  <th className="py-2.5 pr-3 text-right">{uk ? "Сума" : "Value"}</th>
                  <th className="py-2.5 text-right">{uk ? "Дія" : "Action"}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {inventory.map((item) => {
                  const isLow = Number(item.qty) <= Number(item.min_qty);
                  const need = demandByItem[item.id] || 0;
                  const deficit = Math.max(0, need - Number(item.qty));
                  return (
                    <tr key={item.id} className="hover:bg-card2/50">
                      <td className="py-3 pr-3">
                        <div className="font-semibold">{item.name}</div>
                        {item.sku && <div className="text-[10px] font-mono text-muted">{item.sku}</div>}
                      </td>
                      <td className="py-3 pr-3">
                        <span className="px-2 py-0.5 rounded-full bg-card2 text-[11px]">{item.category}</span>
                      </td>
                      <td className="py-3 pr-3 text-right font-mono">
                        <span className={isLow ? "text-rose-600 font-bold" : "font-semibold"}>
                          {Number(item.qty).toLocaleString()} {item.unit}
                        </span>
                        <div className="text-[10px] text-muted">min: {item.min_qty}</div>
                      </td>
                      <td className="py-3 pr-3 text-right font-mono">
                        {need > 0 ? (
                          <div>
                            <span>{Math.round(need * 10) / 10} {item.unit}</span>
                            {deficit > 0 && (
                              <div className="text-[10px] text-rose-600 font-bold">
                                {uk ? "Дефіцит" : "Gap"}: -{Math.round(deficit * 10) / 10}
                              </div>
                            )}
                          </div>
                        ) : (
                          <span className="text-muted">—</span>
                        )}
                      </td>
                      <td className="py-3 pr-3 text-right font-mono">${Number(item.unit_price_usd).toFixed(2)}</td>
                      <td className="py-3 pr-3 text-right font-mono font-semibold">
                        ${Math.round(Number(item.qty) * Number(item.unit_price_usd)).toLocaleString()}
                      </td>
                      <td className="py-3 text-right">
                        <button
                          type="button"
                          onClick={() => onOpenReceiptForItem(item)}
                          className="px-3 py-1.5 rounded-lg bg-brand text-white font-semibold text-[11px] hover:bg-brand-dark transition"
                        >
                          + {uk ? "Прихід" : "Stock-In"}
                        </button>
                      </td>
                    </tr>
                  );
                })}
                {inventory.length === 0 && (
                  <tr>
                    <td colSpan={7} className="py-8 text-center text-muted">
                      {uk ? "Склад порожній. Натисніть «+ Прихід на склад», щоб додати першу позицію." : "Warehouse empty. Click '+ Record Stock-In' to add stock."}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* OPERATIONS VIEW */}
      {subTab === "ops" && (
        <div className="p-5 rounded-2xl bg-card border border-line shadow-soft">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-line text-muted uppercase text-[10px]">
                  <th className="py-2.5 pr-3">{uk ? "Операція" : "Operation"}</th>
                  <th className="py-2.5 pr-3">{uk ? "Поле" : "Field"}</th>
                  <th className="py-2.5 pr-3">{uk ? "ТМЦ / Норма" : "Material / Plan"}</th>
                  <th className="py-2.5 pr-3 text-right">{uk ? "Факт" : "Actual"}</th>
                  <th className="py-2.5 pr-3 text-right">{uk ? "Пальне" : "Fuel"}</th>
                  <th className="py-2.5 pr-3 text-right">{uk ? "Витрати" : "Total Cost"}</th>
                  <th className="py-2.5 text-right">{uk ? "Статус" : "Status"}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {operations.map((op) => {
                  const area = Number(op.fields?.area_ha || 0);
                  const plannedTotal = Math.round(Number(op.planned_rate_ha || 0) * area * 10) / 10;
                  const overrun = op.status === "Done" && plannedTotal > 0 && Number(op.material_qty) > plannedTotal * 1.05;
                  return (
                    <tr key={op.id} className="hover:bg-card2/50">
                      <td className="py-3 pr-3">
                        <div className="font-semibold">{op.title}</div>
                        <div className="text-[10px] text-muted">
                          {op.op_type} • {op.performed_at} {op.operator_name ? `• ${op.operator_name}` : ""}
                        </div>
                      </td>
                      <td className="py-3 pr-3 font-medium">
                        {op.fields?.name || "—"} <span className="text-muted">({area} га)</span>
                      </td>
                      <td className="py-3 pr-3">
                        <div>{op.inventory_items?.name || (uk ? "Без ТМЦ" : "No material")}</div>
                        {plannedTotal > 0 && (
                          <div className="text-[10px] font-mono text-muted">
                            {uk ? "План" : "Plan"}: {plannedTotal} {op.inventory_items?.unit || ""} ({op.planned_rate_ha}/га)
                          </div>
                        )}
                      </td>
                      <td className="py-3 pr-3 text-right font-mono">
                        <span className={overrun ? "text-rose-600 font-bold" : ""}>
                          {op.material_qty} {op.inventory_items?.unit || ""}
                        </span>
                        {overrun && <div className="text-[10px] text-rose-600 font-semibold">⚠ {uk ? "Перевитрата" : "Overrun"}</div>}
                      </td>
                      <td className="py-3 pr-3 text-right font-mono">{op.fuel_liters} л</td>
                      <td className="py-3 pr-3 text-right font-mono font-semibold">${Math.round(Number(op.total_cost_usd)).toLocaleString()}</td>
                      <td className="py-3 text-right">
                        {op.status === "Done" ? (
                          <span className="px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300 font-semibold text-[11px]">
                            {uk ? "Виконано" : "Done"}
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => onCompleteOp(op.id)}
                            className="px-3 py-1 rounded-lg bg-brand text-white font-semibold text-[11px] hover:bg-brand-dark"
                          >
                            ✓ {uk ? "Виконати і списати" : "Complete & Deduct"}
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
                {operations.length === 0 && (
                  <tr>
                    <td colSpan={7} className="py-8 text-center text-muted">
                      {uk ? "Операцій ще немає. Натисніть «+ Нова агрооперація» або застосуйте техкарту в розділі Поля." : "No operations recorded yet."}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* STOCK RECEIPTS LEDGER VIEW */}
      {subTab === "ledger" && (
        <div className="p-5 rounded-2xl bg-card border border-line shadow-soft">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-line text-muted uppercase text-[10px]">
                  <th className="py-2.5 pr-3">{uk ? "Дата" : "Date"}</th>
                  <th className="py-2.5 pr-3">{uk ? "ТМЦ" : "Material"}</th>
                  <th className="py-2.5 pr-3">{uk ? "Постачальник / Накладна" : "Supplier / Invoice"}</th>
                  <th className="py-2.5 pr-3 text-right">{uk ? "Кількість" : "Qty"}</th>
                  <th className="py-2.5 pr-3 text-right">{uk ? "Ціна/од." : "Unit Price"}</th>
                  <th className="py-2.5 text-right">{uk ? "Сума приходу" : "Total"}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {receipts.map((r) => (
                  <tr key={r.id} className="hover:bg-card2/50">
                    <td className="py-3 pr-3 font-mono">{r.received_at}</td>
                    <td className="py-3 pr-3 font-semibold">{r.inventory_items?.name || "ТМЦ"}</td>
                    <td className="py-3 pr-3">
                      <div>{r.supplier_name || "—"}</div>
                      {r.invoice_number && <div className="text-[10px] font-mono text-muted">{r.invoice_number}</div>}
                    </td>
                    <td className="py-3 pr-3 text-right font-mono text-brand dark:text-brand-volt font-bold">
                      +{Number(r.qty).toLocaleString()} {r.inventory_items?.unit || ""}
                    </td>
                    <td className="py-3 pr-3 text-right font-mono">${Number(r.unit_price_usd).toFixed(2)}</td>
                    <td className="py-3 text-right font-mono font-semibold">${Math.round(Number(r.total_cost_usd)).toLocaleString()}</td>
                  </tr>
                ))}
                {receipts.length === 0 && (
                  <tr>
                    <td colSpan={6} className="py-8 text-center text-muted">
                      {uk ? "Приходів на склад ще не зафіксовано." : "No stock receipts logged yet."}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

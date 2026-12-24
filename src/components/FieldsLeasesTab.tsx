"use client";

import FieldMap from "@/components/FieldMap";
import { CROP_COLORS, CROP_MARKET_PRICES_USD_T } from "@/lib/techCards";
import type { FieldRecord, LandLeaseRecord, OperationRecord, ScoutingRecord } from "@/types/agro";

interface FieldsLeasesTabProps {
  lang: "uk" | "en";
  fields: FieldRecord[];
  selectedFieldId: string | null;
  onSelectField: (id: string) => void;
  leases: LandLeaseRecord[];
  operations: OperationRecord[];
  notes: ScoutingRecord[];
  drawMode: boolean;
  onStartDraw: () => void;
  onFinishDraw: (geojson: Record<string, unknown>, areaHa: number) => void;
  onCancelDraw: () => void;
  onOpenModal: (m: string) => void;
  onDeleteField: (id: string) => Promise<void>;
  onMarkLeasePaid: (id: string) => Promise<void>;
  onApplyTechCard: (field: FieldRecord) => Promise<void>;
  applyingTechCard: boolean;
}

export default function FieldsLeasesTab({
  lang,
  fields,
  selectedFieldId,
  onSelectField,
  leases,
  operations,
  notes,
  drawMode,
  onStartDraw,
  onFinishDraw,
  onCancelDraw,
  onOpenModal,
  onDeleteField,
  onMarkLeasePaid,
  onApplyTechCard,
  applyingTechCard,
}: FieldsLeasesTabProps) {
  const uk = lang === "uk";
  const selected = fields.find((f) => f.id === selectedFieldId) || fields[0] || null;
  const fieldOps = selected ? operations.filter((o) => o.field_id === selected.id) : [];
  const fieldNotes = selected ? notes.filter((n) => n.field_id === selected.id) : [];

  const marketPrice = selected ? CROP_MARKET_PRICES_USD_T[selected.crop] || 200 : 200;
  const directPerHa = selected && Number(selected.area_ha) > 0 ? Number(selected.cost_usd) / Number(selected.area_ha) : 0;
  const breakEvenTha = marketPrice > 0 ? directPerHa / marketPrice : 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
            {uk ? "Зембанк, GIS-карта та Паї" : "Land Bank, GIS Map & Leases"}
          </h1>
          <p className="text-sm text-muted mt-0.5">
            {uk
              ? "Малюйте контури прямо на супутнику або імпортуйте .kml / .geojson з авторозрахунком площі"
              : "Draw field contours directly on satellite imagery or import .kml / .geojson with auto-area"}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={drawMode ? onCancelDraw : onStartDraw}
            className={`px-4 py-2 rounded-xl font-semibold text-xs shadow-sm transition ${
              drawMode
                ? "bg-amber-500 text-white"
                : "bg-brand text-white hover:bg-brand-dark"
            }`}
          >
            ✏️ {drawMode ? (uk ? "Скасувати малювання" : "Cancel Draw") : uk ? "Намалювати поле на карті" : "Draw Field on Map"}
          </button>
          <button
            type="button"
            onClick={() => onOpenModal("field")}
            className="px-4 py-2 rounded-xl bg-card border border-line font-semibold text-xs hover:border-brand transition"
          >
            + {uk ? "Додати поле (KML / Вручну)" : "Add Field (KML / Manual)"}
          </button>
          <button
            type="button"
            onClick={() => onOpenModal("lease")}
            className="px-4 py-2 rounded-xl bg-card border border-line font-semibold text-xs hover:border-brand transition"
          >
            + {uk ? "Договір паю" : "Add Lease"}
          </button>
        </div>
      </div>

      {/* Field Selector Chips */}
      {fields.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {fields.map((f) => {
            const active = selected?.id === f.id;
            return (
              <button
                key={f.id}
                type="button"
                onClick={() => onSelectField(f.id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-medium border flex items-center gap-2 transition ${
                  active
                    ? "bg-brand text-white border-brand shadow-sm"
                    : "bg-card border-line text-ink hover:border-brand"
                }`}
              >
                <span
                  className="w-2 h-2 rounded-full"
                  style={{ backgroundColor: active ? "#B9F227" : CROP_COLORS[f.crop] || "#16A34A" }}
                />
                <span>{f.name}</span>
                <span className="opacity-75 font-mono">{f.area_ha} га</span>
              </button>
            );
          })}
        </div>
      )}

      {/* Map + Field Passport */}
      <div className="grid lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2">
          <FieldMap
            fields={fields}
            selectedFieldId={selected?.id || null}
            onSelectField={onSelectField}
            drawMode={drawMode}
            onFinishDraw={onFinishDraw}
            onCancelDraw={onCancelDraw}
            lang={lang}
          />
        </div>

        <div className="p-5 rounded-2xl bg-card border border-line shadow-soft flex flex-col justify-between space-y-4">
          {selected ? (
            <>
              <div className="space-y-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-xs font-mono text-brand dark:text-brand-volt font-semibold">
                      {selected.code} • {selected.crop} {selected.hybrid ? `(${selected.hybrid})` : ""}
                    </div>
                    <h2 className="text-xl font-bold mt-0.5">{selected.name}</h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      if (window.confirm(uk ? `Видалити поле "${selected.name}"?` : `Delete field "${selected.name}"?`)) {
                        onDeleteField(selected.id);
                      }
                    }}
                    className="text-xs text-rose-600 hover:underline"
                  >
                    {uk ? "Видалити" : "Delete"}
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div className="p-3 rounded-xl bg-card2 border border-line">
                    <div className="text-[10px] font-semibold uppercase text-muted">{uk ? "Площа" : "Area"}</div>
                    <div className="text-lg font-bold mt-0.5">{selected.area_ha} га</div>
                  </div>
                  <div className="p-3 rounded-xl bg-card2 border border-line">
                    <div className="text-[10px] font-semibold uppercase text-muted">NDVI / {uk ? "Волога" : "Moisture"}</div>
                    <div className="text-lg font-bold mt-0.5 text-brand dark:text-brand-volt">
                      {selected.ndvi} / {selected.soil_moisture}%
                    </div>
                  </div>
                  <div className="p-3 rounded-xl bg-card2 border border-line">
                    <div className="text-[10px] font-semibold uppercase text-muted">{uk ? "Прямі витрати" : "Direct Cost"}</div>
                    <div className="text-lg font-bold mt-0.5 text-amber-600 dark:text-amber-400">
                      ${Math.round(Number(selected.cost_usd || 0)).toLocaleString()}
                    </div>
                  </div>
                  <div className="p-3 rounded-xl bg-card2 border border-line">
                    <div className="text-[10px] font-semibold uppercase text-muted">{uk ? "Точка 0 (прямі)" : "Break-Even"}</div>
                    <div className="text-lg font-bold mt-0.5">{breakEvenTha.toFixed(1)} т/га</div>
                  </div>
                </div>

                {/* 1-Click Tech Card Generator */}
                <div className="p-3.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 space-y-2">
                  <div className="text-xs font-bold text-emerald-900 dark:text-emerald-200">
                    🌱 {uk ? "Швидке планування сезону" : "Quick Season Tech-Card"}
                  </div>
                  <p className="text-[11px] text-emerald-800/80 dark:text-emerald-300/80 leading-relaxed">
                    {uk
                      ? `Автоматично створить повний набір планових операцій під культуру «${selected.crop}» з нормами пального і витрат.`
                      : `Auto-generates planned seasonal operations for ${selected.crop} with fuel & cost norms.`}
                  </p>
                  <button
                    type="button"
                    disabled={applyingTechCard}
                    onClick={() => onApplyTechCard(selected)}
                    className="w-full py-2 rounded-lg bg-brand text-white font-semibold text-xs hover:bg-brand-dark transition disabled:opacity-50"
                  >
                    {applyingTechCard
                      ? "..."
                      : uk
                      ? `⚡ Застосувати техкарту (${selected.crop})`
                      : `⚡ Apply ${selected.crop} Tech-Card`}
                  </button>
                </div>

                <div className="space-y-1.5">
                  <div className="text-[11px] font-semibold uppercase text-muted">
                    {uk ? `Операції по полю (${fieldOps.length})` : `Field Operations (${fieldOps.length})`}
                  </div>
                  <div className="max-h-36 overflow-y-auto space-y-1.5">
                    {fieldOps.slice(0, 6).map((op) => (
                      <div key={op.id} className="p-2.5 rounded-lg bg-card2 border border-line flex items-center justify-between text-xs">
                        <span className="truncate pr-2 font-medium">{op.title}</span>
                        <span className="font-mono shrink-0 text-muted">
                          {op.status === "Planned" ? "PLAN" : `$${Math.round(Number(op.total_cost_usd))}`}
                        </span>
                      </div>
                    ))}
                    {fieldOps.length === 0 && <div className="text-xs text-muted">—</div>}
                  </div>
                </div>

                {fieldNotes.length > 0 && (
                  <div className="space-y-1">
                    <div className="text-[11px] font-semibold uppercase text-muted">
                      {uk ? "Скаутинг" : "Scouting"} ({fieldNotes.length})
                    </div>
                    <div className="text-xs text-muted bg-card2 p-2.5 rounded-lg border border-line">
                      [{fieldNotes[0].severity}] {fieldNotes[0].note}
                    </div>
                  </div>
                )}
              </div>
            </>
          ) : (
            <div className="text-center py-12 space-y-3">
              <div className="text-sm text-muted">
                {uk ? "Оберіть поле на карті або намалюйте нове" : "Select a field or draw a new one"}
              </div>
              <button
                type="button"
                onClick={onStartDraw}
                className="px-4 py-2 rounded-xl bg-brand text-white text-xs font-semibold"
              >
                ✏️ {uk ? "Намалювати перше поле" : "Draw First Field"}
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Land Leases Registry */}
      <div className="p-5 rounded-2xl bg-card border border-line shadow-soft space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="font-bold text-base">{uk ? "Реєстр договорів оренди (Паї)" : "Land Leases Registry"}</h2>
            <p className="text-xs text-muted">{uk ? "Контроль кадастрових номерів, строків та виплат пайовикам" : "Cadastral IDs, expiry & rent payments"}</p>
          </div>
          <button
            type="button"
            onClick={() => onOpenModal("lease")}
            className="px-3.5 py-1.5 rounded-xl bg-card2 border border-line text-xs font-semibold hover:border-brand"
          >
            + {uk ? "Додати пай" : "Add Lease"}
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-line text-muted uppercase text-[10px]">
                <th className="py-2 pr-3">{uk ? "Кадастровий номер" : "Cadastre"}</th>
                <th className="py-2 pr-3">{uk ? "Пайовик" : "Owner"}</th>
                <th className="py-2 pr-3">{uk ? "Поле" : "Field"}</th>
                <th className="py-2 pr-3 text-right">{uk ? "Га" : "Ha"}</th>
                <th className="py-2 pr-3 text-right">{uk ? "Оренда/рік" : "Annual Rent"}</th>
                <th className="py-2 pr-3">{uk ? "Діє до" : "Expires"}</th>
                <th className="py-2 text-right">{uk ? "Статус" : "Status"}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {leases.map((l) => (
                <tr key={l.id} className="hover:bg-card2/50">
                  <td className="py-2.5 pr-3 font-mono">{l.cadastral_number}</td>
                  <td className="py-2.5 pr-3 font-medium">{l.owner_name}</td>
                  <td className="py-2.5 pr-3 text-muted">{l.fields?.name || "—"}</td>
                  <td className="py-2.5 pr-3 text-right font-mono">{l.area_ha}</td>
                  <td className="py-2.5 pr-3 text-right font-mono">${l.annual_rent_usd}</td>
                  <td className="py-2.5 pr-3 font-mono">{l.expires_at}</td>
                  <td className="py-2.5 text-right">
                    {l.payment_status === "Paid" ? (
                      <span className="px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300 font-semibold text-[11px]">
                        {uk ? "Сплачено" : "Paid"}
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => onMarkLeasePaid(l.id)}
                        className={`px-2.5 py-1 rounded-lg font-semibold text-[11px] ${
                          l.payment_status === "Overdue"
                            ? "bg-rose-100 text-rose-700 hover:bg-rose-200 dark:bg-rose-900/40 dark:text-rose-300"
                            : "bg-amber-100 text-amber-800 hover:bg-amber-200 dark:bg-amber-900/40 dark:text-amber-300"
                        }`}
                      >
                        {l.payment_status === "Overdue" ? (uk ? "Прострочено • Сплатити" : "Overdue • Pay") : uk ? "Очікує • Сплатити" : "Pending • Pay"}
                      </button>
                    )}
                  </td>
                </tr>
              ))}
              {leases.length === 0 && (
                <tr>
                  <td colSpan={7} className="py-6 text-center text-muted">{uk ? "Договорів оренди ще немає." : "No leases added yet."}</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

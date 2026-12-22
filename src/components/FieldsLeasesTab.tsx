"use client";

import dynamic from "next/dynamic";
import type { FieldRecord, LandLeaseRecord, OperationRecord, ScoutingRecord } from "@/types/agro";
import type { Lang } from "@/lib/i18n";
import { downloadCSV } from "@/lib/csv";

const FieldMap = dynamic(() => import("@/components/FieldMap"), { ssr: false });

interface FieldsLeasesTabProps {
  lang: Lang;
  fields: FieldRecord[];
  selectedFieldId: string | null;
  onSelectField: (id: string) => void;
  leases: LandLeaseRecord[];
  operations: OperationRecord[];
  notes: ScoutingRecord[];
  onOpenModal: (modal: string) => void;
  onDeleteField: (id: string) => void;
  onMarkLeasePaid: (id: string) => void;
}

export default function FieldsLeasesTab({
  lang,
  fields,
  selectedFieldId,
  onSelectField,
  leases,
  operations,
  notes,
  onOpenModal,
  onDeleteField,
  onMarkLeasePaid,
}: FieldsLeasesTabProps) {
  const uk = lang === "uk";
  const selected = fields.find((f) => f.id === selectedFieldId) || fields[0] || null;
  const fieldOps = selected ? operations.filter((o) => o.field_id === selected.id) : [];
  const fieldNotes = selected ? notes.filter((n) => n.field_id === selected.id) : [];

  const totalRent = leases.reduce((s, l) => s + Number(l.annual_rent_usd || 0), 0);

  return (
    <div className="space-y-8">
      {/* GIS Map + Field Passport */}
      <div className="space-y-4">
        <div className="flex flex-wrap justify-between items-center gap-4">
          <div>
            <h1 className="text-2xl font-bold">{uk ? "Зембанк, GIS-карта та Паспорт поля" : "Land Bank, GIS Map & Field Passport"}</h1>
            <p className="text-xs font-mono text-muted">{uk ? "Підтримка імпорту .kml та .geojson з авторозрахунком площі" : "Supports .kml and .geojson import with auto area calculation"}</p>
          </div>
          <button
            type="button"
            onClick={() => onOpenModal("field")}
            className="px-4 py-2 rounded-xl bg-volt text-obsidian font-semibold text-xs hover:brightness-110 transition"
          >
            + {uk ? "Додати поле (KML / GeoJSON)" : "Add Field (KML / GeoJSON)"}
          </button>
        </div>

        <div className="grid lg:grid-cols-12 gap-6">
          <div className="lg:col-span-8">
            <FieldMap fields={fields} selectedId={selected?.id || null} onSelect={onSelectField} />
          </div>

          <div className="lg:col-span-4 p-5 rounded-2xl bg-surface border border-white/10 space-y-4 max-h-[460px] overflow-y-auto">
            {selected ? (
              <>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-xs font-mono text-volt">{selected.code} • {selected.crop} {selected.hybrid ? `(${selected.hybrid})` : ""}</div>
                    <h2 className="text-xl font-bold mt-0.5">{selected.name}</h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => onDeleteField(selected.id)}
                    className="text-xs text-rose-400 hover:underline font-mono"
                  >
                    {uk ? "Видалити" : "Delete"}
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-2 text-xs font-mono">
                  <div className="p-3 rounded-xl bg-obsidian border border-white/10">
                    <div className="text-muted">{uk ? "ПЛОЩА" : "AREA"}</div>
                    <div className="font-bold text-sm mt-0.5">{selected.area_ha} ha</div>
                  </div>
                  <div className="p-3 rounded-xl bg-obsidian border border-white/10">
                    <div className="text-muted">NDVI / {uk ? "ВОЛОГА" : "MOIST"}</div>
                    <div className="font-bold text-sm mt-0.5 text-volt">{selected.ndvi} / {selected.soil_moisture}%</div>
                  </div>
                  <div className="p-3 rounded-xl bg-obsidian border border-white/10">
                    <div className="text-muted">{uk ? "ПРЯМІ ВИТРАТИ" : "DIRECT COST"}</div>
                    <div className="font-bold text-sm mt-0.5 text-amber-300">${Math.round(Number(selected.cost_usd)).toLocaleString()}</div>
                  </div>
                  <div className="p-3 rounded-xl bg-obsidian border border-white/10">
                    <div className="text-muted">{uk ? "ВИРУЧКА" : "REVENUE"}</div>
                    <div className="font-bold text-sm mt-0.5 text-emerald-400">${Math.round(Number(selected.revenue_usd)).toLocaleString()}</div>
                  </div>
                </div>

                <div className="space-y-2">
                  <div className="text-[11px] font-mono text-muted">{uk ? "ОСТАННІ ОПЕРАЦІЇ ПО ПОЛЮ" : "RECENT FIELD OPERATIONS"} ({fieldOps.length})</div>
                  {fieldOps.slice(0, 4).map((o) => (
                    <div key={o.id} className="p-2.5 rounded-lg bg-obsidian border border-white/10 text-xs flex justify-between">
                      <span>{o.title}</span>
                      <span className="font-mono text-amber-300">${Math.round(Number(o.total_cost_usd))}</span>
                    </div>
                  ))}
                  {fieldOps.length === 0 && <div className="text-xs text-muted">—</div>}
                </div>

                <div className="space-y-2">
                  <div className="text-[11px] font-mono text-muted">{uk ? "СКАУТИНГ-НОТАТКИ" : "SCOUTING NOTES"} ({fieldNotes.length})</div>
                  {fieldNotes.slice(0, 3).map((n) => (
                    <div key={n.id} className="p-2.5 rounded-lg bg-obsidian border border-white/10 text-xs">
                      <span className="font-mono text-volt mr-1.5">[{n.severity}]</span>
                      {n.note}
                    </div>
                  ))}
                  {fieldNotes.length === 0 && <div className="text-xs text-muted">—</div>}
                </div>
              </>
            ) : (
              <div className="text-sm text-muted">{uk ? "Оберіть або додайте поле." : "Select or add a field."}</div>
            )}
          </div>
        </div>
      </div>

      {/* Land Leases / Пайщики Registry */}
      <div className="p-5 rounded-2xl bg-surface border border-white/10 space-y-4">
        <div className="flex flex-wrap justify-between items-center gap-4">
          <div>
            <h2 className="text-lg font-bold">{uk ? "Реєстр паїв та договорів оренди" : "Land Leases & Cadastre Registry"}</h2>
            <p className="text-xs font-mono text-muted">
              {uk ? "Загальний річний фонд оренди" : "Total annual lease commitment"}: <span className="text-volt">${totalRent.toLocaleString()}</span>
            </p>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() =>
                downloadCSV(
                  "lan_land_leases.csv",
                  ["Cadastre", "Owner", "Field", "Area_ha", "AnnualRent_USD", "ExpiresAt", "Status"],
                  leases.map((l) => [l.cadastral_number, l.owner_name, l.fields?.name || "", l.area_ha, l.annual_rent_usd, l.expires_at, l.payment_status])
                )
              }
              className="px-3 py-2 rounded-xl border border-white/15 bg-obsidian text-xs hover:border-volt"
            >
              ⬇ CSV
            </button>
            <button
              type="button"
              onClick={() => onOpenModal("lease")}
              className="px-4 py-2 rounded-xl bg-volt text-obsidian font-semibold text-xs"
            >
              + {uk ? "Додати пай / договір" : "Add Lease"}
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs font-mono">
            <thead className="text-muted border-b border-white/10">
              <tr>
                <th className="py-2.5 pr-3">{uk ? "КАДАСТРОВИЙ №" : "CADASTRAL #"}</th>
                <th className="py-2.5 pr-3">{uk ? "ПАЙОВИК" : "LANDOWNER"}</th>
                <th className="py-2.5 pr-3">{uk ? "ПОЛЕ" : "FIELD"}</th>
                <th className="py-2.5 pr-3">{uk ? "ПЛОЩА" : "AREA"}</th>
                <th className="py-2.5 pr-3">{uk ? "ОРЕНДА/РІК" : "RENT/YR"}</th>
                <th className="py-2.5 pr-3">{uk ? "ДІЄ ДО" : "EXPIRES"}</th>
                <th className="py-2.5">{uk ? "СТАТУС" : "STATUS"}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/10">
              {leases.map((l) => (
                <tr key={l.id}>
                  <td className="py-3 pr-3 text-volt">{l.cadastral_number}</td>
                  <td className="py-3 pr-3 font-sans font-medium text-bone">{l.owner_name}</td>
                  <td className="py-3 pr-3 font-sans text-muted">{l.fields?.name || "—"}</td>
                  <td className="py-3 pr-3">{l.area_ha} ha</td>
                  <td className="py-3 pr-3">${Number(l.annual_rent_usd).toLocaleString()}</td>
                  <td className="py-3 pr-3">{l.expires_at}</td>
                  <td className="py-3 flex items-center gap-2">
                    <span
                      className={`px-2 py-0.5 rounded text-[11px] ${
                        l.payment_status === "Paid"
                          ? "bg-emerald-500/20 text-emerald-300"
                          : l.payment_status === "Overdue"
                          ? "bg-rose-500/20 text-rose-300"
                          : "bg-amber-500/20 text-amber-300"
                      }`}
                    >
                      {l.payment_status}
                    </span>
                    {l.payment_status !== "Paid" && (
                      <button
                        type="button"
                        onClick={() => onMarkLeasePaid(l.id)}
                        className="px-2 py-0.5 rounded bg-volt/15 text-volt hover:bg-volt/30 text-[11px]"
                      >
                        ✓ {uk ? "Сплачено" : "Mark Paid"}
                      </button>
                    )}
                  </td>
                </tr>
              ))}
              {leases.length === 0 && (
                <tr>
                  <td colSpan={7} className="py-6 text-center text-muted font-sans">
                    {uk ? "Договорів оренди ще не додано." : "No land leases recorded yet."}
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

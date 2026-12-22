"use client";

import { useState, type FormEvent } from "react";
import type {
  AgroRole,
  AuditLogRecord,
  FieldRecord,
  MemberRecord,
  ScoutingRecord,
  SyncLogRecord,
} from "@/types/agro";
import type { Lang } from "@/lib/i18n";

interface SyncMobileTeamTabProps {
  lang: Lang;
  tenantId: string;
  fields: FieldRecord[];
  notes: ScoutingRecord[];
  syncLogs: SyncLogRecord[];
  members: MemberRecord[];
  auditLogs: AuditLogRecord[];
  offlineQueueCount: number;
  onAddScouting: (fieldId: string, severity: "OK" | "Warning" | "Critical", note: string, lat: number | null, lng: number | null) => Promise<void>;
  onSyncOfflineQueue: () => Promise<void>;
  onInviteMember: (email: string, role: AgroRole) => Promise<string | null>;
}

export default function SyncMobileTeamTab({
  lang,
  tenantId,
  fields,
  notes,
  syncLogs,
  members,
  auditLogs,
  offlineQueueCount,
  onAddScouting,
  onSyncOfflineQueue,
  onInviteMember,
}: SyncMobileTeamTabProps) {
  const uk = lang === "uk";
  const [scFieldId, setScFieldId] = useState(fields[0]?.id || "");
  const [scSeverity, setScSeverity] = useState<"OK" | "Warning" | "Critical">("OK");
  const [scNote, setScNote] = useState("");
  const [gpsText, setGpsText] = useState("");
  const [coords, setCoords] = useState<{ lat: number | null; lng: number | null }>({ lat: null, lng: null });

  const [invEmail, setInvEmail] = useState("");
  const [invRole, setInvRole] = useState<AgroRole>("agronomist");
  const [invMsg, setInvMsg] = useState<string | null>(null);

  const captureGps = () => {
    if (!navigator.geolocation) {
      setGpsText("GPS unavailable");
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        setGpsText(`${pos.coords.latitude.toFixed(5)}, ${pos.coords.longitude.toFixed(5)}`);
      },
      () => setGpsText("GPS permission denied")
    );
  };

  const handleScoutingSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const targetField = scFieldId || fields[0]?.id;
    if (!targetField || !scNote.trim()) return;
    await onAddScouting(targetField, scSeverity, scNote.trim(), coords.lat, coords.lng);
    setScNote("");
  };

  const handleInviteSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setInvMsg(null);
    const err = await onInviteMember(invEmail.trim(), invRole);
    if (err) setInvMsg(err);
    else {
      setInvEmail("");
      setInvMsg(uk ? "Співробітника успішно додано!" : "Team member added successfully!");
    }
  };

  return (
    <div className="space-y-8">
      {/* 1. Mobile Offline Scouting */}
      <div className="grid lg:grid-cols-12 gap-6">
        <form onSubmit={handleScoutingSubmit} className="lg:col-span-5 p-5 rounded-2xl bg-surface border border-white/10 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-bold text-lg">{uk ? "Мобільний скаутинг (Offline-ready)" : "Mobile Scouting (Offline-ready)"}</h2>
            {offlineQueueCount > 0 && (
              <button
                type="button"
                onClick={onSyncOfflineQueue}
                className="px-2.5 py-1 rounded-lg bg-amber-500/20 text-amber-300 text-xs font-mono"
              >
                Sync Offline ({offlineQueueCount})
              </button>
            )}
          </div>
          <select
            value={scFieldId || fields[0]?.id || ""}
            onChange={(e) => setScFieldId(e.target.value)}
            className="w-full rounded-xl bg-obsidian border border-white/15 px-3 py-2 text-sm"
          >
            {fields.map((f) => (
              <option key={f.id} value={f.id}>{f.name}</option>
            ))}
          </select>
          <div className="grid grid-cols-2 gap-2">
            <select
              value={scSeverity}
              onChange={(e) => setScSeverity(e.target.value as "OK" | "Warning" | "Critical")}
              className="rounded-xl bg-obsidian border border-white/15 px-3 py-2 text-sm"
            >
              <option value="OK">OK ({uk ? "Норма" : "Normal"})</option>
              <option value="Warning">Warning ({uk ? "Увага" : "Attention"})</option>
              <option value="Critical">Critical ({uk ? "Алерт" : "Alert"})</option>
            </select>
            <button
              type="button"
              onClick={captureGps}
              className="rounded-xl border border-white/15 bg-obsidian px-3 py-2 text-xs font-mono hover:border-volt"
            >
              📍 {gpsText || (uk ? "Зафіксувати GPS" : "Capture GPS")}
            </button>
          </div>
          <textarea
            value={scNote}
            onChange={(e) => setScNote(e.target.value)}
            rows={3}
            placeholder={uk ? "Стан посівів, шкідники, фаза розвитку, вологість..." : "Crop condition, pests, growth stage, moisture..."}
            className="w-full rounded-xl bg-obsidian border border-white/15 px-3 py-2 text-sm"
          />
          <button className="w-full py-2.5 rounded-xl bg-volt text-obsidian font-semibold text-xs">
            {uk ? "Зберегти огляд поля" : "Save Scouting Log"}
          </button>
        </form>

        {/* 2. 1C/BAS & GPS API Endpoints */}
        <div className="lg:col-span-7 p-5 rounded-2xl bg-surface border border-white/10 space-y-4">
          <h2 className="font-bold text-lg">{uk ? "Інтеграція 1С / BAS та GPS-телематики (Production API)" : "1C / BAS & GPS Telematics Production API"}</h2>
          <div className="p-4 rounded-xl bg-obsidian border border-white/10 font-mono text-xs space-y-2 overflow-x-auto">
            <div className="text-volt">TENANT ID: <span className="text-bone select-all">{tenantId}</span></div>
            <div><span className="text-emerald-400">GET</span> /api/sync/bas <span className="text-muted">→ {uk ? "вивантаження актів списання в 1С/BAS" : "export write-off acts to 1C/BAS"}</span></div>
            <div><span className="text-sky-400">POST</span> /api/sync/bas <span className="text-muted">→ {uk ? "завантаження приходу ТМЦ із 1С/BAS" : "import inventory receipts from 1C/BAS"}</span></div>
            <div><span className="text-amber-300">POST</span> /api/telematics/webhook <span className="text-muted">→ {uk ? "прийом GPS/ДУТ та детекція зливу пального" : "GPS/Fuel webhook & theft detection"}</span></div>
            <div className="text-muted pt-1">Headers: x-lan-secret: [LAN_INTEGRATION_SECRET], x-tenant-id: {tenantId}</div>
          </div>
          <div className="space-y-2 max-h-40 overflow-y-auto">
            {syncLogs.map((l) => (
              <div key={l.id} className="p-2.5 rounded-xl bg-obsidian border border-white/10 text-xs font-mono flex justify-between">
                <span>[{l.direction}] {l.system_name}: {l.detail}</span>
                <span className="text-emerald-400">{l.status}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* 3. Team RBAC & Audit Log */}
      <div className="grid lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 p-5 rounded-2xl bg-surface border border-white/10 space-y-4">
          <h2 className="font-bold text-lg">{uk ? "Команда та ролі (RBAC)" : "Team & Roles (RBAC)"}</h2>
          <form onSubmit={handleInviteSubmit} className="space-y-2.5">
            <input
              type="email"
              required
              value={invEmail}
              onChange={(e) => setInvEmail(e.target.value)}
              placeholder="agronom@company.ua"
              className="w-full rounded-xl bg-obsidian border border-white/15 px-3 py-2 text-sm"
            />
            <div className="flex gap-2">
              <select
                value={invRole}
                onChange={(e) => setInvRole(e.target.value as AgroRole)}
                className="flex-1 rounded-xl bg-obsidian border border-white/15 px-3 py-2 text-xs font-mono"
              >
                <option value="agronomist">Agronomist</option>
                <option value="cfo">CFO / Accountant</option>
                <option value="storekeeper">Storekeeper</option>
                <option value="fleet_manager">Fleet Manager</option>
                <option value="owner">Owner</option>
              </select>
              <button className="px-4 py-2 rounded-xl bg-volt text-obsidian font-semibold text-xs">
                + {uk ? "Додати" : "Add"}
              </button>
            </div>
            {invMsg && <div className="text-xs text-amber-300">{invMsg}</div>}
          </form>

          <div className="space-y-2 pt-2">
            {members.map((m) => (
              <div key={m.id} className="p-2.5 rounded-xl bg-obsidian border border-white/10 flex justify-between items-center text-xs font-mono">
                <span className="truncate">{m.user_email || m.user_id.slice(0, 8)}</span>
                <span className="px-2 py-0.5 rounded bg-volt/15 text-volt uppercase">{m.role}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-7 p-5 rounded-2xl bg-surface border border-white/10 space-y-3">
          <h2 className="font-bold text-lg">{uk ? "Журнал безпеки та дій (Audit Log)" : "Security & Action Audit Log"}</h2>
          <div className="space-y-2 max-h-72 overflow-y-auto">
            {auditLogs.map((a) => (
              <div key={a.id} className="p-2.5 rounded-xl bg-obsidian border border-white/10 flex justify-between gap-4 text-xs font-mono">
                <span>{a.action}</span>
                <span className="text-muted shrink-0">{a.actor_email || "system"}</span>
              </div>
            ))}
            {notes.length > 0 && (
              <div className="pt-2 text-[11px] font-mono text-muted">
                {uk ? "Останні скаутинг-записи" : "Recent scouting notes"}: {notes.length}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

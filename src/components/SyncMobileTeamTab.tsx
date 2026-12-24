"use client";

import { useState, type FormEvent } from "react";
import type { AgroRole, AuditLogRecord, FieldRecord, MemberRecord, ScoutingRecord, SyncLogRecord } from "@/types/agro";

interface SyncMobileTeamTabProps {
  lang: "uk" | "en";
  tenantId: string;
  fields: FieldRecord[];
  notes: ScoutingRecord[];
  syncLogs: SyncLogRecord[];
  members: MemberRecord[];
  auditLogs: AuditLogRecord[];
  offlineQueueCount: number;
  onAddScouting: (
    fieldId: string,
    severity: "OK" | "Warning" | "Critical",
    note: string,
    lat: number | null,
    lng: number | null
  ) => Promise<void>;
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
  const [sFieldId, setSFieldId] = useState(fields[0]?.id || "");
  const [sSev, setSSev] = useState<"OK" | "Warning" | "Critical">("Warning");
  const [sNote, setSNote] = useState("");
  const [sCoords, setSCoords] = useState<{ lat: number; lng: number } | null>(null);

  const [invEmail, setInvEmail] = useState("");
  const [invRole, setInvRole] = useState<AgroRole>("agronomist");
  const [invMsg, setInvMsg] = useState<string | null>(null);

  const captureGps = () => {
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition((pos) => {
      setSCoords({
        lat: Math.round(pos.coords.latitude * 100000) / 100000,
        lng: Math.round(pos.coords.longitude * 100000) / 100000,
      });
    });
  };

  const handleScoutingSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const fid = sFieldId || fields[0]?.id;
    if (!fid || !sNote.trim()) return;
    await onAddScouting(fid, sSev, sNote.trim(), sCoords?.lat ?? null, sCoords?.lng ?? null);
    setSNote("");
  };

  const handleInviteSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setInvMsg(null);
    const err = await onInviteMember(invEmail, invRole);
    if (err) setInvMsg(err);
    else {
      setInvEmail("");
      setInvMsg(uk ? "Користувача додано до команди!" : "Team member assigned!");
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
          {uk ? "1С / BAS, Польовий скаутинг та Команда" : "1C/BAS Sync, Field Scouting & Team"}
        </h1>
        <p className="text-sm text-muted mt-0.5">
          {uk ? "Інтеграція з бухгалтерією, офлайн-нотатки агронома, права доступу та журнал аудиту" : "Accounting API, offline scouting notes, RBAC & security log"}
        </p>
      </div>

      <div className="grid lg:grid-cols-2 gap-6">
        {/* Field Scouting */}
        <div className="p-5 rounded-2xl bg-card border border-line shadow-soft space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-bold text-base">📱 {uk ? "Офлайн-скаутинг полів" : "Offline Field Scouting"}</h2>
            {offlineQueueCount > 0 && (
              <button
                type="button"
                onClick={onSyncOfflineQueue}
                className="px-3 py-1 rounded-lg bg-amber-500 text-white text-xs font-semibold"
              >
                ↑ {uk ? `Синхронізувати (${offlineQueueCount})` : `Sync (${offlineQueueCount})`}
              </button>
            )}
          </div>

          <form onSubmit={handleScoutingSubmit} className="space-y-2.5">
            <div className="grid grid-cols-2 gap-2">
              <select
                value={sFieldId || fields[0]?.id || ""}
                onChange={(e) => setSFieldId(e.target.value)}
                className="rounded-xl bg-card2 border border-line px-3 py-2 text-xs"
              >
                {fields.map((f) => (
                  <option key={f.id} value={f.id}>{f.name}</option>
                ))}
              </select>
              <select
                value={sSev}
                onChange={(e) => setSSev(e.target.value as "OK" | "Warning" | "Critical")}
                className="rounded-xl bg-card2 border border-line px-3 py-2 text-xs"
              >
                <option value="OK">OK — {uk ? "Норма" : "Normal"}</option>
                <option value="Warning">Warning — {uk ? "Увага" : "Warning"}</option>
                <option value="Critical">Critical — {uk ? "Критично" : "Critical"}</option>
              </select>
            </div>
            <textarea
              required
              rows={2}
              value={sNote}
              onChange={(e) => setSNote(e.target.value)}
              placeholder={uk ? "Опишіть стан посівів, шкідників або вологість..." : "Describe crop status, pests or soil condition..."}
              className="w-full rounded-xl bg-card2 border border-line px-3 py-2 text-xs"
            />
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={captureGps}
                className="px-3 py-1.5 rounded-lg border border-line bg-card2 text-xs hover:border-brand"
              >
                📍 {sCoords ? `${sCoords.lat}, ${sCoords.lng}` : uk ? "Додати GPS-точку" : "Attach GPS"}
              </button>
              <button className="px-4 py-2 rounded-xl bg-brand text-white font-semibold text-xs hover:bg-brand-dark">
                {uk ? "Зберегти огляд" : "Save Note"}
              </button>
            </div>
          </form>

          <div className="space-y-2 max-h-56 overflow-y-auto">
            {notes.map((n) => (
              <div key={n.id} className="p-3 rounded-xl bg-card2 border border-line text-xs space-y-1">
                <div className="flex items-center justify-between">
                  <span className="font-semibold">{n.fields?.name || "Поле"}</span>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                      n.severity === "Critical"
                        ? "bg-rose-100 text-rose-700"
                        : n.severity === "Warning"
                        ? "bg-amber-100 text-amber-800"
                        : "bg-emerald-100 text-emerald-800"
                    }`}
                  >
                    {n.severity}
                  </span>
                </div>
                <p className="text-muted">{n.note}</p>
              </div>
            ))}
          </div>
        </div>

        {/* 1C / BAS & GPS API */}
        <div className="p-5 rounded-2xl bg-card border border-line shadow-soft space-y-4">
          <h2 className="font-bold text-base">🔌 {uk ? "Інтеграція 1С / BAS та GPS-телеметрія" : "1C/BAS & GPS API"}</h2>
          <div className="p-3.5 rounded-xl bg-card2 border border-line space-y-2 text-xs font-mono">
            <div>
              <span className="text-muted">TENANT ID:</span>{" "}
              <span className="select-all font-bold text-brand dark:text-brand-volt">{tenantId}</span>
            </div>
            <div>
              <span className="text-muted">1C / BAS Endpoint:</span> <code>GET/POST /api/integrations/1c?tenant_id={tenantId}</code>
            </div>
            <div>
              <span className="text-muted">GPS Webhook:</span> <code>POST /api/integrations/gps</code>
            </div>
            <div className="text-[11px] text-muted">Header: Authorization: Bearer &lt;LAN_INTEGRATION_SECRET&gt;</div>
          </div>

          <div className="space-y-1.5">
            <div className="text-[11px] font-semibold uppercase text-muted">{uk ? "Останні синхронізації" : "Recent Sync Logs"}</div>
            <div className="max-h-44 overflow-y-auto space-y-1.5">
              {syncLogs.map((s) => (
                <div key={s.id} className="p-2.5 rounded-lg bg-card2 border border-line text-xs flex justify-between gap-2">
                  <span>
                    <strong>{s.system_name}</strong> ({s.direction}): {s.detail}
                  </span>
                  <span className="text-brand font-mono">{s.status}</span>
                </div>
              ))}
              {syncLogs.length === 0 && <div className="text-xs text-muted">{uk ? "Синхронізацій ще не було." : "No sync events yet."}</div>}
            </div>
          </div>
        </div>

        {/* Team RBAC */}
        <div className="p-5 rounded-2xl bg-card border border-line shadow-soft space-y-4">
          <h2 className="font-bold text-base">👥 {uk ? "Команда та ролі (RBAC)" : "Team & Roles"}</h2>
          <form onSubmit={handleInviteSubmit} className="flex flex-wrap gap-2">
            <input
              type="email"
              required
              value={invEmail}
              onChange={(e) => setInvEmail(e.target.value)}
              placeholder="agronom@farm.ua"
              className="flex-1 min-w-[160px] rounded-xl bg-card2 border border-line px-3 py-2 text-xs"
            />
            <select
              value={invRole}
              onChange={(e) => setInvRole(e.target.value as AgroRole)}
              className="rounded-xl bg-card2 border border-line px-3 py-2 text-xs"
            >
              <option value="owner">Owner</option>
              <option value="agronomist">Agronomist</option>
              <option value="cfo">CFO</option>
              <option value="storekeeper">Storekeeper</option>
              <option value="fleet_manager">Fleet Manager</option>
            </select>
            <button className="px-4 py-2 rounded-xl bg-brand text-white font-semibold text-xs hover:bg-brand-dark">
              {uk ? "Призначити" : "Assign"}
            </button>
          </form>
          {invMsg && <div className="text-xs text-brand dark:text-brand-volt">{invMsg}</div>}

          <div className="space-y-1.5">
            {members.map((m) => (
              <div key={m.id} className="p-2.5 rounded-xl bg-card2 border border-line flex items-center justify-between text-xs font-mono">
                <span>{m.user_email || m.user_id.slice(0, 8)}</span>
                <span className="px-2 py-0.5 rounded-full bg-brand/15 text-brand dark:text-brand-volt uppercase text-[10px] font-bold">
                  {m.role}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Audit Log */}
        <div className="p-5 rounded-2xl bg-card border border-line shadow-soft space-y-3">
          <h2 className="font-bold text-base">🛡️ {uk ? "Журнал безпеки та дій" : "Security Audit Log"}</h2>
          <div className="max-h-64 overflow-y-auto space-y-1.5">
            {auditLogs.map((a) => (
              <div key={a.id} className="p-2.5 rounded-lg bg-card2 border border-line text-xs">
                <div className="font-medium">{a.action}</div>
                <div className="text-[10px] font-mono text-muted mt-0.5">
                  {a.actor_email || "system"} • {new Date(a.created_at).toLocaleString()}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

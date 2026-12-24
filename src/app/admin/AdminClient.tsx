"use client";

import { useEffect, useState, useCallback, useMemo, type FormEvent } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { useLang } from "@/components/LanguageProvider";
import { useTheme } from "@/components/ThemeProvider";
import type { AdminTenantSummary, AgroRole, EnabledModules, SupportTicketRecord } from "@/types/agro";

const DEFAULT_MODULES: EnabledModules = {
  fields: true,
  operations: true,
  harvest: true,
  fleet: true,
  sync: true,
};

export default function AdminClient() {
  const { lang, setLang } = useLang();
  const { theme, toggleTheme } = useTheme();
  const uk = lang === "uk";
  const supabase = useMemo(() => createClient(), []);

  const [loading, setLoading] = useState(true);
  const [forbidden, setForbidden] = useState(false);
  const [adminEmail, setAdminEmail] = useState("");
  const [tenants, setTenants] = useState<AdminTenantSummary[]>([]);
  const [tickets, setTickets] = useState<SupportTicketRecord[]>([]);
  const [adminTab, setAdminTab] = useState<"enterprises" | "tickets">("enterprises");
  const [banner, setBanner] = useState<string | null>(null);

  // Create Enterprise Modal
  const [showCreate, setShowCreate] = useState(false);
  const [cName, setCName] = useState("");
  const [cEdrpou, setCEdrpou] = useState("");
  const [cMaxHa, setCMaxHa] = useState("5000");
  const [cNotes, setCNotes] = useState("");
  const [cOwnerEmail, setCOwnerEmail] = useState("");
  const [cOwnerPass, setCOwnerPass] = useState("");
  const [cModules, setCModules] = useState<EnabledModules>({ ...DEFAULT_MODULES });

  // Edit Enterprise Modal
  const [editTarget, setEditTarget] = useState<AdminTenantSummary | null>(null);
  const [eName, setEName] = useState("");
  const [eEdrpou, setEEdrpou] = useState("");
  const [eMaxHa, setEMaxHa] = useState("5000");
  const [eNotes, setENotes] = useState("");
  const [eModules, setEModules] = useState<EnabledModules>({ ...DEFAULT_MODULES });

  // Add User Modal
  const [userTargetTenant, setUserTargetTenant] = useState<AdminTenantSummary | null>(null);
  const [uEmail, setUEmail] = useState("");
  const [uPass, setUPass] = useState("");
  const [uRole, setURole] = useState<AgroRole>("owner");

  // Ticket Reply state
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});

  const flash = (msg: string) => {
    setBanner(msg);
    setTimeout(() => setBanner(null), 5000);
  };

  const loadAll = useCallback(async () => {
    setLoading(true);
    const meRes = await fetch("/api/admin/me", { cache: "no-store" });
    const me = (await meRes.json()) as { isSuperAdmin: boolean; email: string | null };
    if (!me.isSuperAdmin) {
      setForbidden(true);
      setLoading(false);
      return;
    }
    setAdminEmail(me.email || "");

    const [tRes, tkRes] = await Promise.all([
      fetch("/api/admin/tenants", { cache: "no-store" }),
      fetch("/api/admin/tickets", { cache: "no-store" }),
    ]);

    if (!tRes.ok) {
      setForbidden(true);
      setLoading(false);
      return;
    }
    const tJson = (await tRes.json()) as { tenants: AdminTenantSummary[] };
    setTenants(tJson.tenants || []);

    if (tkRes.ok) {
      const tkJson = (await tkRes.json()) as { tickets: SupportTicketRecord[] };
      setTickets(tkJson.tickets || []);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/admin/tenants", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: cName,
        edrpou: cEdrpou,
        max_hectares: Number(cMaxHa) || 5000,
        enabled_modules: cModules,
        admin_notes: cNotes,
        owner_email: cOwnerEmail.trim() || undefined,
        owner_password: cOwnerPass || undefined,
      }),
    });
    const data = (await res.json()) as { error?: string; warning?: string };
    if (!res.ok || data.error) {
      flash(data.error || "Error creating enterprise");
      return;
    }
    setShowCreate(false);
    setCName("");
    setCEdrpou("");
    setCNotes("");
    setCOwnerEmail("");
    setCOwnerPass("");
    setCModules({ ...DEFAULT_MODULES });
    flash(data.warning || (uk ? "Підприємство створено!" : "Enterprise created!"));
    await loadAll();
  };

  const openEdit = (t: AdminTenantSummary) => {
    setEditTarget(t);
    setEName(t.name);
    setEEdrpou(t.edrpou || "");
    setEMaxHa(String(t.max_hectares ?? 5000));
    setENotes(t.admin_notes || "");
    setEModules(t.enabled_modules || { ...DEFAULT_MODULES });
  };

  const handleSaveEdit = async (e: FormEvent) => {
    e.preventDefault();
    if (!editTarget) return;
    const res = await fetch("/api/admin/tenants", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        id: editTarget.id,
        name: eName,
        edrpou: eEdrpou,
        max_hectares: Number(eMaxHa) || 5000,
        enabled_modules: eModules,
        admin_notes: eNotes,
      }),
    });
    if (!res.ok) {
      const err = (await res.json()) as { error?: string };
      flash(err.error || "Update failed");
      return;
    }
    setEditTarget(null);
    flash(uk ? "Налаштування підприємства збережено" : "Enterprise updated");
    await loadAll();
  };

  const handleToggleActive = async (t: AdminTenantSummary) => {
    const next = !(t.is_active !== false);
    const res = await fetch("/api/admin/tenants", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: t.id, is_active: next }),
    });
    if (res.ok) {
      flash(next ? (uk ? `"${t.name}" активовано` : `"${t.name}" activated`) : uk ? `"${t.name}" призупинено` : `"${t.name}" suspended`);
      await loadAll();
    }
  };

  const handleDeleteTenant = async (t: AdminTenantSummary) => {
    const ok = window.confirm(
      uk ? `Видалити "${t.name}" та ВСІ його дані?` : `Delete "${t.name}" and ALL its data?`
    );
    if (!ok) return;
    const res = await fetch(`/api/admin/tenants?id=${encodeURIComponent(t.id)}`, { method: "DELETE" });
    if (res.ok) {
      flash(uk ? "Підприємство видалено" : "Enterprise deleted");
      await loadAll();
    }
  };

  const handleAddUser = async (e: FormEvent) => {
    e.preventDefault();
    if (!userTargetTenant) return;
    const res = await fetch("/api/admin/users", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        tenant_id: userTargetTenant.id,
        email: uEmail,
        password: uPass || undefined,
        role: uRole,
      }),
    });
    const data = (await res.json()) as { error?: string; createdNew?: boolean };
    if (!res.ok || data.error) {
      flash(data.error || "Failed to add user");
      return;
    }
    setUserTargetTenant(null);
    setUEmail("");
    setUPass("");
    flash(data.createdNew ? (uk ? "Нового клієнта створено!" : "New client login created!") : uk ? "Доступ видано!" : "User assigned!");
    await loadAll();
  };

  const handleRemoveMember = async (memberId: string) => {
    const res = await fetch(`/api/admin/users?memberId=${encodeURIComponent(memberId)}`, { method: "DELETE" });
    if (res.ok) {
      flash(uk ? "Доступ користувача видалено" : "Member removed");
      await loadAll();
    }
  };

  const handleResolveTicket = async (tk: SupportTicketRecord) => {
    const reply = replyDrafts[tk.id] ?? tk.admin_reply ?? "";
    const res = await fetch("/api/admin/tickets", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: tk.id, status: "Resolved", admin_reply: reply }),
    });
    if (res.ok) {
      flash(uk ? "Відповідь клієнту надіслано!" : "Ticket resolved!");
      await loadAll();
    }
  };

  const handleSignOut = async () => {
    await supabase.auth.signOut();
    window.location.href = "/login";
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-canvas text-brand flex items-center justify-center font-mono text-sm">
        Завантаження Супер-адмін панелі ЛАН OS...
      </div>
    );
  }

  if (forbidden) {
    return (
      <div className="min-h-screen bg-canvas text-ink flex items-center justify-center p-4">
        <div className="max-w-md w-full p-8 rounded-2xl bg-card border border-rose-300 shadow-soft space-y-4 text-center">
          <div className="text-rose-600 font-mono text-xs font-bold uppercase">403 • ACCESS DENIED</div>
          <h1 className="text-xl font-bold">{uk ? "Доступ лише для Супер-адміністратора" : "Super Admin Access Only"}</h1>
          <div className="flex gap-2 justify-center pt-2">
            <Link href="/app" className="px-4 py-2 rounded-xl bg-brand text-white font-semibold text-xs">
              {uk ? "У робочий кабінет" : "Go to Workspace"}
            </Link>
            <button type="button" onClick={handleSignOut} className="px-4 py-2 rounded-xl border border-line text-xs text-muted">
              {uk ? "Вийти" : "Sign Out"}
            </button>
          </div>
        </div>
      </div>
    );
  }

  const activeCount = tenants.filter((t) => t.is_active !== false).length;
  const totalHaAll = tenants.reduce((s, t) => s + Number(t.total_ha || 0), 0);
  const totalUsers = tenants.reduce((s, t) => s + t.members.length, 0);
  const openTickets = tickets.filter((t) => t.status === "Open").length;

  const moduleLabels: { key: keyof EnabledModules; label: string }[] = [
    { key: "fields", label: uk ? "Поля, Карта і Паї" : "Fields, GIS & Leases" },
    { key: "operations", label: uk ? "Операції та Склад" : "Operations & Stock" },
    { key: "harvest", label: uk ? "Вагова та Фінанси" : "Weighbridge & Finance" },
    { key: "fleet", label: uk ? "Техніка і Зарплата" : "Fleet & Payroll" },
    { key: "sync", label: uk ? "1С/BAS, GPS і Скаутинг" : "1C/BAS, GPS & Mobile" },
  ];

  return (
    <div className="min-h-screen bg-canvas text-ink flex flex-col">
      <header className="h-16 border-b border-line bg-card px-4 lg:px-8 flex items-center justify-between sticky top-0 z-30 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-brand text-white font-extrabold flex items-center justify-center shadow-sm">
            Л
          </div>
          <div>
            <div className="font-bold text-sm leading-tight">
              {uk ? "ЛАН • СУПЕР-АДМІН ПАНЕЛЬ" : "LAN • SUPER ADMIN CONSOLE"}
            </div>
            <div className="text-[11px] font-mono text-brand dark:text-brand-volt">{adminEmail}</div>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <Link href="/app" className="px-3 py-1.5 rounded-xl border border-line bg-card2 text-xs font-semibold hover:border-brand transition">
            {uk ? "Кабінет (/app)" : "Workspace (/app)"}
          </Link>
          <button type="button" onClick={toggleTheme} className="w-8 h-8 rounded-xl border border-line bg-card2 flex items-center justify-center text-sm">
            {theme === "light" ? "🌙" : "☀️"}
          </button>
          <div className="flex rounded-xl border border-line p-0.5 bg-card2 text-xs font-mono">
            <button type="button" onClick={() => setLang("uk")} className={`px-2 py-1 rounded-lg ${uk ? "bg-brand text-white font-bold" : "text-muted"}`}>UA</button>
            <button type="button" onClick={() => setLang("en")} className={`px-2 py-1 rounded-lg ${!uk ? "bg-brand text-white font-bold" : "text-muted"}`}>EN</button>
          </div>
          <button type="button" onClick={handleSignOut} className="px-3 py-1.5 rounded-xl border border-line text-xs text-muted hover:text-ink">
            {uk ? "Вийти" : "Sign Out"}
          </button>
        </div>
      </header>

      {banner && <div className="bg-brand text-white text-xs font-semibold text-center py-2 px-4">{banner}</div>}

      <main className="flex-1 max-w-7xl w-full mx-auto p-5 lg:p-8 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
              {uk ? "Контроль підприємств, доступів та підтримки" : "Enterprises, Access & Client Support"}
            </h1>
            <p className="text-xs text-muted mt-1">
              {uk
                ? "Повний контроль над компаніями, тарифами, модулями та зверненнями клієнтів"
                : "Full B2B control over enterprises, modules, client logins & support tickets"}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowCreate(true)}
            className="px-5 py-2.5 rounded-xl bg-brand text-white font-semibold text-xs hover:bg-brand-dark transition shadow-sm"
          >
            + {uk ? "Створити підприємство" : "Create Enterprise"}
          </button>
        </div>

        {/* KPIs */}
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="p-5 rounded-2xl bg-card border border-line shadow-soft">
            <div className="text-[11px] font-semibold uppercase text-muted">{uk ? "Підприємств" : "Enterprises"}</div>
            <div className="text-3xl font-extrabold mt-1">
              {activeCount} <span className="text-sm font-medium text-muted">/ {tenants.length}</span>
            </div>
          </div>
          <div className="p-5 rounded-2xl bg-card border border-line shadow-soft">
            <div className="text-[11px] font-semibold uppercase text-muted">{uk ? "Зембанк платформи" : "Platform Hectares"}</div>
            <div className="text-3xl font-extrabold mt-1 text-brand dark:text-brand-volt">
              {Math.round(totalHaAll).toLocaleString()} <span className="text-xs text-muted">га</span>
            </div>
          </div>
          <div className="p-5 rounded-2xl bg-card border border-line shadow-soft">
            <div className="text-[11px] font-semibold uppercase text-muted">{uk ? "Користувачів" : "Client Logins"}</div>
            <div className="text-3xl font-extrabold mt-1">{totalUsers}</div>
          </div>
          <div className="p-5 rounded-2xl bg-card border border-line shadow-soft">
            <div className="text-[11px] font-semibold uppercase text-muted">{uk ? "Відкриті тікети" : "Open Support Tickets"}</div>
            <div className={`text-3xl font-extrabold mt-1 ${openTickets > 0 ? "text-amber-600" : ""}`}>{openTickets}</div>
          </div>
        </div>

        {/* Admin Sub-tabs */}
        <div className="inline-flex rounded-xl bg-card2 p-1 border border-line">
          <button
            type="button"
            onClick={() => setAdminTab("enterprises")}
            className={`px-4 py-1.5 rounded-lg text-xs font-semibold ${
              adminTab === "enterprises" ? "bg-card text-ink shadow-sm" : "text-muted"
            }`}
          >
            🏢 {uk ? `Підприємства (${tenants.length})` : `Enterprises (${tenants.length})`}
          </button>
          <button
            type="button"
            onClick={() => setAdminTab("tickets")}
            className={`px-4 py-1.5 rounded-lg text-xs font-semibold ${
              adminTab === "tickets" ? "bg-card text-ink shadow-sm" : "text-muted"
            }`}
          >
            💬 {uk ? `Звернення клієнтів (${openTickets})` : `Support Tickets (${openTickets})`}
          </button>
        </div>

        {adminTab === "enterprises" ? (
          <div className="space-y-4">
            {tenants.map((t) => {
              const isActive = t.is_active !== false;
              const mods = t.enabled_modules || DEFAULT_MODULES;
              const maxHa = Number(t.max_hectares || 5000);
              const usagePct = maxHa > 0 ? Math.min(100, Math.round((t.total_ha / maxHa) * 100)) : 0;

              return (
                <div
                  key={t.id}
                  className={`p-5 rounded-2xl bg-card border shadow-soft space-y-4 ${
                    isActive ? "border-line" : "border-rose-300 opacity-85"
                  }`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2.5 flex-wrap">
                        <h2 className="text-xl font-bold">{t.name}</h2>
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                            isActive
                              ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300"
                              : "bg-rose-100 text-rose-700"
                          }`}
                        >
                          {isActive ? "ACTIVE" : "SUSPENDED"}
                        </span>
                        {t.edrpou && <span className="text-xs font-mono text-muted">ЄДРПОУ: {t.edrpou}</span>}
                      </div>
                      <div className="text-xs font-mono text-muted">
                        ID: <span className="select-all text-ink">{t.id}</span> • {t.fields_count} {uk ? "полів" : "fields"} •{" "}
                        <span className="text-brand dark:text-brand-volt font-bold">{t.total_ha}</span> / {maxHa} га ({usagePct}%)
                      </div>
                      {t.admin_notes && <div className="text-xs text-amber-700 dark:text-amber-300">📝 {t.admin_notes}</div>}
                    </div>

                    <div className="flex flex-wrap gap-2">
                      <Link
                        href={`/app?tenant=${encodeURIComponent(t.id)}`}
                        className="px-3.5 py-2 rounded-xl bg-brand text-white font-semibold text-xs hover:bg-brand-dark"
                      >
                        {uk ? "Увійти в кабінет →" : "Open Workspace →"}
                      </Link>
                      <button
                        type="button"
                        onClick={() => setUserTargetTenant(t)}
                        className="px-3.5 py-2 rounded-xl border border-brand text-brand dark:text-brand-volt text-xs font-semibold hover:bg-emerald-50 dark:hover:bg-emerald-950/40"
                      >
                        + {uk ? "Логін клієнта" : "Add User"}
                      </button>
                      <button
                        type="button"
                        onClick={() => openEdit(t)}
                        className="px-3.5 py-2 rounded-xl border border-line bg-card2 text-xs font-medium hover:border-brand"
                      >
                        ⚙ {uk ? "Налаштувати" : "Configure"}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleToggleActive(t)}
                        className="px-3.5 py-2 rounded-xl border border-amber-300 text-amber-700 dark:text-amber-300 text-xs font-medium"
                      >
                        {isActive ? (uk ? "Призупинити" : "Suspend") : uk ? "Активувати" : "Activate"}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteTenant(t)}
                        className="px-3 py-2 rounded-xl border border-rose-300 text-rose-600 text-xs"
                      >
                        ✕
                      </button>
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-1.5 text-[11px] font-mono">
                    {moduleLabels.map((m) => (
                      <span
                        key={m.key}
                        className={`px-2.5 py-1 rounded-lg border ${
                          mods[m.key] !== false
                            ? "border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 text-brand dark:text-brand-volt"
                            : "border-line bg-card2 text-muted line-through"
                        }`}
                      >
                        {m.label}
                      </span>
                    ))}
                  </div>

                  <div className="pt-2 border-t border-line space-y-2">
                    <div className="text-[11px] font-semibold uppercase text-muted">
                      {uk ? "Користувачі підприємства" : "Assigned Users"} ({t.members.length})
                    </div>
                    {t.members.length > 0 ? (
                      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-2">
                        {t.members.map((m) => (
                          <div key={m.id} className="px-3 py-2 rounded-xl bg-card2 border border-line flex items-center justify-between gap-2 text-xs font-mono">
                            <div className="truncate">
                              <span>{m.user_email || m.user_id.slice(0, 8)}</span>
                              <span className="ml-2 text-brand dark:text-brand-volt font-bold uppercase text-[10px]">[{m.role}]</span>
                            </div>
                            <button type="button" onClick={() => handleRemoveMember(m.id)} className="text-rose-500 hover:text-rose-700 shrink-0">
                              ✕
                            </button>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="text-xs text-muted">{uk ? "Логінів ще немає — натисніть «+ Логін клієнта»." : "No logins yet."}</div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="space-y-3">
            {tickets.map((tk) => (
              <div key={tk.id} className="p-5 rounded-2xl bg-card border border-line shadow-soft space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="text-xs font-mono text-brand dark:text-brand-volt font-bold">
                      {tk.tenants?.name || "Enterprise"} • {tk.user_email} • {tk.category}
                    </span>
                    <h3 className="font-bold text-base">{tk.subject}</h3>
                  </div>
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-xs font-bold ${
                      tk.status === "Resolved" ? "bg-emerald-100 text-emerald-800" : "bg-amber-100 text-amber-800"
                    }`}
                  >
                    {tk.status}
                  </span>
                </div>
                <p className="text-sm text-muted">{tk.message}</p>
                <div className="flex gap-2">
                  <input
                    value={replyDrafts[tk.id] ?? tk.admin_reply ?? ""}
                    onChange={(e) => setReplyDrafts({ ...replyDrafts, [tk.id]: e.target.value })}
                    placeholder={uk ? "Напишіть відповідь клієнту..." : "Write a reply..."}
                    className="flex-1 rounded-xl bg-card2 border border-line px-3 py-2 text-xs"
                  />
                  <button
                    type="button"
                    onClick={() => handleResolveTicket(tk)}
                    className="px-4 py-2 rounded-xl bg-brand text-white font-semibold text-xs hover:bg-brand-dark"
                  >
                    ✓ {uk ? "Відповісти і закрити" : "Reply & Resolve"}
                  </button>
                </div>
              </div>
            ))}
            {tickets.length === 0 && (
              <div className="p-10 rounded-2xl bg-card border border-line text-center text-sm text-muted">
                {uk ? "Звернень від клієнтів ще немає." : "No client support tickets yet."}
              </div>
            )}
          </div>
        )}
      </main>

      {/* CREATE ENTERPRISE MODAL */}
      {showCreate && (
        <div className="fixed inset-0 z-[9999] bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <form onSubmit={handleCreate} className="w-full max-w-lg p-6 rounded-2xl bg-card border border-line shadow-2xl space-y-3 max-h-[92vh] overflow-y-auto">
            <h3 className="font-bold text-lg">{uk ? "Створити нове підприємство" : "Provision New Enterprise"}</h3>
            <input required value={cName} onChange={(e) => setCName(e.target.value)} placeholder={uk ? "Назва підприємства" : "Enterprise Name"} className="w-full rounded-xl bg-card2 border border-line px-3 py-2 text-sm" />
            <div className="grid grid-cols-2 gap-2">
              <input value={cEdrpou} onChange={(e) => setCEdrpou(e.target.value)} placeholder="ЄДРПОУ (необов.)" className="rounded-xl bg-card2 border border-line px-3 py-2 text-sm" />
              <input type="number" value={cMaxHa} onChange={(e) => setCMaxHa(e.target.value)} placeholder="Ліміт га" className="rounded-xl bg-card2 border border-line px-3 py-2 text-sm" />
            </div>
            <div className="p-3 rounded-xl bg-card2 border border-line space-y-2">
              <div className="text-[11px] font-bold uppercase text-brand dark:text-brand-volt">{uk ? "Активні модулі" : "Enabled Modules"}</div>
              <div className="grid grid-cols-2 gap-2 text-xs">
                {moduleLabels.map((m) => (
                  <label key={m.key} className="flex items-center gap-2 cursor-pointer">
                    <input type="checkbox" checked={cModules[m.key]} onChange={(e) => setCModules({ ...cModules, [m.key]: e.target.checked })} className="accent-[#15803D]" />
                    <span>{m.label}</span>
                  </label>
                ))}
              </div>
            </div>
            <div className="p-3 rounded-xl bg-card2 border border-line space-y-2">
              <div className="text-[11px] font-semibold text-muted">{uk ? "Відразу створити логін директора (необов.):" : "Provision Owner Login (optional):"}</div>
              <div className="grid grid-cols-2 gap-2">
                <input type="email" value={cOwnerEmail} onChange={(e) => setCOwnerEmail(e.target.value)} placeholder="client@farm.ua" className="rounded-xl bg-card border border-line px-3 py-2 text-xs" />
                <input type="text" value={cOwnerPass} onChange={(e) => setCOwnerPass(e.target.value)} placeholder="Пароль (мін. 6)" className="rounded-xl bg-card border border-line px-3 py-2 text-xs" />
              </div>
            </div>
            <input value={cNotes} onChange={(e) => setCNotes(e.target.value)} placeholder={uk ? "Нотатка адміна (тариф, дата оплати...)" : "Admin note"} className="w-full rounded-xl bg-card2 border border-line px-3 py-2 text-sm" />
            <div className="flex gap-2 pt-2">
              <button type="button" onClick={() => setShowCreate(false)} className="flex-1 py-2.5 rounded-xl border border-line text-xs">{uk ? "Скасувати" : "Cancel"}</button>
              <button className="flex-1 py-2.5 rounded-xl bg-brand text-white font-semibold text-xs">{uk ? "Створити" : "Create"}</button>
            </div>
          </form>
        </div>
      )}

      {/* EDIT ENTERPRISE MODAL */}
      {editTarget && (
        <div className="fixed inset-0 z-[9999] bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <form onSubmit={handleSaveEdit} className="w-full max-w-lg p-6 rounded-2xl bg-card border border-line shadow-2xl space-y-3">
            <h3 className="font-bold text-lg">{uk ? "Налаштування підприємства" : "Configure Enterprise"}</h3>
            <input required value={eName} onChange={(e) => setEName(e.target.value)} className="w-full rounded-xl bg-card2 border border-line px-3 py-2 text-sm" />
            <div className="grid grid-cols-2 gap-2">
              <input value={eEdrpou} onChange={(e) => setEEdrpou(e.target.value)} placeholder="ЄДРПОУ" className="rounded-xl bg-card2 border border-line px-3 py-2 text-sm" />
              <input type="number" value={eMaxHa} onChange={(e) => setEMaxHa(e.target.value)} placeholder="Max ha" className="rounded-xl bg-card2 border border-line px-3 py-2 text-sm" />
            </div>
            <div className="p-3 rounded-xl bg-card2 border border-line space-y-2">
              <div className="text-[11px] font-bold uppercase text-brand dark:text-brand-volt">{uk ? "Активні модулі" : "Enabled Modules"}</div>
              <div className="grid grid-cols-2 gap-2 text-xs">
                {moduleLabels.map((m) => (
                  <label key={m.key} className="flex items-center gap-2 cursor-pointer">
                    <input type="checkbox" checked={eModules[m.key] !== false} onChange={(e) => setEModules({ ...eModules, [m.key]: e.target.checked })} className="accent-[#15803D]" />
                    <span>{m.label}</span>
                  </label>
                ))}
              </div>
            </div>
            <input value={eNotes} onChange={(e) => setENotes(e.target.value)} placeholder={uk ? "Нотатка адміна" : "Admin notes"} className="w-full rounded-xl bg-card2 border border-line px-3 py-2 text-sm" />
            <div className="flex gap-2 pt-2">
              <button type="button" onClick={() => setEditTarget(null)} className="flex-1 py-2.5 rounded-xl border border-line text-xs">{uk ? "Скасувати" : "Cancel"}</button>
              <button className="flex-1 py-2.5 rounded-xl bg-brand text-white font-semibold text-xs">{uk ? "Зберегти" : "Save"}</button>
            </div>
          </form>
        </div>
      )}

      {/* ADD USER MODAL */}
      {userTargetTenant && (
        <div className="fixed inset-0 z-[9999] bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <form onSubmit={handleAddUser} className="w-full max-w-md p-6 rounded-2xl bg-card border border-line shadow-2xl space-y-3">
            <h3 className="font-bold text-lg">{uk ? `Видати доступ: ${userTargetTenant.name}` : `Issue Login: ${userTargetTenant.name}`}</h3>
            <input type="email" required value={uEmail} onChange={(e) => setUEmail(e.target.value)} placeholder="user@farm.ua" className="w-full rounded-xl bg-card2 border border-line px-3 py-2 text-sm" />
            <input type="text" value={uPass} onChange={(e) => setUPass(e.target.value)} placeholder={uk ? "Пароль (мін. 6 для нового юзера)" : "Password (min 6)"} className="w-full rounded-xl bg-card2 border border-line px-3 py-2 text-sm" />
            <select value={uRole} onChange={(e) => setURole(e.target.value as AgroRole)} className="w-full rounded-xl bg-card2 border border-line px-3 py-2 text-sm font-mono">
              <option value="owner">Owner / Директор</option>
              <option value="agronomist">Agronomist / Агроном</option>
              <option value="cfo">CFO / Бухгалтер</option>
              <option value="storekeeper">Storekeeper / Комірник</option>
              <option value="fleet_manager">Fleet Manager / Механік</option>
            </select>
            <div className="flex gap-2 pt-2">
              <button type="button" onClick={() => setUserTargetTenant(null)} className="flex-1 py-2.5 rounded-xl border border-line text-xs">{uk ? "Скасувати" : "Cancel"}</button>
              <button className="flex-1 py-2.5 rounded-xl bg-brand text-white font-semibold text-xs">{uk ? "Створити / Видати" : "Assign"}</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

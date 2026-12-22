"use client";

import { useEffect, useState, useCallback, useMemo, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { useLang } from "@/components/LanguageProvider";
import type { AdminTenantSummary, AgroRole, EnabledModules } from "@/types/agro";

const DEFAULT_MODULES: EnabledModules = {
  fields: true,
  operations: true,
  harvest: true,
  fleet: true,
  sync: true,
};

export default function AdminClient() {
  const { lang, setLang } = useLang();
  const uk = lang === "uk";
  const router = useRouter();
  const supabase = useMemo(() => createClient(), []);

  const [loading, setLoading] = useState(true);
  const [forbidden, setForbidden] = useState(false);
  const [adminEmail, setAdminEmail] = useState("");
  const [tenants, setTenants] = useState<AdminTenantSummary[]>([]);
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

  const flash = (msg: string) => {
    setBanner(msg);
    setTimeout(() => setBanner(null), 5000);
  };

  const loadTenants = useCallback(async () => {
    setLoading(true);
    const meRes = await fetch("/api/admin/me");
    const me = (await meRes.json()) as { isSuperAdmin: boolean; email: string | null };
    if (!me.isSuperAdmin) {
      setForbidden(true);
      setLoading(false);
      return;
    }
    setAdminEmail(me.email || "");
    const res = await fetch("/api/admin/tenants");
    if (!res.ok) {
      setForbidden(true);
      setLoading(false);
      return;
    }
    const json = (await res.json()) as { tenants: AdminTenantSummary[] };
    setTenants(json.tenants || []);
    setLoading(false);
  }, []);

  useEffect(() => {
    loadTenants();
  }, [loadTenants]);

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
    await loadTenants();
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
    await loadTenants();
  };

  const handleToggleActive = async (t: AdminTenantSummary) => {
    const next = !(t.is_active !== false);
    const res = await fetch("/api/admin/tenants", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: t.id, is_active: next }),
    });
    if (res.ok) {
      flash(
        next
          ? uk
            ? `Підприємство "${t.name}" активовано`
            : `"${t.name}" activated`
          : uk
          ? `Доступ для "${t.name}" призупинено`
          : `"${t.name}" suspended`
      );
      await loadTenants();
    }
  };

  const handleDeleteTenant = async (t: AdminTenantSummary) => {
    const ok = window.confirm(
      uk
        ? `Видалити підприємство "${t.name}" та ВСІ його поля, склад і дані? Цю дію неможливо скасувати.`
        : `Delete enterprise "${t.name}" and ALL its data? This cannot be undone.`
    );
    if (!ok) return;
    const res = await fetch(`/api/admin/tenants?id=${encodeURIComponent(t.id)}`, { method: "DELETE" });
    if (res.ok) {
      flash(uk ? "Підприємство видалено" : "Enterprise deleted");
      await loadTenants();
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
    flash(
      data.createdNew
        ? uk
          ? "Нового користувача створено та прив'язано до підприємства!"
          : "New user created & assigned!"
        : uk
        ? "Користувача прив'язано до підприємства!"
        : "User assigned to enterprise!"
    );
    await loadTenants();
  };

  const handleRemoveMember = async (memberId: string) => {
    const res = await fetch(`/api/admin/users?memberId=${encodeURIComponent(memberId)}`, { method: "DELETE" });
    if (res.ok) {
      flash(uk ? "Доступ користувача видалено" : "Member removed");
      await loadTenants();
    }
  };

  const handleSignOut = async () => {
    await supabase.auth.signOut();
    router.push("/login");
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-obsidian text-volt flex items-center justify-center font-mono text-sm">
        Loading Super Admin Control Center...
      </div>
    );
  }

  if (forbidden) {
    return (
      <div className="min-h-screen bg-obsidian text-bone flex items-center justify-center p-4">
        <div className="max-w-md w-full p-7 rounded-2xl bg-surface border border-rose-500/40 space-y-4 text-center">
          <div className="text-rose-400 font-mono text-xs uppercase">403 • ACCESS DENIED</div>
          <h1 className="text-xl font-bold">
            {uk ? "Доступ лише для Супер-адміністратора платформи" : "Platform Super Admin Access Only"}
          </h1>
          <p className="text-xs text-muted">
            {uk
              ? "Ваш email не внесений до списку адміністраторів (public.platform_admins або SUPER_ADMIN_EMAIL)."
              : "Your email is not listed in public.platform_admins or SUPER_ADMIN_EMAIL."}
          </p>
          <div className="flex gap-2 justify-center pt-2">
            <Link href="/app" className="px-4 py-2 rounded-xl bg-volt text-obsidian font-semibold text-xs">
              {uk ? "У робочий кабінет" : "Go to Workspace"}
            </Link>
            <button type="button" onClick={handleSignOut} className="px-4 py-2 rounded-xl border border-white/15 text-xs text-muted">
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

  const moduleLabels: { key: keyof EnabledModules; label: string }[] = [
    { key: "fields", label: uk ? "Поля, GIS і Паї" : "Fields, GIS & Leases" },
    { key: "operations", label: uk ? "Операції та Склад" : "Operations & Stock" },
    { key: "harvest", label: uk ? "Вагова та Фінанси" : "Weighbridge & Finance" },
    { key: "fleet", label: uk ? "Техніка і Зарплата" : "Fleet & Payroll" },
    { key: "sync", label: uk ? "1С/BAS, GPS і Скаутинг" : "1C/BAS, GPS & Mobile" },
  ];

  return (
    <div className="min-h-screen bg-obsidian text-bone flex flex-col">
      {/* Header */}
      <header className="h-16 border-b border-white/10 bg-surface px-4 lg:px-8 flex items-center justify-between sticky top-0 z-30">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-volt text-obsidian font-extrabold flex items-center justify-center">L</div>
          <div>
            <div className="font-bold text-sm leading-tight">
              {uk ? "ЛАН • СУПЕР-АДМІН ПАНЕЛЬ" : "LAN • SUPER ADMIN CONSOLE"}
            </div>
            <div className="text-[11px] font-mono text-volt">{adminEmail}</div>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <Link
            href="/app"
            className="px-3 py-1.5 rounded-lg border border-white/15 text-xs hover:border-volt transition"
          >
            {uk ? "Робочий кабінет (/app)" : "Workspace (/app)"}
          </Link>
          <div className="flex rounded-lg border border-white/10 p-0.5 bg-obsidian text-xs font-mono">
            <button type="button" onClick={() => setLang("uk")} className={`px-2 py-1 rounded ${lang === "uk" ? "bg-volt text-obsidian font-bold" : "text-muted"}`}>UA</button>
            <button type="button" onClick={() => setLang("en")} className={`px-2 py-1 rounded ${lang === "en" ? "bg-volt text-obsidian font-bold" : "text-muted"}`}>EN</button>
          </div>
          <button type="button" onClick={handleSignOut} className="px-3 py-1.5 rounded-lg border border-white/15 text-xs text-muted hover:text-bone">
            {uk ? "Вийти" : "Sign Out"}
          </button>
        </div>
      </header>

      {banner && (
        <div className="bg-volt text-obsidian text-xs font-mono font-semibold text-center py-2 px-4">
          {banner}
        </div>
      )}

      <main className="flex-1 max-w-7xl w-full mx-auto p-5 lg:p-8 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold">
              {uk ? "Контроль підприємств та доступів" : "Enterprises & Access Control"}
            </h1>
            <p className="text-xs font-mono text-muted mt-1">
              {uk
                ? "Лише ви можете створювати компанії, вмикати модулі, блокувати доступ та видавати логіни клієнтам"
                : "Only you can provision enterprises, toggle modules, suspend access, and issue client logins"}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowCreate(true)}
            className="px-5 py-2.5 rounded-xl bg-volt text-obsidian font-semibold text-xs hover:brightness-110 transition"
          >
            + {uk ? "Створити підприємство" : "Create Enterprise"}
          </button>
        </div>

        {/* Platform KPIs */}
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="p-5 rounded-2xl bg-surface border border-white/10">
            <div className="text-[11px] font-mono text-muted">{uk ? "УСЬОГО ПІДПРИЄМСТВ" : "TOTAL ENTERPRISES"}</div>
            <div className="text-3xl font-bold mt-1">{tenants.length}</div>
          </div>
          <div className="p-5 rounded-2xl bg-surface border border-white/10">
            <div className="text-[11px] font-mono text-muted">{uk ? "АКТИВНІ / ПРИЗУПИНЕНІ" : "ACTIVE / SUSPENDED"}</div>
            <div className="text-3xl font-bold mt-1 text-volt">
              {activeCount} <span className="text-base text-muted">/ {tenants.length - activeCount}</span>
            </div>
          </div>
          <div className="p-5 rounded-2xl bg-surface border border-white/10">
            <div className="text-[11px] font-mono text-muted">{uk ? "ЗЕМБАНК НА ПЛАТФОРМІ" : "TOTAL PLATFORM HECTARES"}</div>
            <div className="text-3xl font-bold mt-1">{Math.round(totalHaAll).toLocaleString()} <span className="text-xs text-muted">ha</span></div>
          </div>
          <div className="p-5 rounded-2xl bg-surface border border-white/10">
            <div className="text-[11px] font-mono text-muted">{uk ? "ДОСТУПІВ КЛІЄНТІВ" : "ASSIGNED USERS"}</div>
            <div className="text-3xl font-bold mt-1">{totalUsers}</div>
          </div>
        </div>

        {/* Enterprises List */}
        <div className="space-y-4">
          {tenants.map((t) => {
            const isActive = t.is_active !== false;
            const mods = t.enabled_modules || DEFAULT_MODULES;
            const maxHa = Number(t.max_hectares || 5000);
            const usagePct = maxHa > 0 ? Math.min(100, Math.round((t.total_ha / maxHa) * 100)) : 0;

            return (
              <div
                key={t.id}
                className={`p-5 rounded-2xl bg-surface border space-y-4 ${
                  isActive ? "border-white/10" : "border-rose-500/40 opacity-85"
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2.5 flex-wrap">
                      <h2 className="text-xl font-bold">{t.name}</h2>
                      <span
                        className={`px-2 py-0.5 rounded text-[11px] font-mono font-semibold ${
                          isActive ? "bg-emerald-500/20 text-emerald-300" : "bg-rose-500/20 text-rose-300"
                        }`}
                      >
                        {isActive ? "ACTIVE" : "SUSPENDED"}
                      </span>
                      {t.edrpou && <span className="text-xs font-mono text-muted">ЄДРПОУ: {t.edrpou}</span>}
                    </div>
                    <div className="text-xs font-mono text-muted">
                      ID: <span className="select-all text-bone/80">{t.id}</span> • {t.fields_count} {uk ? "полів" : "fields"} •{" "}
                      <span className="text-volt">{t.total_ha}</span> / {maxHa} ha ({usagePct}%)
                    </div>
                    {t.admin_notes && <div className="text-xs text-amber-200/80 pt-0.5">📝 {t.admin_notes}</div>}
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <Link
                      href={`/app?tenant=${encodeURIComponent(t.id)}`}
                      className="px-3.5 py-2 rounded-xl bg-volt text-obsidian font-semibold text-xs hover:brightness-110 transition"
                    >
                      {uk ? "Увійти в кабінет →" : "Open Workspace →"}
                    </Link>
                    <button
                      type="button"
                      onClick={() => setUserTargetTenant(t)}
                      className="px-3.5 py-2 rounded-xl border border-volt/40 text-volt text-xs hover:bg-volt/10 transition"
                    >
                      + {uk ? "Логін клієнта" : "Add User"}
                    </button>
                    <button
                      type="button"
                      onClick={() => openEdit(t)}
                      className="px-3.5 py-2 rounded-xl border border-white/15 bg-obsidian text-xs hover:border-volt transition"
                    >
                      ⚙ {uk ? "Налаштувати" : "Configure"}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleToggleActive(t)}
                      className={`px-3.5 py-2 rounded-xl border text-xs transition ${
                        isActive
                          ? "border-amber-500/40 text-amber-300 hover:bg-amber-500/10"
                          : "border-emerald-500/40 text-emerald-300 hover:bg-emerald-500/10"
                      }`}
                    >
                      {isActive ? (uk ? "Призупинити" : "Suspend") : uk ? "Активувати" : "Activate"}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteTenant(t)}
                      className="px-3 py-2 rounded-xl border border-rose-500/30 text-rose-400 text-xs hover:bg-rose-500/10 transition"
                    >
                      ✕
                    </button>
                  </div>
                </div>

                {/* Enabled modules strip */}
                <div className="flex flex-wrap gap-1.5 text-[11px] font-mono">
                  {moduleLabels.map((m) => (
                    <span
                      key={m.key}
                      className={`px-2.5 py-1 rounded-lg border ${
                        mods[m.key] !== false
                          ? "border-volt/30 bg-volt/10 text-volt"
                          : "border-white/10 bg-obsidian text-muted line-through"
                      }`}
                    >
                      {m.label}
                    </span>
                  ))}
                </div>

                {/* Assigned Users */}
                <div className="pt-2 border-t border-white/10 space-y-2">
                  <div className="text-[11px] font-mono text-muted">
                    {uk ? "КОРИСТУВАЧІ ПІДПРИЄМСТВА" : "ENTERPRISE USERS"} ({t.members.length})
                  </div>
                  {t.members.length > 0 ? (
                    <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-2">
                      {t.members.map((m) => (
                        <div
                          key={m.id}
                          className="px-3 py-2 rounded-xl bg-obsidian border border-white/10 flex items-center justify-between gap-2 text-xs font-mono"
                        >
                          <div className="truncate">
                            <span className="text-bone">{m.user_email || m.user_id.slice(0, 8)}</span>
                            <span className="ml-2 text-volt uppercase text-[10px]">[{m.role}]</span>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleRemoveMember(m.id)}
                            className="text-rose-400 hover:text-rose-300 shrink-0"
                            title="Remove access"
                          >
                            ✕
                          </button>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="text-xs text-muted">
                      {uk ? "Клієнтських логінів ще немає — натисніть «+ Логін клієнта»." : "No client logins yet — click '+ Add User'."}
                    </div>
                  )}
                </div>
              </div>
            );
          })}

          {tenants.length === 0 && (
            <div className="p-10 rounded-2xl bg-surface border border-white/10 text-center space-y-3">
              <div className="text-muted text-sm">
                {uk ? "Підприємств ще немає. Створіть перше клієнтське підприємство." : "No enterprises yet. Create your first client enterprise."}
              </div>
              <button
                type="button"
                onClick={() => setShowCreate(true)}
                className="px-5 py-2.5 rounded-xl bg-volt text-obsidian font-semibold text-xs"
              >
                + {uk ? "Створити підприємство" : "Create Enterprise"}
              </button>
            </div>
          )}
        </div>
      </main>

      {/* CREATE ENTERPRISE MODAL */}
      {showCreate && (
        <div className="fixed inset-0 bg-black/80 flex items-center justify-center p-4 z-50">
          <form onSubmit={handleCreate} className="w-full max-w-lg p-6 rounded-2xl bg-surface border border-white/10 space-y-3 max-h-[92vh] overflow-y-auto">
            <h3 className="font-bold text-lg">{uk ? "Створити нове підприємство" : "Provision New Enterprise"}</h3>
            <input required value={cName} onChange={(e) => setCName(e.target.value)} placeholder={uk ? "Назва підприємства" : "Enterprise Name"} className="w-full rounded-xl bg-obsidian border border-white/15 px-3 py-2 text-sm" />
            <div className="grid grid-cols-2 gap-2">
              <input value={cEdrpou} onChange={(e) => setCEdrpou(e.target.value)} placeholder={uk ? "ЄДРПОУ (необов'язково)" : "Tax ID (optional)"} className="rounded-xl bg-obsidian border border-white/15 px-3 py-2 text-sm" />
              <input type="number" value={cMaxHa} onChange={(e) => setCMaxHa(e.target.value)} placeholder="Max ha limit" className="rounded-xl bg-obsidian border border-white/15 px-3 py-2 text-sm" />
            </div>

            <div className="p-3 rounded-xl bg-obsidian border border-white/10 space-y-2">
              <div className="text-[11px] font-mono text-volt">{uk ? "АКТИВНІ МОДУЛІ ТАРИФУ" : "ENABLED MODULES"}</div>
              <div className="grid grid-cols-2 gap-2 text-xs">
                {moduleLabels.map((m) => (
                  <label key={m.key} className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={cModules[m.key]}
                      onChange={(e) => setCModules({ ...cModules, [m.key]: e.target.checked })}
                      className="accent-[#CEFA4D]"
                    />
                    <span>{m.label}</span>
                  </label>
                ))}
              </div>
            </div>

            <div className="p-3 rounded-xl bg-obsidian border border-white/10 space-y-2">
              <div className="text-[11px] font-mono text-muted">
                {uk ? "ВІДРАЗУ СТВОРИТИ ЛОГІН ДИРЕКТОРА (НЕОБОВ'ЯЗКОВО)" : "PROVISION OWNER LOGIN IMMEDIATELY (OPTIONAL)"}
              </div>
              <div className="grid grid-cols-2 gap-2">
                <input type="email" value={cOwnerEmail} onChange={(e) => setCOwnerEmail(e.target.value)} placeholder="client@farm.ua" className="rounded-xl bg-surface border border-white/15 px-3 py-2 text-xs" />
                <input type="text" value={cOwnerPass} onChange={(e) => setCOwnerPass(e.target.value)} placeholder={uk ? "Пароль (мін. 6)" : "Password (min 6)"} className="rounded-xl bg-surface border border-white/15 px-3 py-2 text-xs" />
              </div>
            </div>

            <input value={cNotes} onChange={(e) => setCNotes(e.target.value)} placeholder={uk ? "Нотатка адміна (тариф, дата оплати...)" : "Admin note (plan, renewal date...)"} className="w-full rounded-xl bg-obsidian border border-white/15 px-3 py-2 text-sm" />

            <div className="flex gap-2 pt-2">
              <button type="button" onClick={() => setShowCreate(false)} className="flex-1 py-2.5 rounded-xl border border-white/15 text-xs">{uk ? "Скасувати" : "Cancel"}</button>
              <button className="flex-1 py-2.5 rounded-xl bg-volt text-obsidian font-semibold text-xs">{uk ? "Створити" : "Create"}</button>
            </div>
          </form>
        </div>
      )}

      {/* EDIT ENTERPRISE MODAL */}
      {editTarget && (
        <div className="fixed inset-0 bg-black/80 flex items-center justify-center p-4 z-50">
          <form onSubmit={handleSaveEdit} className="w-full max-w-lg p-6 rounded-2xl bg-surface border border-white/10 space-y-3">
            <h3 className="font-bold text-lg">{uk ? "Налаштування підприємства" : "Configure Enterprise"}</h3>
            <input required value={eName} onChange={(e) => setEName(e.target.value)} className="w-full rounded-xl bg-obsidian border border-white/15 px-3 py-2 text-sm" />
            <div className="grid grid-cols-2 gap-2">
              <input value={eEdrpou} onChange={(e) => setEEdrpou(e.target.value)} placeholder="ЄДРПОУ" className="rounded-xl bg-obsidian border border-white/15 px-3 py-2 text-sm" />
              <input type="number" value={eMaxHa} onChange={(e) => setEMaxHa(e.target.value)} placeholder="Max ha" className="rounded-xl bg-obsidian border border-white/15 px-3 py-2 text-sm" />
            </div>
            <div className="p-3 rounded-xl bg-obsidian border border-white/10 space-y-2">
              <div className="text-[11px] font-mono text-volt">{uk ? "АКТИВНІ МОДУЛІ" : "ENABLED MODULES"}</div>
              <div className="grid grid-cols-2 gap-2 text-xs">
                {moduleLabels.map((m) => (
                  <label key={m.key} className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={eModules[m.key] !== false}
                      onChange={(e) => setEModules({ ...eModules, [m.key]: e.target.checked })}
                      className="accent-[#CEFA4D]"
                    />
                    <span>{m.label}</span>
                  </label>
                ))}
              </div>
            </div>
            <input value={eNotes} onChange={(e) => setENotes(e.target.value)} placeholder={uk ? "Нотатка адміна" : "Admin notes"} className="w-full rounded-xl bg-obsidian border border-white/15 px-3 py-2 text-sm" />
            <div className="flex gap-2 pt-2">
              <button type="button" onClick={() => setEditTarget(null)} className="flex-1 py-2.5 rounded-xl border border-white/15 text-xs">{uk ? "Скасувати" : "Cancel"}</button>
              <button className="flex-1 py-2.5 rounded-xl bg-volt text-obsidian font-semibold text-xs">{uk ? "Зберегти" : "Save"}</button>
            </div>
          </form>
        </div>
      )}

      {/* ADD USER MODAL */}
      {userTargetTenant && (
        <div className="fixed inset-0 bg-black/80 flex items-center justify-center p-4 z-50">
          <form onSubmit={handleAddUser} className="w-full max-w-md p-6 rounded-2xl bg-surface border border-white/10 space-y-3">
            <h3 className="font-bold text-lg">
              {uk ? `Видати доступ: ${userTargetTenant.name}` : `Issue Login: ${userTargetTenant.name}`}
            </h3>
            <input type="email" required value={uEmail} onChange={(e) => setUEmail(e.target.value)} placeholder="user@farm.ua" className="w-full rounded-xl bg-obsidian border border-white/15 px-3 py-2 text-sm" />
            <input type="text" value={uPass} onChange={(e) => setUPass(e.target.value)} placeholder={uk ? "Пароль (мін. 6 для нового юзера)" : "Password (min 6 for new user)"} className="w-full rounded-xl bg-obsidian border border-white/15 px-3 py-2 text-sm" />
            <select value={uRole} onChange={(e) => setURole(e.target.value as AgroRole)} className="w-full rounded-xl bg-obsidian border border-white/15 px-3 py-2 text-sm font-mono">
              <option value="owner">Owner / Директор</option>
              <option value="agronomist">Agronomist / Агроном</option>
              <option value="cfo">CFO / Бухгалтер</option>
              <option value="storekeeper">Storekeeper / Комірник</option>
              <option value="fleet_manager">Fleet Manager / Механік</option>
            </select>
            <div className="flex gap-2 pt-2">
              <button type="button" onClick={() => setUserTargetTenant(null)} className="flex-1 py-2.5 rounded-xl border border-white/15 text-xs">{uk ? "Скасувати" : "Cancel"}</button>
              <button className="flex-1 py-2.5 rounded-xl bg-volt text-obsidian font-semibold text-xs">{uk ? "Створити / Видати" : "Assign"}</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

"use client";

import { useEffect, useState, useCallback, useMemo, type FormEvent, type ChangeEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { useLang } from "@/components/LanguageProvider";
import { parseContourFile } from "@/lib/geo";
import DashboardTab from "@/components/DashboardTab";
import FieldsLeasesTab from "@/components/FieldsLeasesTab";
import OperationsStockTab from "@/components/OperationsStockTab";
import HarvestFinanceTab from "@/components/HarvestFinanceTab";
import FleetPayrollTab from "@/components/FleetPayrollTab";
import SyncMobileTeamTab from "@/components/SyncMobileTeamTab";
import type {
  AgroRole,
  AuditLogRecord,
  EnabledModules,
  FieldRecord,
  FleetRecord,
  HarvestRecord,
  InventoryRecord,
  LandLeaseRecord,
  MemberRecord,
  OperationRecord,
  OverheadRecord,
  ScoutingRecord,
  SyncLogRecord,
  TenantRecord,
} from "@/types/agro";

type WorkspaceTab = "dashboard" | "fields" | "operations" | "harvest" | "fleet" | "sync";

interface OfflineNote {
  field_id: string;
  severity: "OK" | "Warning" | "Critical";
  note: string;
  lat: number | null;
  lng: number | null;
}

const OFFLINE_KEY = "lan_offline_scouting_queue";
const ALL_MODULES: EnabledModules = { fields: true, operations: true, harvest: true, fleet: true, sync: true };

export default function WorkspaceClient() {
  const { lang, setLang, t } = useLang();
  const router = useRouter();
  const supabase = useMemo(() => createClient(), []);
  const uk = lang === "uk";

  const [loading, setLoading] = useState(true);
  const [seeding, setSeeding] = useState(false);
  const [userEmail, setUserEmail] = useState("");
  const [isSuperAdmin, setIsSuperAdmin] = useState(false);
  const [tenants, setTenants] = useState<TenantRecord[]>([]);
  const [tenantId, setTenantId] = useState<string | null>(null);
  const [tab, setTab] = useState<WorkspaceTab>("dashboard");
  const [modal, setModal] = useState<string | null>(null);
  const [statusBanner, setStatusBanner] = useState<string | null>(null);

  // Domain Data
  const [fields, setFields] = useState<FieldRecord[]>([]);
  const [selectedFieldId, setSelectedFieldId] = useState<string | null>(null);
  const [leases, setLeases] = useState<LandLeaseRecord[]>([]);
  const [inventory, setInventory] = useState<InventoryRecord[]>([]);
  const [operations, setOperations] = useState<OperationRecord[]>([]);
  const [harvests, setHarvests] = useState<HarvestRecord[]>([]);
  const [overheads, setOverheads] = useState<OverheadRecord[]>([]);
  const [fleet, setFleet] = useState<FleetRecord[]>([]);
  const [notes, setNotes] = useState<ScoutingRecord[]>([]);
  const [syncLogs, setSyncLogs] = useState<SyncLogRecord[]>([]);
  const [members, setMembers] = useState<MemberRecord[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogRecord[]>([]);
  const [offlineCount, setOfflineCount] = useState(0);

  // Forms
  const [fName, setFName] = useState("");
  const [fCrop, setFCrop] = useState("Corn");
  const [fHybrid, setFHybrid] = useState("");
  const [fArea, setFArea] = useState("120");
  const [fGeojson, setFGeojson] = useState<Record<string, unknown> | null>(null);

  const [lCadastre, setLCadastre] = useState("");
  const [lOwner, setLOwner] = useState("");
  const [lFieldId, setLFieldId] = useState("");
  const [lArea, setLArea] = useState("4.0");
  const [lRent, setLRent] = useState("720");
  const [lExpires, setLExpires] = useState("2030-12-31");

  const [opTitle, setOpTitle] = useState("");
  const [opType, setOpType] = useState("Fertilizing");
  const [opFieldId, setOpFieldId] = useState("");
  const [opItemId, setOpItemId] = useState("");
  const [opFleetId, setOpFleetId] = useState("");
  const [opRateHa, setOpRateHa] = useState("100");
  const [opQty, setOpQty] = useState("1000");
  const [opFuel, setOpFuel] = useState("450");
  const [opWorkCost, setOpWorkCost] = useState("1200");
  const [opLaborCost, setOpLaborCost] = useState("800");
  const [opOperator, setOpOperator] = useState("");
  const [opStatus, setOpStatus] = useState<"Done" | "Planned">("Done");

  const [invName, setInvName] = useState("");
  const [invCat, setInvCat] = useState("Fertilizer");
  const [invQty, setInvQty] = useState("1000");
  const [invMinQty, setInvMinQty] = useState("200");
  const [invUnit, setInvUnit] = useState("л");
  const [invPrice, setInvPrice] = useState("1.4");

  const [hFieldId, setHFieldId] = useState("");
  const [hTtn, setHTtn] = useState("");
  const [hTruck, setHTruck] = useState("");
  const [hGross, setHGross] = useState("40000");
  const [hTare, setHTare] = useState("15000");
  const [hMoist, setHMoist] = useState("15.5");
  const [hBaseMoist, setHBaseMoist] = useState("14.0");
  const [hImpur, setHImpur] = useState("2.5");
  const [hBaseImpur, setHBaseImpur] = useState("2.0");
  const [hPrice, setHPrice] = useState("195");
  const [hBuyer, setHBuyer] = useState("");

  const [ohCat, setOhCat] = useState("Land Rent");
  const [ohDesc, setOhDesc] = useState("");
  const [ohAmount, setOhAmount] = useState("5000");

  const [flName, setFlName] = useState("");
  const [flType, setFlType] = useState("Tractor");
  const [flTracker, setFlTracker] = useState("");
  const [flDriver, setFlDriver] = useState("");
  const [flNorm, setFlNorm] = useState("14.0");

  const loadAll = useCallback(
    async (tid: string) => {
      const [fR, lR, iR, oR, hR, ohR, flR, nR, sR, mR, aR] = await Promise.all([
        supabase.from("fields").select("*").eq("tenant_id", tid).order("created_at", { ascending: false }),
        supabase.from("land_leases").select("*, fields(name)").eq("tenant_id", tid).order("expires_at"),
        supabase.from("inventory_items").select("*").eq("tenant_id", tid).order("name"),
        supabase
          .from("operations")
          .select("*, fields(name, area_ha), inventory_items(name, unit, category), fleet_units(name)")
          .eq("tenant_id", tid)
          .order("created_at", { ascending: false }),
        supabase.from("harvest_logs").select("*, fields(name, crop)").eq("tenant_id", tid).order("created_at", { ascending: false }),
        supabase.from("overhead_expenses").select("*").eq("tenant_id", tid).order("expense_date", { ascending: false }),
        supabase.from("fleet_units").select("*").eq("tenant_id", tid).order("name"),
        supabase.from("scouting_notes").select("*, fields(name)").eq("tenant_id", tid).order("created_at", { ascending: false }).limit(30),
        supabase.from("sync_logs").select("*").eq("tenant_id", tid).order("created_at", { ascending: false }).limit(20),
        supabase.from("tenant_members").select("*").eq("tenant_id", tid).order("created_at"),
        supabase.from("audit_logs").select("*").eq("tenant_id", tid).order("created_at", { ascending: false }).limit(40),
      ]);

      if (fR.data) {
        const list = fR.data as FieldRecord[];
        setFields(list);
        if (list.length > 0 && !selectedFieldId) setSelectedFieldId(list[0].id);
      }
      if (lR.data) setLeases(lR.data as LandLeaseRecord[]);
      if (iR.data) setInventory(iR.data as InventoryRecord[]);
      if (oR.data) setOperations(oR.data as OperationRecord[]);
      if (hR.data) setHarvests(hR.data as HarvestRecord[]);
      if (ohR.data) setOverheads(ohR.data as OverheadRecord[]);
      if (flR.data) setFleet(flR.data as FleetRecord[]);
      if (nR.data) setNotes(nR.data as ScoutingRecord[]);
      if (sR.data) setSyncLogs(sR.data as SyncLogRecord[]);
      if (mR.data) setMembers(mR.data as MemberRecord[]);
      if (aR.data) setAuditLogs(aR.data as AuditLogRecord[]);
    },
    [supabase, selectedFieldId]
  );

  const bootstrap = useCallback(async () => {
    setLoading(true);
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      router.push("/login");
      return;
    }
    setUserEmail(user.email || "");

    try {
      const meRes = await fetch("/api/admin/me");
      const me = (await meRes.json()) as { isSuperAdmin: boolean };
      setIsSuperAdmin(Boolean(me.isSuperAdmin));
    } catch {
      setIsSuperAdmin(false);
    }

    const { data: tData } = await supabase
      .from("tenants")
      .select("id, name, edrpou, is_active, max_hectares, enabled_modules, admin_notes")
      .order("created_at");

    if (tData && tData.length > 0) {
      const list = tData as TenantRecord[];
      setTenants(list);
      const params = new URLSearchParams(window.location.search);
      const requestedTid = params.get("tenant");
      const matched = requestedTid && list.find((item) => item.id === requestedTid);
      const active = matched ? matched.id : tenantId || list[0].id;
      setTenantId(active);
      await loadAll(active);
    }
    try {
      const raw = window.localStorage.getItem(OFFLINE_KEY);
      if (raw) setOfflineCount((JSON.parse(raw) as OfflineNote[]).length);
    } catch {
      setOfflineCount(0);
    }
    setLoading(false);
  }, [supabase, router, tenantId, loadAll]);

  useEffect(() => {
    bootstrap();
  }, [bootstrap]);

  const activeTenant = tenants.find((item) => item.id === tenantId) || null;
  const enabledMods: EnabledModules = activeTenant?.enabled_modules || ALL_MODULES;

  const flash = (msg: string) => {
    setStatusBanner(msg);
    setTimeout(() => setStatusBanner(null), 4000);
  };

  const openModalSmart = (m: string) => {
    if (m === "op") {
      setOpFieldId(fields[0]?.id || "");
      setOpItemId(inventory[0]?.id || "");
      setOpFleetId(fleet[0]?.id || "");
      setOpOperator(fleet[0]?.operator_name || "");
    }
    if (m === "harvest") setHFieldId(fields[0]?.id || "");
    if (m === "lease") setLFieldId(fields[0]?.id || "");
    setModal(m);
  };

  const logAudit = async (tid: string, action: string) => {
    await supabase.from("audit_logs").insert({ tenant_id: tid, actor_email: userEmail, action });
  };

  const handleSeedDemo = async () => {
    if (!tenantId) return;
    setSeeding(true);
    const { error } = await supabase.rpc("seed_demo_enterprise_data", { p_tenant_id: tenantId });
    setSeeding(false);
    if (error) flash(error.message);
    else {
      flash(uk ? "Стартові дані успішно завантажено!" : "Starter farm dataset loaded!");
      await loadAll(tenantId);
    }
  };

  const handleContourUpload = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const res = parseContourFile(file.name, String(reader.result || ""));
        setFGeojson(res.geojson);
        if (res.areaHa > 0) setFArea(String(res.areaHa));
        flash(`${file.name} OK (${res.areaHa} ha)`);
      } catch (err: unknown) {
        flash(err instanceof Error ? err.message : "Invalid KML/GeoJSON file");
      }
    };
    reader.readAsText(file);
  };

  const handleAddField = async (e: FormEvent) => {
    e.preventDefault();
    if (!tenantId) return;
    const nextArea = Number(fArea) || 0;
    const currentHa = fields.reduce((s, f) => s + Number(f.area_ha || 0), 0);
    const limitHa = Number(activeTenant?.max_hectares || 0);
    if (!isSuperAdmin && limitHa > 0 && currentHa + nextArea > limitHa) {
      flash(
        uk
          ? `Перевищено ліміт тарифу (${limitHa} га). Зверніться до адміністратора платформи.`
          : `Plan hectare limit (${limitHa} ha) exceeded. Contact platform admin.`
      );
      return;
    }

    const { error } = await supabase.from("fields").insert({
      tenant_id: tenantId,
      code: "F-" + Math.floor(100 + Math.random() * 900),
      name: fName.trim() || "New Field",
      crop: fCrop,
      hybrid: fHybrid.trim() || null,
      area_ha: nextArea,
      geojson: fGeojson,
    });
    if (error) {
      flash(error.message);
      return;
    }
    await logAudit(tenantId, `Added field: ${fName} (${nextArea} ha)`);
    setFName("");
    setFHybrid("");
    setFGeojson(null);
    setModal(null);
    await loadAll(tenantId);
  };

  const handleDeleteField = async (id: string) => {
    if (!tenantId) return;
    await supabase.from("fields").delete().eq("id", id).eq("tenant_id", tenantId);
    await logAudit(tenantId, `Deleted field ${id}`);
    setSelectedFieldId(null);
    await loadAll(tenantId);
  };

  const handleAddLease = async (e: FormEvent) => {
    e.preventDefault();
    if (!tenantId) return;
    await supabase.from("land_leases").insert({
      tenant_id: tenantId,
      field_id: lFieldId || null,
      cadastral_number: lCadastre.trim(),
      owner_name: lOwner.trim(),
      area_ha: Number(lArea) || 0,
      annual_rent_usd: Number(lRent) || 0,
      expires_at: lExpires,
      payment_status: "Pending",
    });
    await logAudit(tenantId, `Added land lease ${lCadastre} (${lOwner})`);
    setLCadastre("");
    setLOwner("");
    setModal(null);
    await loadAll(tenantId);
  };

  const handleMarkLeasePaid = async (id: string) => {
    if (!tenantId) return;
    await supabase.from("land_leases").update({ payment_status: "Paid" }).eq("id", id).eq("tenant_id", tenantId);
    await logAudit(tenantId, `Marked lease ${id} as Paid`);
    await loadAll(tenantId);
  };

  const handleAddOp = async (e: FormEvent) => {
    e.preventDefault();
    if (!tenantId || !opFieldId) return;
    const { error } = await supabase.from("operations").insert({
      tenant_id: tenantId,
      field_id: opFieldId,
      inventory_item_id: opItemId || null,
      fleet_unit_id: opFleetId || null,
      op_type: opType,
      title: opTitle.trim() || opType,
      planned_rate_ha: Number(opRateHa) || 0,
      material_qty: Number(opQty) || 0,
      fuel_liters: Number(opFuel) || 0,
      work_cost_usd: Number(opWorkCost) || 0,
      labor_cost_usd: Number(opLaborCost) || 0,
      operator_name: opOperator.trim() || null,
      status: opStatus,
    });
    if (error) {
      flash(error.message);
      return;
    }
    await logAudit(tenantId, `Recorded operation: ${opTitle} (${opStatus})`);
    setOpTitle("");
    setModal(null);
    await loadAll(tenantId);
  };

  const handleCompleteOp = async (id: string) => {
    if (!tenantId) return;
    await supabase.from("operations").update({ status: "Done" }).eq("id", id).eq("tenant_id", tenantId);
    await logAudit(tenantId, `Completed planned operation ${id} (stock deducted)`);
    await loadAll(tenantId);
  };

  const handleAddInv = async (e: FormEvent) => {
    e.preventDefault();
    if (!tenantId || !invName.trim()) return;
    await supabase.from("inventory_items").insert({
      tenant_id: tenantId,
      category: invCat,
      name: invName.trim(),
      qty: Number(invQty) || 0,
      min_qty: Number(invMinQty) || 50,
      unit: invUnit.trim() || "л",
      unit_price_usd: Number(invPrice) || 0,
    });
    await logAudit(tenantId, `Added warehouse item: ${invName} (${invQty} ${invUnit})`);
    setInvName("");
    setModal(null);
    await loadAll(tenantId);
  };

  const handleTopUpStock = async (item: InventoryRecord) => {
    if (!tenantId) return;
    const addStr = window.prompt(uk ? `Скільки додати (${item.name}, ${item.unit})?` : `Restock quantity (${item.name}, ${item.unit}):`, "500");
    const addQty = Number(addStr);
    if (!addStr || Number.isNaN(addQty) || addQty <= 0) return;
    await supabase
      .from("inventory_items")
      .update({ qty: Number(item.qty) + addQty, updated_at: new Date().toISOString() })
      .eq("id", item.id)
      .eq("tenant_id", tenantId);
    await logAudit(tenantId, `Restocked ${item.name}: +${addQty} ${item.unit}`);
    await loadAll(tenantId);
  };

  const handleAddHarvest = async (e: FormEvent) => {
    e.preventDefault();
    if (!tenantId || !hFieldId) return;
    await supabase.from("harvest_logs").insert({
      tenant_id: tenantId,
      field_id: hFieldId,
      ttn_number: hTtn.trim() || "TTN-" + Date.now().toString().slice(-4),
      truck_plate: hTruck.trim() || null,
      gross_kg: Number(hGross) || 0,
      tare_kg: Number(hTare) || 0,
      moisture_pct: Number(hMoist) || 14,
      base_moisture_pct: Number(hBaseMoist) || 14,
      impurity_pct: Number(hImpur) || 2,
      base_impurity_pct: Number(hBaseImpur) || 2,
      price_per_ton_usd: Number(hPrice) || 0,
      buyer_name: hBuyer.trim() || null,
    });
    await logAudit(tenantId, `Logged weighbridge ticket ${hTtn}`);
    setHTtn("");
    setModal(null);
    await loadAll(tenantId);
  };

  const handleAddOverhead = async (e: FormEvent) => {
    e.preventDefault();
    if (!tenantId || !ohDesc.trim()) return;
    await supabase.from("overhead_expenses").insert({
      tenant_id: tenantId,
      category: ohCat,
      description: ohDesc.trim(),
      amount_usd: Number(ohAmount) || 0,
    });
    await logAudit(tenantId, `Added overhead expense: ${ohDesc} ($${ohAmount})`);
    setOhDesc("");
    setModal(null);
    await loadAll(tenantId);
  };

  const handleAddFleet = async (e: FormEvent) => {
    e.preventDefault();
    if (!tenantId || !flName.trim()) return;
    await supabase.from("fleet_units").insert({
      tenant_id: tenantId,
      name: flName.trim(),
      machine_type: flType,
      external_tracker_id: flTracker.trim() || null,
      operator_name: flDriver.trim() || null,
      fuel_norm_l_ha: Number(flNorm) || 12,
    });
    await logAudit(tenantId, `Added fleet machine: ${flName}`);
    setFlName("");
    setFlTracker("");
    setFlDriver("");
    setModal(null);
    await loadAll(tenantId);
  };

  const handleAddScouting = async (
    fieldId: string,
    severity: "OK" | "Warning" | "Critical",
    note: string,
    lat: number | null,
    lng: number | null
  ) => {
    if (!tenantId) return;
    if (!navigator.onLine) {
      const existing: OfflineNote[] = JSON.parse(window.localStorage.getItem(OFFLINE_KEY) || "[]");
      existing.push({ field_id: fieldId, severity, note, lat, lng });
      window.localStorage.setItem(OFFLINE_KEY, JSON.stringify(existing));
      setOfflineCount(existing.length);
      flash(uk ? "Збережено офлайн — синхронізуйте при появі інтернету" : "Saved offline — sync when back online");
      return;
    }
    await supabase.from("scouting_notes").insert({ tenant_id: tenantId, field_id: fieldId, severity, note, lat, lng });
    flash(uk ? "Запис скаутингу збережено" : "Scouting note saved");
    await loadAll(tenantId);
  };

  const handleSyncOfflineQueue = async () => {
    if (!tenantId) return;
    const raw = window.localStorage.getItem(OFFLINE_KEY);
    if (!raw) return;
    const queue = JSON.parse(raw) as OfflineNote[];
    for (const item of queue) {
      await supabase.from("scouting_notes").insert({ tenant_id: tenantId, ...item });
    }
    window.localStorage.removeItem(OFFLINE_KEY);
    setOfflineCount(0);
    flash(uk ? "Офлайн-записи синхронізовано!" : "Offline notes synced!");
    await loadAll(tenantId);
  };

  const handleInviteMember = async (email: string, role: AgroRole): Promise<string | null> => {
    if (!tenantId) return "No enterprise";
    const { error } = await supabase.rpc("invite_tenant_member", {
      p_tenant_id: tenantId,
      p_email: email,
      p_role: role,
    });
    if (error) return error.message;
    await loadAll(tenantId);
    return null;
  };

  const handleSignOut = async () => {
    await supabase.auth.signOut();
    router.push("/login");
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-obsidian text-volt flex items-center justify-center font-mono text-sm">
        Initializing LAN Enterprise Agro-OS...
      </div>
    );
  }

  // No Enterprise Assigned (or Suspended) — Regular users CANNOT self-create!
  if (!tenantId) {
    return (
      <div className="min-h-screen bg-obsidian text-bone flex items-center justify-center p-4">
        <div className="w-full max-w-md p-7 rounded-2xl bg-surface border border-white/10 space-y-4 text-center">
          <div className="w-10 h-10 mx-auto rounded-xl bg-volt text-obsidian font-extrabold flex items-center justify-center">L</div>
          {isSuperAdmin ? (
            <>
              <h1 className="text-xl font-bold">{uk ? "Підприємств ще не створено" : "No Enterprises Provisioned Yet"}</h1>
              <p className="text-xs text-muted">
                {uk
                  ? "Перейдіть у Супер-адмін панель, щоб створити перше підприємство, налаштувати модулі та видати доступи."
                  : "Open the Super Admin Console to provision your first enterprise, configure modules, and issue logins."}
              </p>
              <Link
                href="/admin"
                className="inline-block w-full py-3 rounded-xl bg-volt text-obsidian font-semibold text-sm hover:brightness-110 transition"
              >
                🛡️ {uk ? "Відкрити Супер-адмін панель (/admin)" : "Open Super Admin Console (/admin)"}
              </Link>
            </>
          ) : (
            <>
              <h1 className="text-xl font-bold">{uk ? "Очікування активації доступу" : "Awaiting Administrator Activation"}</h1>
              <p className="text-xs text-muted leading-relaxed">
                {uk
                  ? "Ваш акаунт ще не прив'язаний до активного підприємства або доступ тимчасово призупинено. Зверніться до адміністратора платформи ЛАН."
                  : "Your account is not assigned to an active enterprise or access is currently suspended. Please contact the LAN platform administrator."}
              </p>
              <div className="text-xs font-mono text-volt">{userEmail}</div>
            </>
          )}
          <button type="button" onClick={handleSignOut} className="w-full py-2.5 rounded-xl border border-white/15 text-xs text-muted hover:text-bone">
            {t("logout")}
          </button>
        </div>
      </div>
    );
  }

  const sidebarItems: [WorkspaceTab, string, boolean][] = [
    ["dashboard", t("tab_dash"), true],
    ["fields", t("tab_fields"), enabledMods.fields !== false],
    ["operations", t("tab_ops"), enabledMods.operations !== false],
    ["harvest", t("tab_harvest"), enabledMods.harvest !== false],
    ["fleet", t("tab_fleet"), enabledMods.fleet !== false],
    ["sync", t("tab_sync"), enabledMods.sync !== false],
  ];

  return (
    <div className="min-h-screen bg-obsidian text-bone flex flex-col">
      {/* Top Bar */}
      <header className="h-16 border-b border-white/10 bg-surface px-4 lg:px-6 flex items-center justify-between sticky top-0 z-30">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-volt text-obsidian font-extrabold flex items-center justify-center">L</div>
          {tenants.length > 1 ? (
            <select
              value={tenantId}
              onChange={(e) => {
                setTenantId(e.target.value);
                setSelectedFieldId(null);
                setTab("dashboard");
                loadAll(e.target.value);
              }}
              className="rounded-lg bg-obsidian border border-white/15 px-3 py-1.5 text-xs font-mono"
            >
              {tenants.map((tn) => (
                <option key={tn.id} value={tn.id}>
                  {tn.name} {tn.is_active === false ? "(SUSPENDED)" : ""}
                </option>
              ))}
            </select>
          ) : (
            <span className="font-semibold text-sm">{activeTenant?.name}</span>
          )}

          {isSuperAdmin && (
            <Link
              href="/admin"
              className="px-3 py-1.5 rounded-lg bg-volt/15 border border-volt/40 text-xs font-mono text-volt hover:bg-volt/25 transition"
            >
              🛡️ {uk ? "Супер-адмінка" : "Super Admin"}
            </Link>
          )}
        </div>

        <div className="flex items-center gap-3">
          <span className="hidden md:inline text-xs font-mono text-muted">{userEmail}</span>
          <div className="flex rounded-lg border border-white/10 p-0.5 bg-obsidian text-xs font-mono">
            <button type="button" onClick={() => setLang("uk")} className={`px-2 py-1 rounded ${lang === "uk" ? "bg-volt text-obsidian font-bold" : "text-muted"}`}>UA</button>
            <button type="button" onClick={() => setLang("en")} className={`px-2 py-1 rounded ${lang === "en" ? "bg-volt text-obsidian font-bold" : "text-muted"}`}>EN</button>
          </div>
          <button type="button" onClick={handleSignOut} className="px-3 py-1.5 rounded-lg border border-white/15 text-xs text-muted hover:text-bone">
            {t("logout")}
          </button>
        </div>
      </header>

      {statusBanner && (
        <div className="bg-volt text-obsidian text-xs font-mono font-semibold text-center py-2 px-4">
          {statusBanner}
        </div>
      )}

      <div className="flex-1 flex flex-col lg:flex-row">
        {/* Sidebar (respects Super Admin module configuration) */}
        <aside className="lg:w-64 border-b lg:border-b-0 lg:border-r border-white/10 bg-surface/40 p-3 flex lg:flex-col gap-1.5 overflow-x-auto">
          {sidebarItems
            .filter(([, , enabled]) => enabled)
            .map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setTab(id)}
                className={`text-left px-3.5 py-2.5 rounded-xl text-sm whitespace-nowrap transition ${
                  tab === id ? "bg-volt text-obsidian font-semibold" : "text-muted hover:bg-surface2 hover:text-bone"
                }`}
              >
                {label}
              </button>
            ))}
        </aside>

        {/* Main Content */}
        <main className="flex-1 p-5 lg:p-8 max-w-[1400px] w-full">
          {tab === "dashboard" && (
            <DashboardTab
              lang={lang}
              fields={fields}
              inventory={inventory}
              operations={operations}
              leases={leases}
              overheads={overheads}
              harvests={harvests}
              onOpenModal={openModalSmart}
              onSeedDemo={handleSeedDemo}
              seeding={seeding}
            />
          )}
          {tab === "fields" && (
            <FieldsLeasesTab
              lang={lang}
              fields={fields}
              selectedFieldId={selectedFieldId}
              onSelectField={setSelectedFieldId}
              leases={leases}
              operations={operations}
              notes={notes}
              onOpenModal={openModalSmart}
              onDeleteField={handleDeleteField}
              onMarkLeasePaid={handleMarkLeasePaid}
            />
          )}
          {tab === "operations" && (
            <OperationsStockTab
              lang={lang}
              operations={operations}
              inventory={inventory}
              onOpenModal={openModalSmart}
              onCompleteOp={handleCompleteOp}
              onTopUpStock={handleTopUpStock}
            />
          )}
          {tab === "harvest" && (
            <HarvestFinanceTab
              lang={lang}
              harvests={harvests}
              overheads={overheads}
              onOpenModal={openModalSmart}
            />
          )}
          {tab === "fleet" && (
            <FleetPayrollTab
              lang={lang}
              fleet={fleet}
              operations={operations}
              onOpenModal={openModalSmart}
            />
          )}
          {tab === "sync" && (
            <SyncMobileTeamTab
              lang={lang}
              tenantId={tenantId}
              fields={fields}
              notes={notes}
              syncLogs={syncLogs}
              members={members}
              auditLogs={auditLogs}
              offlineQueueCount={offlineCount}
              onAddScouting={handleAddScouting}
              onSyncOfflineQueue={handleSyncOfflineQueue}
              onInviteMember={handleInviteMember}
            />
          )}
        </main>
      </div>

      {/* ================= MODALS ================= */}
      {modal === "field" && (
        <div className="fixed inset-0 bg-black/75 flex items-center justify-center p-4 z-50">
          <form onSubmit={handleAddField} className="w-full max-w-md p-6 rounded-2xl bg-surface border border-white/10 space-y-3">
            <h3 className="font-bold text-lg">{uk ? "Нове поле" : "Add New Field"}</h3>
            <input required value={fName} onChange={(e) => setFName(e.target.value)} placeholder={uk ? "Назва поля" : "Field Name"} className="w-full rounded-xl bg-obsidian border border-white/15 px-3 py-2 text-sm" />
            <div className="grid grid-cols-2 gap-2">
              <select value={fCrop} onChange={(e) => setFCrop(e.target.value)} className="rounded-xl bg-obsidian border border-white/15 px-3 py-2 text-sm">
                <option value="Corn">Corn / Кукурудза</option>
                <option value="Wheat">Wheat / Пшениця</option>
                <option value="Sunflower">Sunflower / Соняшник</option>
                <option value="Soy">Soy / Соя</option>
                <option value="Rapeseed">Rapeseed / Ріпак</option>
              </select>
              <input type="number" step="0.01" value={fArea} onChange={(e) => setFArea(e.target.value)} placeholder="Area (ha)" className="rounded-xl bg-obsidian border border-white/15 px-3 py-2 text-sm" />
            </div>
            <input value={fHybrid} onChange={(e) => setFHybrid(e.target.value)} placeholder={uk ? "Гібрид / Сорт (необов'язково)" : "Hybrid / Variety (optional)"} className="w-full rounded-xl bg-obsidian border border-white/15 px-3 py-2 text-sm" />
            <div className="text-xs text-muted">
              {uk ? "Контур поля (.kml або .geojson — площа порахується автоматично):" : "Field contour (.kml or .geojson — area calculates automatically):"}
              <input type="file" accept=".kml,.geojson,.json" onChange={handleContourUpload} className="mt-1 block w-full text-xs" />
            </div>
            <div className="flex gap-2 pt-2">
              <button type="button" onClick={() => setModal(null)} className="flex-1 py-2.5 rounded-xl border border-white/15 text-xs">{t("cancel")}</button>
              <button className="flex-1 py-2.5 rounded-xl bg-volt text-obsidian font-semibold text-xs">{t("save")}</button>
            </div>
          </form>
        </div>
      )}

      {modal === "lease" && (
        <div className="fixed inset-0 bg-black/75 flex items-center justify-center p-4 z-50">
          <form onSubmit={handleAddLease} className="w-full max-w-md p-6 rounded-2xl bg-surface border border-white/10 space-y-3">
            <h3 className="font-bold text-lg">{uk ? "Новий договір оренди (Пай)" : "Add Land Lease"}</h3>
            <input required value={lCadastre} onChange={(e) => setLCadastre(e.target.value)} placeholder="0520681400:02:001:0142" className="w-full rounded-xl bg-obsidian border border-white/15 px-3 py-2 text-sm" />
            <input required value={lOwner} onChange={(e) => setLOwner(e.target.value)} placeholder={uk ? "ПІБ пайовика" : "Landowner Full Name"} className="w-full rounded-xl bg-obsidian border border-white/15 px-3 py-2 text-sm" />
            <select value={lFieldId} onChange={(e) => setLFieldId(e.target.value)} className="w-full rounded-xl bg-obsidian border border-white/15 px-3 py-2 text-sm">
              <option value="">{uk ? "Без прив'язки до поля" : "Unassigned"}</option>
              {fields.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
            </select>
            <div className="grid grid-cols-3 gap-2">
              <input type="number" step="0.01" value={lArea} onChange={(e) => setLArea(e.target.value)} placeholder="ha" className="rounded-xl bg-obsidian border border-white/15 px-3 py-2 text-sm" />
              <input type="number" value={lRent} onChange={(e) => setLRent(e.target.value)} placeholder="$/yr" className="rounded-xl bg-obsidian border border-white/15 px-3 py-2 text-sm" />
              <input type="date" value={lExpires} onChange={(e) => setLExpires(e.target.value)} className="rounded-xl bg-obsidian border border-white/15 px-2 py-2 text-xs" />
            </div>
            <div className="flex gap-2 pt-2">
              <button type="button" onClick={() => setModal(null)} className="flex-1 py-2.5 rounded-xl border border-white/15 text-xs">{t("cancel")}</button>
              <button className="flex-1 py-2.5 rounded-xl bg-volt text-obsidian font-semibold text-xs">{t("save")}</button>
            </div>
          </form>
        </div>
      )}

      {modal === "op" && (
        <div className="fixed inset-0 bg-black/75 flex items-center justify-center p-4 z-50">
          <form onSubmit={handleAddOp} className="w-full max-w-md p-6 rounded-2xl bg-surface border border-white/10 space-y-2.5 max-h-[90vh] overflow-y-auto">
            <h3 className="font-bold text-lg">{uk ? "Нова агрооперація" : "New Agro-Operation"}</h3>
            <input required value={opTitle} onChange={(e) => setOpTitle(e.target.value)} placeholder={uk ? "Назва (Підживлення, Посів...)" : "Title"} className="w-full rounded-xl bg-obsidian border border-white/15 px-3 py-2 text-sm" />
            <div className="grid grid-cols-2 gap-2">
              <select value={opType} onChange={(e) => setOpType(e.target.value)} className="rounded-xl bg-obsidian border border-white/15 px-3 py-2 text-xs">
                <option value="Tillage">Tillage / Обробіток</option>
                <option value="Seeding">Seeding / Посів</option>
                <option value="Fertilizing">Fertilizing / Добрива</option>
                <option value="Spraying">Spraying / Обприскування</option>
                <option value="Harvesting">Harvesting / Збирання</option>
              </select>
              <select value={opStatus} onChange={(e) => setOpStatus(e.target.value as "Done" | "Planned")} className="rounded-xl bg-obsidian border border-white/15 px-3 py-2 text-xs">
                <option value="Done">Done ({uk ? "Списати зараз" : "Deduct Now"})</option>
                <option value="Planned">Planned ({uk ? "У план" : "Plan Only"})</option>
              </select>
            </div>
            <select value={opFieldId} onChange={(e) => setOpFieldId(e.target.value)} className="w-full rounded-xl bg-obsidian border border-white/15 px-3 py-2 text-sm">
              {fields.map((f) => <option key={f.id} value={f.id}>{f.name} ({f.area_ha} ha)</option>)}
            </select>
            <select value={opItemId} onChange={(e) => setOpItemId(e.target.value)} className="w-full rounded-xl bg-obsidian border border-white/15 px-3 py-2 text-sm">
              <option value="">{uk ? "Без списання ТМЦ" : "No material"}</option>
              {inventory.map((i) => <option key={i.id} value={i.id}>{i.name} ({i.qty} {i.unit})</option>)}
            </select>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="text-[10px] font-mono text-muted">{uk ? "НОРМА НА 1 ГА (ПЛАН)" : "PLANNED RATE / HA"}</label>
                <input type="number" step="0.01" value={opRateHa} onChange={(e) => setOpRateHa(e.target.value)} className="rounded-xl bg-obsidian border border-white/15 px-3 py-1.5 text-sm" />
              </div>
              <div>
                <label className="text-[10px] font-mono text-muted">{uk ? "ФАКТ СПИСАННЯ (ВСЬОГО)" : "ACTUAL QTY TOTAL"}</label>
                <input type="number" step="0.01" value={opQty} onChange={(e) => setOpQty(e.target.value)} className="rounded-xl bg-obsidian border border-white/15 px-3 py-1.5 text-sm" />
              </div>
            </div>
            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="text-[10px] font-mono text-muted">FUEL (L)</label>
                <input type="number" value={opFuel} onChange={(e) => setOpFuel(e.target.value)} className="rounded-xl bg-obsidian border border-white/15 px-2.5 py-1.5 text-sm" />
              </div>
              <div>
                <label className="text-[10px] font-mono text-muted">WORK ($)</label>
                <input type="number" value={opWorkCost} onChange={(e) => setOpWorkCost(e.target.value)} className="rounded-xl bg-obsidian border border-white/15 px-2.5 py-1.5 text-sm" />
              </div>
              <div>
                <label className="text-[10px] font-mono text-muted">LABOR ($)</label>
                <input type="number" value={opLaborCost} onChange={(e) => setOpLaborCost(e.target.value)} className="rounded-xl bg-obsidian border border-white/15 px-2.5 py-1.5 text-sm" />
              </div>
            </div>
            <input value={opOperator} onChange={(e) => setOpOperator(e.target.value)} placeholder={uk ? "Механізатор" : "Operator Name"} className="w-full rounded-xl bg-obsidian border border-white/15 px-3 py-2 text-sm" />
            <div className="flex gap-2 pt-2">
              <button type="button" onClick={() => setModal(null)} className="flex-1 py-2.5 rounded-xl border border-white/15 text-xs">{t("cancel")}</button>
              <button className="flex-1 py-2.5 rounded-xl bg-volt text-obsidian font-semibold text-xs">{t("save")}</button>
            </div>
          </form>
        </div>
      )}

      {modal === "inv" && (
        <div className="fixed inset-0 bg-black/75 flex items-center justify-center p-4 z-50">
          <form onSubmit={handleAddInv} className="w-full max-w-md p-6 rounded-2xl bg-surface border border-white/10 space-y-3">
            <h3 className="font-bold text-lg">{uk ? "Нова позиція на склад" : "Add Warehouse Item"}</h3>
            <select value={invCat} onChange={(e) => setInvCat(e.target.value)} className="w-full rounded-xl bg-obsidian border border-white/15 px-3 py-2 text-sm">
              <option value="Seeds">Seeds / Насіння</option>
              <option value="Fertilizer">Fertilizer / Добрива</option>
              <option value="CPP">CPP / ЗЗР</option>
              <option value="Fuel">Fuel / ПММ</option>
              <option value="Parts">Parts / Запчастини</option>
            </select>
            <input required value={invName} onChange={(e) => setInvName(e.target.value)} placeholder={uk ? "Назва ТМЦ" : "Material Name"} className="w-full rounded-xl bg-obsidian border border-white/15 px-3 py-2 text-sm" />
            <div className="grid grid-cols-2 gap-2">
              <input type="number" value={invQty} onChange={(e) => setInvQty(e.target.value)} placeholder="Qty" className="rounded-xl bg-obsidian border border-white/15 px-3 py-2 text-sm" />
              <input type="number" value={invMinQty} onChange={(e) => setInvMinQty(e.target.value)} placeholder="Min Alert Qty" className="rounded-xl bg-obsidian border border-white/15 px-3 py-2 text-sm" />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <input value={invUnit} onChange={(e) => setInvUnit(e.target.value)} placeholder="Unit (л, кг, п.о.)" className="rounded-xl bg-obsidian border border-white/15 px-3 py-2 text-sm" />
              <input type="number" step="0.01" value={invPrice} onChange={(e) => setInvPrice(e.target.value)} placeholder="Price ($)" className="rounded-xl bg-obsidian border border-white/15 px-3 py-2 text-sm" />
            </div>
            <div className="flex gap-2 pt-2">
              <button type="button" onClick={() => setModal(null)} className="flex-1 py-2.5 rounded-xl border border-white/15 text-xs">{t("cancel")}</button>
              <button className="flex-1 py-2.5 rounded-xl bg-volt text-obsidian font-semibold text-xs">{t("save")}</button>
            </div>
          </form>
        </div>
      )}

      {modal === "harvest" && (
        <div className="fixed inset-0 bg-black/75 flex items-center justify-center p-4 z-50">
          <form onSubmit={handleAddHarvest} className="w-full max-w-md p-6 rounded-2xl bg-surface border border-white/10 space-y-2.5">
            <h3 className="font-bold text-lg">{uk ? "Нове зважування (Вагова ТТН)" : "Log Weighbridge Ticket"}</h3>
            <select value={hFieldId} onChange={(e) => setHFieldId(e.target.value)} className="w-full rounded-xl bg-obsidian border border-white/15 px-3 py-2 text-sm">
              {fields.map((f) => <option key={f.id} value={f.id}>{f.name} ({f.crop})</option>)}
            </select>
            <div className="grid grid-cols-2 gap-2">
              <input required value={hTtn} onChange={(e) => setHTtn(e.target.value)} placeholder="ТТН-2026-0991" className="rounded-xl bg-obsidian border border-white/15 px-3 py-2 text-sm" />
              <input value={hTruck} onChange={(e) => setHTruck(e.target.value)} placeholder="AB 1234 CK" className="rounded-xl bg-obsidian border border-white/15 px-3 py-2 text-sm" />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <input type="number" value={hGross} onChange={(e) => setHGross(e.target.value)} placeholder="Gross (kg)" className="rounded-xl bg-obsidian border border-white/15 px-3 py-2 text-sm" />
              <input type="number" value={hTare} onChange={(e) => setHTare(e.target.value)} placeholder="Tare (kg)" className="rounded-xl bg-obsidian border border-white/15 px-3 py-2 text-sm" />
            </div>
            <div className="grid grid-cols-4 gap-2 text-xs">
              <div><label className="text-[10px] text-muted">Moist%</label><input type="number" step="0.1" value={hMoist} onChange={(e) => setHMoist(e.target.value)} className="rounded-xl bg-obsidian border border-white/15 px-2 py-1.5" /></div>
              <div><label className="text-[10px] text-muted">BaseM%</label><input type="number" step="0.1" value={hBaseMoist} onChange={(e) => setHBaseMoist(e.target.value)} className="rounded-xl bg-obsidian border border-white/15 px-2 py-1.5" /></div>
              <div><label className="text-[10px] text-muted">Impur%</label><input type="number" step="0.1" value={hImpur} onChange={(e) => setHImpur(e.target.value)} className="rounded-xl bg-obsidian border border-white/15 px-2 py-1.5" /></div>
              <div><label className="text-[10px] text-muted">BaseI%</label><input type="number" step="0.1" value={hBaseImpur} onChange={(e) => setHBaseImpur(e.target.value)} className="rounded-xl bg-obsidian border border-white/15 px-2 py-1.5" /></div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <input type="number" value={hPrice} onChange={(e) => setHPrice(e.target.value)} placeholder="Price ($/ton)" className="rounded-xl bg-obsidian border border-white/15 px-3 py-2 text-sm" />
              <input value={hBuyer} onChange={(e) => setHBuyer(e.target.value)} placeholder={uk ? "Покупець / Елеватор" : "Buyer / Elevator"} className="rounded-xl bg-obsidian border border-white/15 px-3 py-2 text-sm" />
            </div>
            <div className="flex gap-2 pt-2">
              <button type="button" onClick={() => setModal(null)} className="flex-1 py-2.5 rounded-xl border border-white/15 text-xs">{t("cancel")}</button>
              <button className="flex-1 py-2.5 rounded-xl bg-volt text-obsidian font-semibold text-xs">{t("save")}</button>
            </div>
          </form>
        </div>
      )}

      {modal === "overhead" && (
        <div className="fixed inset-0 bg-black/75 flex items-center justify-center p-4 z-50">
          <form onSubmit={handleAddOverhead} className="w-full max-w-md p-6 rounded-2xl bg-surface border border-white/10 space-y-3">
            <h3 className="font-bold text-lg">{uk ? "Нова непряма витрата" : "Add Overhead Expense"}</h3>
            <select value={ohCat} onChange={(e) => setOhCat(e.target.value)} className="w-full rounded-xl bg-obsidian border border-white/15 px-3 py-2 text-sm">
              <option value="Land Rent">Land Rent / Оренда паїв</option>
              <option value="Maintenance">Maintenance / Ремонти</option>
              <option value="Admin">Admin & Taxes / Офіс та податки</option>
              <option value="Logistics">Logistics / Логістика</option>
            </select>
            <input required value={ohDesc} onChange={(e) => setOhDesc(e.target.value)} placeholder={uk ? "Опис витрати" : "Description"} className="w-full rounded-xl bg-obsidian border border-white/15 px-3 py-2 text-sm" />
            <input type="number" value={ohAmount} onChange={(e) => setOhAmount(e.target.value)} placeholder="Amount ($)" className="w-full rounded-xl bg-obsidian border border-white/15 px-3 py-2 text-sm" />
            <div className="flex gap-2 pt-2">
              <button type="button" onClick={() => setModal(null)} className="flex-1 py-2.5 rounded-xl border border-white/15 text-xs">{t("cancel")}</button>
              <button className="flex-1 py-2.5 rounded-xl bg-volt text-obsidian font-semibold text-xs">{t("save")}</button>
            </div>
          </form>
        </div>
      )}

      {modal === "fleet" && (
        <div className="fixed inset-0 bg-black/75 flex items-center justify-center p-4 z-50">
          <form onSubmit={handleAddFleet} className="w-full max-w-md p-6 rounded-2xl bg-surface border border-white/10 space-y-3">
            <h3 className="font-bold text-lg">{uk ? "Додати одиницю техніки" : "Add Fleet Unit"}</h3>
            <input required value={flName} onChange={(e) => setFlName(e.target.value)} placeholder="John Deere 8R 340" className="w-full rounded-xl bg-obsidian border border-white/15 px-3 py-2 text-sm" />
            <div className="grid grid-cols-2 gap-2">
              <select value={flType} onChange={(e) => setFlType(e.target.value)} className="rounded-xl bg-obsidian border border-white/15 px-3 py-2 text-sm">
                <option value="Tractor">Tractor</option>
                <option value="Harvester">Harvester</option>
                <option value="Sprayer">Sprayer</option>
                <option value="Truck">Truck</option>
              </select>
              <input type="number" step="0.1" value={flNorm} onChange={(e) => setFlNorm(e.target.value)} placeholder="L/ha norm" className="rounded-xl bg-obsidian border border-white/15 px-3 py-2 text-sm" />
            </div>
            <input value={flTracker} onChange={(e) => setFlTracker(e.target.value)} placeholder="GPS Tracker ID (e.g. TRK-001)" className="w-full rounded-xl bg-obsidian border border-white/15 px-3 py-2 text-sm" />
            <input value={flDriver} onChange={(e) => setFlDriver(e.target.value)} placeholder={uk ? "Механізатор" : "Operator Name"} className="w-full rounded-xl bg-obsidian border border-white/15 px-3 py-2 text-sm" />
            <div className="flex gap-2 pt-2">
              <button type="button" onClick={() => setModal(null)} className="flex-1 py-2.5 rounded-xl border border-white/15 text-xs">{t("cancel")}</button>
              <button className="flex-1 py-2.5 rounded-xl bg-volt text-obsidian font-semibold text-xs">{t("save")}</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

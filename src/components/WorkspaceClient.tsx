"use client";

import { useEffect, useState, useCallback, useMemo, type FormEvent, type ChangeEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { useLang } from "@/components/LanguageProvider";
import { useTheme } from "@/components/ThemeProvider";
import { parseContourFile } from "@/lib/geo";
import { CROP_TECH_CARDS } from "@/lib/techCards";
import DashboardTab from "@/components/DashboardTab";
import FieldsLeasesTab from "@/components/FieldsLeasesTab";
import OperationsStockTab from "@/components/OperationsStockTab";
import HarvestFinanceTab from "@/components/HarvestFinanceTab";
import FleetPayrollTab from "@/components/FleetPayrollTab";
import SyncMobileTeamTab from "@/components/SyncMobileTeamTab";
import HelpSupportDrawer from "@/components/HelpSupportDrawer";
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
  StockReceiptRecord,
  SupportTicketRecord,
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
  const { theme, toggleTheme } = useTheme();
  const router = useRouter();
  const supabase = useMemo(() => createClient(), []);
  const uk = lang === "uk";

  const [loading, setLoading] = useState(true);
  const [seeding, setSeeding] = useState(false);
  const [applyingTechCard, setApplyingTechCard] = useState(false);
  const [saving, setSaving] = useState(false);
  const [modalErr, setModalErr] = useState<string | null>(null);
  const [helpOpen, setHelpOpen] = useState(false);

  const [userEmail, setUserEmail] = useState("");
  const [isSuperAdmin, setIsSuperAdmin] = useState(false);
  const [tenants, setTenants] = useState<TenantRecord[]>([]);
  const [tenantId, setTenantId] = useState<string | null>(null);
  const [tab, setTab] = useState<WorkspaceTab>("dashboard");
  const [modal, setModal] = useState<string | null>(null);
  const [statusBanner, setStatusBanner] = useState<string | null>(null);
  const [drawMode, setDrawMode] = useState(false);

  // Domain Data
  const [fields, setFields] = useState<FieldRecord[]>([]);
  const [selectedFieldId, setSelectedFieldId] = useState<string | null>(null);
  const [leases, setLeases] = useState<LandLeaseRecord[]>([]);
  const [inventory, setInventory] = useState<InventoryRecord[]>([]);
  const [receipts, setReceipts] = useState<StockReceiptRecord[]>([]);
  const [operations, setOperations] = useState<OperationRecord[]>([]);
  const [harvests, setHarvests] = useState<HarvestRecord[]>([]);
  const [overheads, setOverheads] = useState<OverheadRecord[]>([]);
  const [fleet, setFleet] = useState<FleetRecord[]>([]);
  const [notes, setNotes] = useState<ScoutingRecord[]>([]);
  const [syncLogs, setSyncLogs] = useState<SyncLogRecord[]>([]);
  const [members, setMembers] = useState<MemberRecord[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogRecord[]>([]);
  const [tickets, setTickets] = useState<SupportTicketRecord[]>([]);
  const [offlineCount, setOfflineCount] = useState(0);

  // Field form
  const [fName, setFName] = useState("");
  const [fCrop, setFCrop] = useState("Corn");
  const [fHybrid, setFHybrid] = useState("");
  const [fArea, setFArea] = useState("120");
  const [fGeojson, setFGeojson] = useState<Record<string, unknown> | null>(null);

  // Lease form
  const [lCadastre, setLCadastre] = useState("");
  const [lOwner, setLOwner] = useState("");
  const [lFieldId, setLFieldId] = useState("");
  const [lArea, setLArea] = useState("4.0");
  const [lRent, setLRent] = useState("720");
  const [lExpires, setLExpires] = useState("2030-12-31");

  // Stock Receipt form (Existing OR New Item)
  const [recMode, setRecMode] = useState<"existing" | "new">("existing");
  const [recItemId, setRecItemId] = useState("");
  const [recNewName, setRecNewName] = useState("");
  const [recNewSku, setRecNewSku] = useState("");
  const [recNewCat, setRecNewCat] = useState("Fertilizer");
  const [recNewUnit, setRecNewUnit] = useState("л");
  const [recNewMin, setRecNewMin] = useState("100");
  const [recQty, setRecQty] = useState("1000");
  const [recPrice, setRecPrice] = useState("1.5");
  const [recSupplier, setRecSupplier] = useState("");
  const [recInvoice, setRecInvoice] = useState("");
  const [recDate, setRecDate] = useState(() => new Date().toISOString().slice(0, 10));

  // Operation form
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

  // Harvest form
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

  // Overhead form
  const [ohCat, setOhCat] = useState("Land Rent");
  const [ohDesc, setOhDesc] = useState("");
  const [ohAmount, setOhAmount] = useState("5000");

  // Fleet form
  const [flName, setFlName] = useState("");
  const [flType, setFlType] = useState("Tractor");
  const [flTracker, setFlTracker] = useState("");
  const [flDriver, setFlDriver] = useState("");
  const [flNorm, setFlNorm] = useState("14.0");

  const flash = (msg: string) => {
    setStatusBanner(msg);
    setTimeout(() => setStatusBanner(null), 5000);
  };

  const loadAll = useCallback(
    async (tid: string) => {
      const [fR, lR, iR, rR, oR, hR, ohR, flR, nR, sR, mR, aR, tkR] = await Promise.all([
        supabase.from("fields").select("*").eq("tenant_id", tid).order("created_at", { ascending: false }),
        supabase.from("land_leases").select("*, fields(name)").eq("tenant_id", tid).order("expires_at"),
        supabase.from("inventory_items").select("*").eq("tenant_id", tid).order("name"),
        supabase
          .from("stock_receipts")
          .select("*, inventory_items(name, unit, category)")
          .eq("tenant_id", tid)
          .order("created_at", { ascending: false })
          .limit(50),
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
        supabase.from("support_tickets").select("*").eq("tenant_id", tid).order("created_at", { ascending: false }).limit(20),
      ]);

      if (fR.data) {
        const list = fR.data as FieldRecord[];
        setFields(list);
        setSelectedFieldId((prev) => (prev && list.some((x) => x.id === prev) ? prev : list[0]?.id || null));
      }
      if (lR.data) setLeases(lR.data as LandLeaseRecord[]);
      if (iR.data) setInventory(iR.data as InventoryRecord[]);
      if (rR.data) setReceipts(rR.data as StockReceiptRecord[]);
      if (oR.data) setOperations(oR.data as OperationRecord[]);
      if (hR.data) setHarvests(hR.data as HarvestRecord[]);
      if (ohR.data) setOverheads(ohR.data as OverheadRecord[]);
      if (flR.data) setFleet(flR.data as FleetRecord[]);
      if (nR.data) setNotes(nR.data as ScoutingRecord[]);
      if (sR.data) setSyncLogs(sR.data as SyncLogRecord[]);
      if (mR.data) setMembers(mR.data as MemberRecord[]);
      if (aR.data) setAuditLogs(aR.data as AuditLogRecord[]);
      if (tkR.data) setTickets(tkR.data as SupportTicketRecord[]);
    },
    [supabase]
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
      const active = matched ? matched.id : list[0].id;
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
  }, [supabase, router, loadAll]);

  useEffect(() => {
    bootstrap();
  }, [bootstrap]);

  const activeTenant = tenants.find((item) => item.id === tenantId) || null;
  const enabledMods: EnabledModules = activeTenant?.enabled_modules || ALL_MODULES;

  const openModalSmart = (m: string) => {
    setModalErr(null);
    setDrawMode(false);
    if (m === "op") {
      setOpFieldId(fields[0]?.id || "");
      setOpItemId(inventory[0]?.id || "");
      setOpFleetId(fleet[0]?.id || "");
      setOpOperator(fleet[0]?.operator_name || "");
    }
    if (m === "harvest") setHFieldId(fields[0]?.id || "");
    if (m === "lease") setLFieldId(fields[0]?.id || "");
    if (m === "receipt") {
      if (inventory.length > 0) {
        setRecMode("existing");
        setRecItemId(inventory[0].id);
        setRecPrice(String(inventory[0].unit_price_usd || 1));
      } else {
        setRecMode("new");
      }
    }
    setModal(m);
  };

  const openReceiptForItem = (item: InventoryRecord) => {
    setModalErr(null);
    setRecMode("existing");
    setRecItemId(item.id);
    setRecPrice(String(item.unit_price_usd || 1));
    setRecQty("500");
    setModal("receipt");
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
      flash(uk ? "Стартові дані (4 поля, склад, техкарти, вагова) завантажено!" : "Starter farm dataset loaded!");
      await loadAll(tenantId);
    }
  };

  const handleFinishMapDraw = (geojson: Record<string, unknown>, areaHa: number) => {
    setDrawMode(false);
    setFGeojson(geojson);
    setFArea(String(areaHa > 0 ? areaHa : 50));
    setModalErr(null);
    setModal("field");
    flash(uk ? `Контур намальовано (${areaHa} га) — вкажіть назву та культуру` : `Contour sketched (${areaHa} ha) — enter name & crop`);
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
        setModalErr(null);
        flash(`${file.name} OK (${res.areaHa} га)`);
      } catch (err: unknown) {
        setModalErr(err instanceof Error ? err.message : "Invalid KML/GeoJSON file");
      }
    };
    reader.readAsText(file);
  };

  const handleAddField = async (e: FormEvent) => {
    e.preventDefault();
    if (!tenantId) return;
    setSaving(true);
    setModalErr(null);

    const nextArea = Number(fArea) || 0;
    const currentHa = fields.reduce((s, f) => s + Number(f.area_ha || 0), 0);
    const limitHa = Number(activeTenant?.max_hectares || 0);
    if (!isSuperAdmin && limitHa > 0 && currentHa + nextArea > limitHa) {
      setSaving(false);
      setModalErr(
        uk
          ? `Перевищено ліміт тарифу (${limitHa} га). Зверніться до куратора ЛАН через Центр допомоги.`
          : `Plan hectare limit (${limitHa} ha) exceeded. Contact support.`
      );
      return;
    }

    const { error } = await supabase.from("fields").insert({
      tenant_id: tenantId,
      code: "F-" + Math.floor(100 + Math.random() * 900),
      name: fName.trim() || "Нове поле",
      crop: fCrop,
      hybrid: fHybrid.trim() || null,
      area_ha: nextArea,
      geojson: fGeojson,
    });
    setSaving(false);
    if (error) {
      setModalErr(error.message);
      return;
    }
    await logAudit(tenantId, `Added field: ${fName} (${nextArea} ha)`);
    setFName("");
    setFHybrid("");
    setFGeojson(null);
    setModal(null);
    flash(uk ? "Поле успішно додано!" : "Field added!");
    await loadAll(tenantId);
  };

  const handleDeleteField = async (id: string) => {
    if (!tenantId) return;
    const { error } = await supabase.from("fields").delete().eq("id", id).eq("tenant_id", tenantId);
    if (error) {
      flash(error.message);
      return;
    }
    await logAudit(tenantId, `Deleted field ${id}`);
    setSelectedFieldId(null);
    flash(uk ? "Поле видалено" : "Field deleted");
    await loadAll(tenantId);
  };

  const handleApplyTechCard = async (field: FieldRecord) => {
    if (!tenantId) return;
    const steps = CROP_TECH_CARDS[field.crop] || CROP_TECH_CARDS.Corn;
    setApplyingTechCard(true);
    const area = Number(field.area_ha || 0);
    const rows = steps.map((s) => ({
      tenant_id: tenantId,
      field_id: field.id,
      op_type: s.op_type,
      title: uk ? s.title_uk : s.title_en,
      planned_rate_ha: s.planned_rate_ha,
      material_qty: Math.round(s.planned_rate_ha * area * 10) / 10,
      fuel_liters: Math.round(s.fuel_l_ha * area),
      work_cost_usd: Math.round(s.work_usd_ha * area),
      labor_cost_usd: Math.round(s.labor_usd_ha * area),
      status: "Planned",
    }));

    const { error } = await supabase.from("operations").insert(rows);
    setApplyingTechCard(false);
    if (error) {
      flash(error.message);
      return;
    }
    await logAudit(tenantId, `Applied ${field.crop} tech card (${rows.length} planned ops) to ${field.name}`);
    flash(uk ? `Створено ${rows.length} планових операцій по техкарті «${field.crop}»!` : `Applied ${rows.length} planned operations!`);
    await loadAll(tenantId);
  };

  const handleAddLease = async (e: FormEvent) => {
    e.preventDefault();
    if (!tenantId) return;
    setSaving(true);
    setModalErr(null);
    const { error } = await supabase.from("land_leases").insert({
      tenant_id: tenantId,
      field_id: lFieldId || null,
      cadastral_number: lCadastre.trim(),
      owner_name: lOwner.trim(),
      area_ha: Number(lArea) || 0,
      annual_rent_usd: Number(lRent) || 0,
      expires_at: lExpires,
      payment_status: "Pending",
    });
    setSaving(false);
    if (error) {
      setModalErr(error.message);
      return;
    }
    await logAudit(tenantId, `Added land lease ${lCadastre} (${lOwner})`);
    setLCadastre("");
    setLOwner("");
    setModal(null);
    flash(uk ? "Договір оренди збережено!" : "Lease saved!");
    await loadAll(tenantId);
  };

  const handleMarkLeasePaid = async (id: string) => {
    if (!tenantId) return;
    const { error } = await supabase.from("land_leases").update({ payment_status: "Paid" }).eq("id", id).eq("tenant_id", tenantId);
    if (error) {
      flash(error.message);
      return;
    }
    await logAudit(tenantId, `Marked lease ${id} as Paid`);
    await loadAll(tenantId);
  };

  // REAL STOCK-IN RECEIPT HANDLER (Supports existing weighted-average RPC + creating new item with receipt)
  const handleRecordReceipt = async (e: FormEvent) => {
    e.preventDefault();
    if (!tenantId) return;
    setSaving(true);
    setModalErr(null);

    const qty = Number(recQty);
    const price = Number(recPrice);
    if (Number.isNaN(qty) || qty <= 0) {
      setSaving(false);
      setModalErr(uk ? "Кількість приходу має бути більшою за 0" : "Quantity must be greater than 0");
      return;
    }

    let targetItemId = recItemId;

    if (recMode === "new") {
      if (!recNewName.trim()) {
        setSaving(false);
        setModalErr(uk ? "Вкажіть назву нового ТМЦ" : "Enter material name");
        return;
      }
      const { data: created, error: createErr } = await supabase
        .from("inventory_items")
        .insert({
          tenant_id: tenantId,
          sku: recNewSku.trim() || null,
          category: recNewCat,
          name: recNewName.trim(),
          qty: 0,
          min_qty: Number(recNewMin) || 50,
          unit: recNewUnit.trim() || "л",
          unit_price_usd: price || 0,
        })
        .select("id")
        .single();

      if (createErr || !created) {
        setSaving(false);
        setModalErr(createErr?.message || "Failed to create item");
        return;
      }
      targetItemId = created.id;
    }

    if (!targetItemId) {
      setSaving(false);
      setModalErr(uk ? "Оберіть позицію ТМЦ" : "Select an inventory item");
      return;
    }

    // Call atomic weighted-average RPC (with safe fallback if SQL v3 RPC was not run yet)
    const { error: rpcErr } = await supabase.rpc("record_stock_receipt", {
      p_tenant_id: tenantId,
      p_item_id: targetItemId,
      p_qty: qty,
      p_unit_price_usd: price || 0,
      p_supplier: recSupplier.trim() || null,
      p_invoice: recInvoice.trim() || null,
      p_notes: null,
      p_received_at: recDate,
    });

    if (rpcErr) {
      // Fallback update directly if v3 SQL migration hasn't been executed yet
      const existing = inventory.find((x) => x.id === targetItemId);
      const oldQty = Number(existing?.qty || 0);
      const oldPrice = Number(existing?.unit_price_usd || 0);
      const newQty = oldQty + qty;
      const avgPrice = newQty > 0 ? Math.round(((oldQty * oldPrice + qty * (price || 0)) / newQty) * 10000) / 10000 : price || 0;

      const { error: updErr } = await supabase
        .from("inventory_items")
        .update({ qty: newQty, unit_price_usd: avgPrice })
        .eq("id", targetItemId)
        .eq("tenant_id", tenantId);

      if (updErr) {
        setSaving(false);
        setModalErr(updErr.message);
        return;
      }
      await logAudit(tenantId, `Stock receipt: +${qty} @ $${price}`);
    }

    setSaving(false);
    setRecNewName("");
    setRecNewSku("");
    setRecSupplier("");
    setRecInvoice("");
    setModal(null);
    flash(uk ? `Прихід на склад (+${qty}) успішно проведено!` : `Stock receipt (+${qty}) recorded!`);
    await loadAll(tenantId);
  };

  const handleAddOp = async (e: FormEvent) => {
    e.preventDefault();
    if (!tenantId || !opFieldId) {
      setModalErr(uk ? "Спочатку створіть хоча б одне поле" : "Create at least one field first");
      return;
    }
    setSaving(true);
    setModalErr(null);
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
    setSaving(false);
    if (error) {
      setModalErr(error.message);
      return;
    }
    await logAudit(tenantId, `Recorded operation: ${opTitle} (${opStatus})`);
    setOpTitle("");
    setModal(null);
    flash(uk ? "Агрооперацію збережено!" : "Operation saved!");
    await loadAll(tenantId);
  };

  const handleCompleteOp = async (id: string) => {
    if (!tenantId) return;
    const { error } = await supabase.from("operations").update({ status: "Done" }).eq("id", id).eq("tenant_id", tenantId);
    if (error) {
      flash(error.message);
      return;
    }
    await logAudit(tenantId, `Completed planned operation ${id} (stock deducted)`);
    flash(uk ? "Операцію виконано, ТМЦ списано зі складу!" : "Operation completed & stock deducted!");
    await loadAll(tenantId);
  };

  const handleAddHarvest = async (e: FormEvent) => {
    e.preventDefault();
    if (!tenantId || !hFieldId) {
      setModalErr(uk ? "Оберіть поле" : "Select a field");
      return;
    }
    setSaving(true);
    setModalErr(null);
    const { error } = await supabase.from("harvest_logs").insert({
      tenant_id: tenantId,
      field_id: hFieldId,
      ttn_number: hTtn.trim() || "ТТН-" + Date.now().toString().slice(-4),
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
    setSaving(false);
    if (error) {
      setModalErr(error.message);
      return;
    }
    await logAudit(tenantId, `Logged weighbridge ticket ${hTtn}`);
    setHTtn("");
    setModal(null);
    flash(uk ? "Зважування проведено, P&L поля оновлено!" : "Weighbridge ticket saved!");
    await loadAll(tenantId);
  };

  const handleAddOverhead = async (e: FormEvent) => {
    e.preventDefault();
    if (!tenantId || !ohDesc.trim()) return;
    setSaving(true);
    setModalErr(null);
    const { error } = await supabase.from("overhead_expenses").insert({
      tenant_id: tenantId,
      category: ohCat,
      description: ohDesc.trim(),
      amount_usd: Number(ohAmount) || 0,
    });
    setSaving(false);
    if (error) {
      setModalErr(error.message);
      return;
    }
    await logAudit(tenantId, `Added overhead expense: ${ohDesc} ($${ohAmount})`);
    setOhDesc("");
    setModal(null);
    flash(uk ? "Непряму витрату додано!" : "Overhead added!");
    await loadAll(tenantId);
  };

  const handleAddFleet = async (e: FormEvent) => {
    e.preventDefault();
    if (!tenantId || !flName.trim()) return;
    setSaving(true);
    setModalErr(null);
    const { error } = await supabase.from("fleet_units").insert({
      tenant_id: tenantId,
      name: flName.trim(),
      machine_type: flType,
      external_tracker_id: flTracker.trim() || null,
      operator_name: flDriver.trim() || null,
      fuel_norm_l_ha: Number(flNorm) || 12,
    });
    setSaving(false);
    if (error) {
      setModalErr(error.message);
      return;
    }
    await logAudit(tenantId, `Added fleet machine: ${flName}`);
    setFlName("");
    setFlTracker("");
    setFlDriver("");
    setModal(null);
    flash(uk ? "Техніку додано в автопарк!" : "Fleet unit added!");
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
      flash(uk ? "Збережено офлайн — синхронізуйте при появі мережі" : "Saved offline");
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

  const handleSubmitTicket = async (category: string, subject: string, message: string): Promise<string | null> => {
    if (!tenantId) return "No enterprise";
    const { error } = await supabase.from("support_tickets").insert({
      tenant_id: tenantId,
      user_email: userEmail,
      category,
      subject: subject.trim(),
      message: message.trim(),
      status: "Open",
    });
    if (error) return error.message;
    await loadAll(tenantId);
    return null;
  };

  const handleSignOut = async () => {
    await supabase.auth.signOut();
    window.location.href = "/login";
  };

  // Live DSTU Weighbridge preview math
  const liveNetKg = Math.max(0, (Number(hGross) || 0) - (Number(hTare) || 0));
  const mAct = Number(hMoist) || 14;
  const mBase = Number(hBaseMoist) || 14;
  const iAct = Number(hImpur) || 2;
  const iBase = Number(hBaseImpur) || 2;
  const mFactor = mAct > mBase && 100 - mBase > 0 ? (100 - mAct) / (100 - mBase) : 1;
  const iFactor = iAct > iBase && 100 - iBase > 0 ? (100 - iAct) / (100 - iBase) : 1;
  const liveAcctKg = Math.round(liveNetKg * mFactor * iFactor);
  const liveRevUsd = Math.round((liveAcctKg / 1000) * (Number(hPrice) || 0));

  if (loading) {
    return (
      <div className="min-h-screen bg-canvas text-brand flex items-center justify-center font-mono text-sm">
        Завантаження ЛАН OS v3.0...
      </div>
    );
  }

  if (!tenantId) {
    return (
      <div className="min-h-screen bg-canvas text-ink flex items-center justify-center p-4">
        <div className="w-full max-w-md p-8 rounded-2xl bg-card border border-line shadow-soft space-y-4 text-center">
          <div className="w-11 h-11 mx-auto rounded-xl bg-brand text-white font-extrabold flex items-center justify-center text-lg">
            Л
          </div>
          {isSuperAdmin ? (
            <>
              <h1 className="text-xl font-bold">{uk ? "Підприємств ще не створено" : "No Enterprises Provisioned Yet"}</h1>
              <p className="text-xs text-muted leading-relaxed">
                {uk
                  ? "Відкрийте Супер-адмін панель, щоб створити підприємство, налаштувати модулі та видати доступи клієнтам."
                  : "Open the Super Admin Console to provision enterprises and assign logins."}
              </p>
              <Link
                href="/admin"
                className="inline-block w-full py-3 rounded-xl bg-brand text-white font-semibold text-sm hover:bg-brand-dark transition"
              >
                🛡️ {uk ? "Відкрити Супер-адмін панель (/admin)" : "Open Super Admin Console (/admin)"}
              </Link>
            </>
          ) : (
            <>
              <h1 className="text-xl font-bold">{uk ? "Очікування активації доступу" : "Awaiting Administrator Activation"}</h1>
              <p className="text-xs text-muted leading-relaxed">
                {uk
                  ? "Ваш акаунт ще не прив'язаний до активного підприємства або доступ призупинено. Зверніться до адміністратора платформи ЛАН."
                  : "Your account is not linked to an active enterprise. Please contact the LAN platform administrator."}
              </p>
              <div className="text-xs font-mono text-brand font-semibold">{userEmail}</div>
            </>
          )}
          <button
            type="button"
            onClick={handleSignOut}
            className="w-full py-2.5 rounded-xl border border-line text-xs text-muted hover:text-ink"
          >
            {t("logout")}
          </button>
        </div>
      </div>
    );
  }

  const sidebarItems: [WorkspaceTab, string, string, boolean][] = [
    ["dashboard", "📊", t("tab_dash"), true],
    ["fields", "🗺️", t("tab_fields"), enabledMods.fields !== false],
    ["operations", "📦", t("tab_ops"), enabledMods.operations !== false],
    ["harvest", "⚖️", t("tab_harvest"), enabledMods.harvest !== false],
    ["fleet", "🚜", t("tab_fleet"), enabledMods.fleet !== false],
    ["sync", "🔌", t("tab_sync"), enabledMods.sync !== false],
  ];

  return (
    <div className="min-h-screen bg-canvas text-ink flex flex-col">
      {/* Top Bar */}
      <header className="h-16 border-b border-line bg-card px-4 lg:px-6 flex items-center justify-between sticky top-0 z-30 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-brand text-white font-extrabold flex items-center justify-center shadow-sm">
            Л
          </div>
          {tenants.length > 1 ? (
            <select
              value={tenantId}
              onChange={(e) => {
                setTenantId(e.target.value);
                setSelectedFieldId(null);
                setTab("dashboard");
                loadAll(e.target.value);
              }}
              className="rounded-xl bg-card2 border border-line px-3 py-1.5 text-xs font-semibold"
            >
              {tenants.map((tn) => (
                <option key={tn.id} value={tn.id}>
                  {tn.name} {tn.is_active === false ? "(SUSPENDED)" : ""}
                </option>
              ))}
            </select>
          ) : (
            <div>
              <div className="font-bold text-sm leading-tight">{activeTenant?.name}</div>
              <div className="text-[10px] font-mono text-muted">ЛАН OS v3.0</div>
            </div>
          )}

          {isSuperAdmin && (
            <Link
              href="/admin"
              className="px-3 py-1.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-xs font-semibold text-brand dark:text-brand-volt hover:brightness-95 transition"
            >
              🛡️ {uk ? "Супер-адмінка" : "Super Admin"}
            </Link>
          )}
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => setHelpOpen(true)}
            className="px-3 py-1.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 text-xs font-semibold text-brand dark:text-brand-volt hover:bg-emerald-100 transition"
          >
            💬 {uk ? "Допомога" : "Help"}
          </button>

          <button
            type="button"
            onClick={toggleTheme}
            className="w-8 h-8 rounded-xl border border-line bg-card2 flex items-center justify-center text-sm hover:border-brand transition"
            title={theme === "light" ? "Dark Mode" : "Light Mode"}
          >
            {theme === "light" ? "🌙" : "☀️"}
          </button>

          <div className="flex rounded-xl border border-line p-0.5 bg-card2 text-xs font-mono">
            <button
              type="button"
              onClick={() => setLang("uk")}
              className={`px-2 py-1 rounded-lg ${lang === "uk" ? "bg-brand text-white font-bold" : "text-muted"}`}
            >
              UA
            </button>
            <button
              type="button"
              onClick={() => setLang("en")}
              className={`px-2 py-1 rounded-lg ${lang === "en" ? "bg-brand text-white font-bold" : "text-muted"}`}
            >
              EN
            </button>
          </div>

          <span className="hidden lg:inline text-xs font-mono text-muted">{userEmail}</span>
          <button
            type="button"
            onClick={handleSignOut}
            className="px-3 py-1.5 rounded-xl border border-line text-xs font-medium text-muted hover:text-ink"
          >
            {t("logout")}
          </button>
        </div>
      </header>

      {statusBanner && (
        <div className="bg-brand text-white text-xs font-medium text-center py-2 px-4 shadow-sm">
          {statusBanner}
        </div>
      )}

      <div className="flex-1 flex flex-col lg:flex-row">
        {/* Sidebar */}
        <aside className="lg:w-64 border-b lg:border-b-0 lg:border-r border-line bg-card p-3 flex lg:flex-col gap-1.5 overflow-x-auto">
          {sidebarItems
            .filter(([, , , enabled]) => enabled)
            .map(([id, icon, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => {
                  setTab(id);
                  setDrawMode(false);
                }}
                className={`text-left px-3.5 py-2.5 rounded-xl text-sm whitespace-nowrap flex items-center gap-2.5 transition ${
                  tab === id
                    ? "bg-brand text-white font-semibold shadow-sm"
                    : "text-muted hover:bg-card2 hover:text-ink font-medium"
                }`}
              >
                <span>{icon}</span>
                <span>{label}</span>
              </button>
            ))}

          <div className="hidden lg:block mt-auto pt-4">
            <div className="p-3.5 rounded-xl bg-card2 border border-line space-y-2">
              <div className="text-xs font-bold">{uk ? "Потрібна допомога?" : "Need Assistance?"}</div>
              <p className="text-[11px] text-muted leading-relaxed">
                {uk ? "Формули, інструкції по роботі та прямий зв'язок з куратором." : "Formulas, guides & direct support."}
              </p>
              <button
                type="button"
                onClick={() => setHelpOpen(true)}
                className="w-full py-1.5 rounded-lg bg-card border border-line text-xs font-semibold hover:border-brand transition"
              >
                {uk ? "Відкрити довідку" : "Open Help Center"}
              </button>
            </div>
          </div>
        </aside>

        {/* Main Content */}
        <main className="flex-1 p-5 lg:p-8 max-w-[1440px] w-full">
          {tab === "dashboard" && (
            <DashboardTab
              lang={lang}
              fields={fields}
              inventory={inventory}
              operations={operations}
              leases={leases}
              overheads={overheads}
              harvests={harvests}
              fleet={fleet}
              onOpenModal={openModalSmart}
              onNavigateTab={(tNext) => setTab(tNext)}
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
              drawMode={drawMode}
              onStartDraw={() => setDrawMode(true)}
              onFinishDraw={handleFinishMapDraw}
              onCancelDraw={() => setDrawMode(false)}
              onOpenModal={openModalSmart}
              onDeleteField={handleDeleteField}
              onMarkLeasePaid={handleMarkLeasePaid}
              onApplyTechCard={handleApplyTechCard}
              applyingTechCard={applyingTechCard}
            />
          )}
          {tab === "operations" && (
            <OperationsStockTab
              lang={lang}
              operations={operations}
              inventory={inventory}
              receipts={receipts}
              onOpenModal={openModalSmart}
              onCompleteOp={handleCompleteOp}
              onOpenReceiptForItem={openReceiptForItem}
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

      {/* HELP & SUPPORT DRAWER */}
      <HelpSupportDrawer
        open={helpOpen}
        onClose={() => setHelpOpen(false)}
        lang={lang}
        tickets={tickets}
        onSubmitTicket={handleSubmitTicket}
      />

      {/* ================= MODALS (STRICTLY z-[9999] ABOVE MAP) ================= */}

      {/* 1. ADD FIELD MODAL */}
      {modal === "field" && (
        <div className="fixed inset-0 z-[9999] bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <form onSubmit={handleAddField} className="w-full max-w-md p-6 rounded-2xl bg-card border border-line shadow-2xl space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-lg">{uk ? "Додати нове поле" : "Add New Field"}</h3>
              <button type="button" onClick={() => setModal(null)} className="text-muted hover:text-ink">✕</button>
            </div>
            {fGeojson && (
              <div className="p-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-xs text-emerald-800 dark:text-emerald-200">
                ✓ {uk ? `Геоконтур прикріплено (площа: ${fArea} га)` : `Polygon attached (${fArea} ha)`}
              </div>
            )}
            <input
              required
              value={fName}
              onChange={(e) => setFName(e.target.value)}
              placeholder={uk ? "Назва поля (напр. Північний масив №5)" : "Field Name"}
              className="w-full rounded-xl bg-card2 border border-line px-3.5 py-2.5 text-sm"
            />
            <div className="grid grid-cols-2 gap-2">
              <select value={fCrop} onChange={(e) => setFCrop(e.target.value)} className="rounded-xl bg-card2 border border-line px-3 py-2 text-sm">
                <option value="Corn">Corn / Кукурудза</option>
                <option value="Wheat">Wheat / Пшениця</option>
                <option value="Sunflower">Sunflower / Соняшник</option>
                <option value="Soy">Soy / Соя</option>
                <option value="Rapeseed">Rapeseed / Ріпак</option>
              </select>
              <input
                type="number"
                step="0.01"
                required
                value={fArea}
                onChange={(e) => setFArea(e.target.value)}
                placeholder="Площа (га)"
                className="rounded-xl bg-card2 border border-line px-3 py-2 text-sm"
              />
            </div>
            <input
              value={fHybrid}
              onChange={(e) => setFHybrid(e.target.value)}
              placeholder={uk ? "Гібрид / Сорт (необов'язково)" : "Hybrid / Variety (optional)"}
              className="w-full rounded-xl bg-card2 border border-line px-3 py-2 text-sm"
            />
            <div className="p-3 rounded-xl bg-card2 border border-line text-xs text-muted space-y-1.5">
              <div>{uk ? "Імпорт контуру .kml / .geojson (необов'язково):" : "Import .kml / .geojson contour (optional):"}</div>
              <input type="file" accept=".kml,.geojson,.json" onChange={handleContourUpload} className="block w-full text-xs" />
            </div>
            {modalErr && <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700">{modalErr}</div>}
            <div className="flex gap-2 pt-2">
              <button type="button" onClick={() => setModal(null)} className="flex-1 py-2.5 rounded-xl border border-line text-xs font-medium">
                {t("cancel")}
              </button>
              <button disabled={saving} className="flex-1 py-2.5 rounded-xl bg-brand text-white font-semibold text-xs hover:bg-brand-dark disabled:opacity-50">
                {saving ? "..." : t("save")}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* 2. STOCK RECEIPT (ПРИХІД НА СКЛАД) MODAL */}
      {modal === "receipt" && (
        <div className="fixed inset-0 z-[9999] bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <form onSubmit={handleRecordReceipt} className="w-full max-w-lg p-6 rounded-2xl bg-card border border-line shadow-2xl space-y-3 max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-lg">📦 {uk ? "Прихід на склад (Оприбуткування)" : "Warehouse Stock-In Receipt"}</h3>
              <button type="button" onClick={() => setModal(null)} className="text-muted hover:text-ink">✕</button>
            </div>

            <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-card2 border border-line text-xs">
              <button
                type="button"
                disabled={inventory.length === 0}
                onClick={() => setRecMode("existing")}
                className={`py-2 rounded-lg font-semibold transition ${
                  recMode === "existing" ? "bg-brand text-white" : "text-muted disabled:opacity-40"
                }`}
              >
                {uk ? "Існуюча позиція" : "Existing Item"}
              </button>
              <button
                type="button"
                onClick={() => setRecMode("new")}
                className={`py-2 rounded-lg font-semibold transition ${
                  recMode === "new" ? "bg-brand text-white" : "text-muted"
                }`}
              >
                + {uk ? "Нова позиція ТМЦ" : "New Material"}
              </button>
            </div>

            {recMode === "existing" ? (
              <select
                value={recItemId}
                onChange={(e) => {
                  setRecItemId(e.target.value);
                  const found = inventory.find((x) => x.id === e.target.value);
                  if (found) setRecPrice(String(found.unit_price_usd));
                }}
                className="w-full rounded-xl bg-card2 border border-line px-3 py-2.5 text-sm font-medium"
              >
                {inventory.map((i) => (
                  <option key={i.id} value={i.id}>
                    {i.name} (залишок: {i.qty} {i.unit} • ${i.unit_price_usd})
                  </option>
                ))}
              </select>
            ) : (
              <div className="space-y-2.5 p-3.5 rounded-xl bg-card2 border border-line">
                <input
                  required
                  value={recNewName}
                  onChange={(e) => setRecNewName(e.target.value)}
                  placeholder={uk ? "Назва ТМЦ (напр. Дизпаливо Євро-5 або КАС-32)" : "Material Name"}
                  className="w-full rounded-xl bg-card border border-line px-3 py-2 text-sm"
                />
                <div className="grid grid-cols-2 gap-2">
                  <select value={recNewCat} onChange={(e) => setRecNewCat(e.target.value)} className="rounded-xl bg-card border border-line px-3 py-2 text-xs">
                    <option value="Fertilizer">Fertilizer / Добрива</option>
                    <option value="Seeds">Seeds / Насіння</option>
                    <option value="CPP">CPP / ЗЗР</option>
                    <option value="Fuel">Fuel / ПММ</option>
                    <option value="Parts">Parts / Запчастини</option>
                  </select>
                  <input value={recNewSku} onChange={(e) => setRecNewSku(e.target.value)} placeholder="Артикул / SKU (необов.)" className="rounded-xl bg-card border border-line px-3 py-2 text-xs" />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <input value={recNewUnit} onChange={(e) => setRecNewUnit(e.target.value)} placeholder="Од. виміру (л, кг, т, п.о.)" className="rounded-xl bg-card border border-line px-3 py-2 text-xs" />
                  <input type="number" value={recNewMin} onChange={(e) => setRecNewMin(e.target.value)} placeholder="Мін. залишок (алерт)" className="rounded-xl bg-card border border-line px-3 py-2 text-xs" />
                </div>
              </div>
            )}

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="text-[10px] font-semibold uppercase text-muted">{uk ? "Кількість приходу" : "Receipt Qty"}</label>
                <input
                  type="number"
                  step="0.01"
                  required
                  value={recQty}
                  onChange={(e) => setRecQty(e.target.value)}
                  className="w-full rounded-xl bg-card2 border border-line px-3 py-2 text-sm font-mono"
                />
              </div>
              <div>
                <label className="text-[10px] font-semibold uppercase text-muted">{uk ? "Ціна закупівлі ($/од.)" : "Purchase Price ($/unit)"}</label>
                <input
                  type="number"
                  step="0.001"
                  required
                  value={recPrice}
                  onChange={(e) => setRecPrice(e.target.value)}
                  className="w-full rounded-xl bg-card2 border border-line px-3 py-2 text-sm font-mono"
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2">
              <input value={recSupplier} onChange={(e) => setRecSupplier(e.target.value)} placeholder={uk ? "Постачальник" : "Supplier"} className="col-span-1 rounded-xl bg-card2 border border-line px-3 py-2 text-xs" />
              <input value={recInvoice} onChange={(e) => setRecInvoice(e.target.value)} placeholder={uk ? "№ Накладної" : "Invoice #"} className="col-span-1 rounded-xl bg-card2 border border-line px-3 py-2 text-xs" />
              <input type="date" value={recDate} onChange={(e) => setRecDate(e.target.value)} className="col-span-1 rounded-xl bg-card2 border border-line px-2 py-2 text-xs" />
            </div>

            <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 flex items-center justify-between text-xs">
              <span className="text-emerald-900 dark:text-emerald-200">{uk ? "Сума накладної:" : "Receipt Total:"}</span>
              <span className="font-mono font-bold text-base text-brand dark:text-brand-volt">
                ${Math.round((Number(recQty) || 0) * (Number(recPrice) || 0)).toLocaleString()}
              </span>
            </div>

            {modalErr && <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700">{modalErr}</div>}

            <div className="flex gap-2 pt-2">
              <button type="button" onClick={() => setModal(null)} className="flex-1 py-2.5 rounded-xl border border-line text-xs font-medium">
                {t("cancel")}
              </button>
              <button disabled={saving} className="flex-1 py-2.5 rounded-xl bg-brand text-white font-semibold text-xs hover:bg-brand-dark disabled:opacity-50">
                {saving ? "..." : uk ? "Провести прихід" : "Save Receipt"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* 3. LEASE MODAL */}
      {modal === "lease" && (
        <div className="fixed inset-0 z-[9999] bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <form onSubmit={handleAddLease} className="w-full max-w-md p-6 rounded-2xl bg-card border border-line shadow-2xl space-y-3">
            <h3 className="font-bold text-lg">{uk ? "Новий договір оренди (Пай)" : "Add Land Lease"}</h3>
            <input required value={lCadastre} onChange={(e) => setLCadastre(e.target.value)} placeholder="0520681400:02:001:0142" className="w-full rounded-xl bg-card2 border border-line px-3 py-2 text-sm" />
            <input required value={lOwner} onChange={(e) => setLOwner(e.target.value)} placeholder={uk ? "ПІБ пайовика" : "Landowner Name"} className="w-full rounded-xl bg-card2 border border-line px-3 py-2 text-sm" />
            <select value={lFieldId} onChange={(e) => setLFieldId(e.target.value)} className="w-full rounded-xl bg-card2 border border-line px-3 py-2 text-sm">
              <option value="">{uk ? "Без прив'язки до поля" : "Unassigned"}</option>
              {fields.map((f) => (
                <option key={f.id} value={f.id}>{f.name}</option>
              ))}
            </select>
            <div className="grid grid-cols-3 gap-2">
              <input type="number" step="0.01" value={lArea} onChange={(e) => setLArea(e.target.value)} placeholder="га" className="rounded-xl bg-card2 border border-line px-3 py-2 text-sm" />
              <input type="number" value={lRent} onChange={(e) => setLRent(e.target.value)} placeholder="$/рік" className="rounded-xl bg-card2 border border-line px-3 py-2 text-sm" />
              <input type="date" value={lExpires} onChange={(e) => setLExpires(e.target.value)} className="rounded-xl bg-card2 border border-line px-2 py-2 text-xs" />
            </div>
            {modalErr && <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700">{modalErr}</div>}
            <div className="flex gap-2 pt-2">
              <button type="button" onClick={() => setModal(null)} className="flex-1 py-2.5 rounded-xl border border-line text-xs">{t("cancel")}</button>
              <button disabled={saving} className="flex-1 py-2.5 rounded-xl bg-brand text-white font-semibold text-xs">{t("save")}</button>
            </div>
          </form>
        </div>
      )}

      {/* 4. OPERATION MODAL */}
      {modal === "op" && (
        <div className="fixed inset-0 z-[9999] bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <form onSubmit={handleAddOp} className="w-full max-w-md p-6 rounded-2xl bg-card border border-line shadow-2xl space-y-2.5 max-h-[92vh] overflow-y-auto">
            <h3 className="font-bold text-lg">{uk ? "Нова агрооперація" : "New Agro-Operation"}</h3>
            <input required value={opTitle} onChange={(e) => setOpTitle(e.target.value)} placeholder={uk ? "Назва (Підживлення, Посів...)" : "Title"} className="w-full rounded-xl bg-card2 border border-line px-3 py-2 text-sm" />
            <div className="grid grid-cols-2 gap-2">
              <select value={opType} onChange={(e) => setOpType(e.target.value)} className="rounded-xl bg-card2 border border-line px-3 py-2 text-xs">
                <option value="Tillage">Tillage / Обробіток</option>
                <option value="Seeding">Seeding / Посів</option>
                <option value="Fertilizing">Fertilizing / Добрива</option>
                <option value="Spraying">Spraying / Обприскування</option>
                <option value="Harvesting">Harvesting / Збирання</option>
              </select>
              <select value={opStatus} onChange={(e) => setOpStatus(e.target.value as "Done" | "Planned")} className="rounded-xl bg-card2 border border-line px-3 py-2 text-xs">
                <option value="Done">Done ({uk ? "Списати зараз" : "Deduct Now"})</option>
                <option value="Planned">Planned ({uk ? "У план" : "Plan Only"})</option>
              </select>
            </div>
            <select value={opFieldId} onChange={(e) => setOpFieldId(e.target.value)} className="w-full rounded-xl bg-card2 border border-line px-3 py-2 text-sm">
              {fields.map((f) => (
                <option key={f.id} value={f.id}>{f.name} ({f.area_ha} га)</option>
              ))}
            </select>
            <select value={opItemId} onChange={(e) => setOpItemId(e.target.value)} className="w-full rounded-xl bg-card2 border border-line px-3 py-2 text-sm">
              <option value="">{uk ? "Без списання ТМЦ" : "No material"}</option>
              {inventory.map((i) => (
                <option key={i.id} value={i.id}>{i.name} ({i.qty} {i.unit})</option>
              ))}
            </select>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="text-[10px] font-semibold uppercase text-muted">{uk ? "Норма на 1 га" : "Plan / ha"}</label>
                <input type="number" step="0.01" value={opRateHa} onChange={(e) => setOpRateHa(e.target.value)} className="w-full rounded-xl bg-card2 border border-line px-3 py-1.5 text-sm" />
              </div>
              <div>
                <label className="text-[10px] font-semibold uppercase text-muted">{uk ? "Факт (всього)" : "Actual Qty"}</label>
                <input type="number" step="0.01" value={opQty} onChange={(e) => setOpQty(e.target.value)} className="w-full rounded-xl bg-card2 border border-line px-3 py-1.5 text-sm" />
              </div>
            </div>
            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="text-[10px] text-muted">Пальне (л)</label>
                <input type="number" value={opFuel} onChange={(e) => setOpFuel(e.target.value)} className="w-full rounded-xl bg-card2 border border-line px-2.5 py-1.5 text-sm" />
              </div>
              <div>
                <label className="text-[10px] text-muted">Роботи ($)</label>
                <input type="number" value={opWorkCost} onChange={(e) => setOpWorkCost(e.target.value)} className="w-full rounded-xl bg-card2 border border-line px-2.5 py-1.5 text-sm" />
              </div>
              <div>
                <label className="text-[10px] text-muted">Зарплата ($)</label>
                <input type="number" value={opLaborCost} onChange={(e) => setOpLaborCost(e.target.value)} className="w-full rounded-xl bg-card2 border border-line px-2.5 py-1.5 text-sm" />
              </div>
            </div>
            <input value={opOperator} onChange={(e) => setOpOperator(e.target.value)} placeholder={uk ? "ПІБ механізатора" : "Operator Name"} className="w-full rounded-xl bg-card2 border border-line px-3 py-2 text-sm" />
            {modalErr && <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700">{modalErr}</div>}
            <div className="flex gap-2 pt-2">
              <button type="button" onClick={() => setModal(null)} className="flex-1 py-2.5 rounded-xl border border-line text-xs">{t("cancel")}</button>
              <button disabled={saving} className="flex-1 py-2.5 rounded-xl bg-brand text-white font-semibold text-xs">{t("save")}</button>
            </div>
          </form>
        </div>
      )}

      {/* 5. HARVEST / WEIGHBRIDGE MODAL WITH LIVE DSTU CALCULATOR */}
      {modal === "harvest" && (
        <div className="fixed inset-0 z-[9999] bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <form onSubmit={handleAddHarvest} className="w-full max-w-md p-6 rounded-2xl bg-card border border-line shadow-2xl space-y-2.5">
            <h3 className="font-bold text-lg">⚖️ {uk ? "Нове зважування (Вагова ТТН)" : "Log Weighbridge TTN"}</h3>
            <select value={hFieldId} onChange={(e) => setHFieldId(e.target.value)} className="w-full rounded-xl bg-card2 border border-line px-3 py-2 text-sm">
              {fields.map((f) => (
                <option key={f.id} value={f.id}>{f.name} ({f.crop})</option>
              ))}
            </select>
            <div className="grid grid-cols-2 gap-2">
              <input required value={hTtn} onChange={(e) => setHTtn(e.target.value)} placeholder="ТТН-2026-0991" className="rounded-xl bg-card2 border border-line px-3 py-2 text-sm" />
              <input value={hTruck} onChange={(e) => setHTruck(e.target.value)} placeholder="AB 1234 CK" className="rounded-xl bg-card2 border border-line px-3 py-2 text-sm" />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div><label className="text-[10px] text-muted">Брутто (кг)</label><input type="number" value={hGross} onChange={(e) => setHGross(e.target.value)} className="w-full rounded-xl bg-card2 border border-line px-3 py-1.5 text-sm" /></div>
              <div><label className="text-[10px] text-muted">Тара (кг)</label><input type="number" value={hTare} onChange={(e) => setHTare(e.target.value)} className="w-full rounded-xl bg-card2 border border-line px-3 py-1.5 text-sm" /></div>
            </div>
            <div className="grid grid-cols-4 gap-2 text-xs">
              <div><label className="text-[10px] text-muted">Вол.%</label><input type="number" step="0.1" value={hMoist} onChange={(e) => setHMoist(e.target.value)} className="w-full rounded-xl bg-card2 border border-line px-2 py-1.5" /></div>
              <div><label className="text-[10px] text-muted">Баз.В%</label><input type="number" step="0.1" value={hBaseMoist} onChange={(e) => setHBaseMoist(e.target.value)} className="w-full rounded-xl bg-card2 border border-line px-2 py-1.5" /></div>
              <div><label className="text-[10px] text-muted">Сміт.%</label><input type="number" step="0.1" value={hImpur} onChange={(e) => setHImpur(e.target.value)} className="w-full rounded-xl bg-card2 border border-line px-2 py-1.5" /></div>
              <div><label className="text-[10px] text-muted">Баз.С%</label><input type="number" step="0.1" value={hBaseImpur} onChange={(e) => setHBaseImpur(e.target.value)} className="w-full rounded-xl bg-card2 border border-line px-2 py-1.5" /></div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <input type="number" value={hPrice} onChange={(e) => setHPrice(e.target.value)} placeholder="Ціна ($/т)" className="rounded-xl bg-card2 border border-line px-3 py-2 text-sm" />
              <input value={hBuyer} onChange={(e) => setHBuyer(e.target.value)} placeholder={uk ? "Покупець / Елеватор" : "Buyer / Elevator"} className="rounded-xl bg-card2 border border-line px-3 py-2 text-sm" />
            </div>

            {/* Live Preview */}
            <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 grid grid-cols-3 gap-2 text-center text-xs">
              <div>
                <div className="text-[10px] text-muted">{uk ? "Нетто" : "Net"}</div>
                <div className="font-mono font-bold">{liveNetKg.toLocaleString()} кг</div>
              </div>
              <div>
                <div className="text-[10px] text-muted">{uk ? "Залікова" : "Accountable"}</div>
                <div className="font-mono font-bold text-brand dark:text-brand-volt">{liveAcctKg.toLocaleString()} кг</div>
              </div>
              <div>
                <div className="text-[10px] text-muted">{uk ? "Виручка" : "Revenue"}</div>
                <div className="font-mono font-bold">${liveRevUsd.toLocaleString()}</div>
              </div>
            </div>

            {modalErr && <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700">{modalErr}</div>}
            <div className="flex gap-2 pt-2">
              <button type="button" onClick={() => setModal(null)} className="flex-1 py-2.5 rounded-xl border border-line text-xs">{t("cancel")}</button>
              <button disabled={saving} className="flex-1 py-2.5 rounded-xl bg-brand text-white font-semibold text-xs">{t("save")}</button>
            </div>
          </form>
        </div>
      )}

      {/* 6. OVERHEAD MODAL */}
      {modal === "overhead" && (
        <div className="fixed inset-0 z-[9999] bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <form onSubmit={handleAddOverhead} className="w-full max-w-md p-6 rounded-2xl bg-card border border-line shadow-2xl space-y-3">
            <h3 className="font-bold text-lg">{uk ? "Нова непряма витрата" : "Add Overhead Expense"}</h3>
            <select value={ohCat} onChange={(e) => setOhCat(e.target.value)} className="w-full rounded-xl bg-card2 border border-line px-3 py-2 text-sm">
              <option value="Land Rent">Land Rent / Оренда паїв</option>
              <option value="Maintenance">Maintenance / Ремонти</option>
              <option value="Admin">Admin &amp; Taxes / Офіс та податки</option>
              <option value="Logistics">Logistics / Логістика</option>
            </select>
            <input required value={ohDesc} onChange={(e) => setOhDesc(e.target.value)} placeholder={uk ? "Опис витрати" : "Description"} className="w-full rounded-xl bg-card2 border border-line px-3 py-2 text-sm" />
            <input type="number" value={ohAmount} onChange={(e) => setOhAmount(e.target.value)} placeholder="Сума ($)" className="w-full rounded-xl bg-card2 border border-line px-3 py-2 text-sm" />
            {modalErr && <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700">{modalErr}</div>}
            <div className="flex gap-2 pt-2">
              <button type="button" onClick={() => setModal(null)} className="flex-1 py-2.5 rounded-xl border border-line text-xs">{t("cancel")}</button>
              <button disabled={saving} className="flex-1 py-2.5 rounded-xl bg-brand text-white font-semibold text-xs">{t("save")}</button>
            </div>
          </form>
        </div>
      )}

      {/* 7. FLEET MODAL */}
      {modal === "fleet" && (
        <div className="fixed inset-0 z-[9999] bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <form onSubmit={handleAddFleet} className="w-full max-w-md p-6 rounded-2xl bg-card border border-line shadow-2xl space-y-3">
            <h3 className="font-bold text-lg">{uk ? "Додати одиницю техніки" : "Add Fleet Unit"}</h3>
            <input required value={flName} onChange={(e) => setFlName(e.target.value)} placeholder="John Deere 8R 340" className="w-full rounded-xl bg-card2 border border-line px-3 py-2 text-sm" />
            <div className="grid grid-cols-2 gap-2">
              <select value={flType} onChange={(e) => setFlType(e.target.value)} className="rounded-xl bg-card2 border border-line px-3 py-2 text-sm">
                <option value="Tractor">Tractor / Трактор</option>
                <option value="Harvester">Harvester / Комбайн</option>
                <option value="Sprayer">Sprayer / Обприскувач</option>
                <option value="Truck">Truck / Зерновоз</option>
              </select>
              <input type="number" step="0.1" value={flNorm} onChange={(e) => setFlNorm(e.target.value)} placeholder="Норма л/га" className="rounded-xl bg-card2 border border-line px-3 py-2 text-sm" />
            </div>
            <input value={flTracker} onChange={(e) => setFlTracker(e.target.value)} placeholder="GPS Tracker ID (напр. TRK-001)" className="w-full rounded-xl bg-card2 border border-line px-3 py-2 text-sm" />
            <input value={flDriver} onChange={(e) => setFlDriver(e.target.value)} placeholder={uk ? "Закріплений механізатор" : "Operator Name"} className="w-full rounded-xl bg-card2 border border-line px-3 py-2 text-sm" />
            {modalErr && <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700">{modalErr}</div>}
            <div className="flex gap-2 pt-2">
              <button type="button" onClick={() => setModal(null)} className="flex-1 py-2.5 rounded-xl border border-line text-xs">{t("cancel")}</button>
              <button disabled={saving} className="flex-1 py-2.5 rounded-xl bg-brand text-white font-semibold text-xs">{t("save")}</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

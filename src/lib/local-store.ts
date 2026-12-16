import type {
  Depot,
  Material,
  Movement,
  Order,
  OrderStatus,
  Site,
  Staff,
  Supplier,
  ToolAsset,
  ToolStatus,
} from "@/components/types";
import { syncToLocalFolder } from "@/lib/folder-sync";
import { pullCloudState, pushCloudState } from "@/lib/cloud-sync";

export interface AuthUser {
  username: string;
  displayName: string;
}

const USERS: Record<string, { password: string; displayName: string }> = {
  yasar: { password: "yasar", displayName: "Yaşar Okudan" },
  cihat: { password: "cihat", displayName: "Cihat Okudan" },
  harun: { password: "harun", displayName: "Harun Efe" },
  nurullah: { password: "nurullah", displayName: "Nurullah Canpolat" },
};

const STORE_KEY = "ysr_depo_store_v1";
const SESSION_KEY = "ysr_depo_session_v1";
const DIRTY_KEY = "ysr_depo_dirty_v1";

interface StoreData {
  sites: Site[];
  staff: Staff[];
  materials: Material[];
  movements: Movement[];
  orders: Order[];
  tools?: ToolAsset[];
  suppliers?: Supplier[];
  depots?: Depot[];
  passwords?: Record<string, string>;
  nextId: number;
}

function nowIso(): string {
  return new Date().toISOString().slice(0, 19).replace("T", " ");
}

function seedData(): StoreData {
  const now = nowIso();
  const staff: Staff[] = [
    { id: 1, name: "Yaşar Okudan", role: "Depo Sorumlusu", phone: "0532 100 20 30", created_at: now },
    { id: 2, name: "Cihat Okudan", role: "Şantiye Şefi", phone: "0533 200 30 40", created_at: now },
    { id: 3, name: "Harun Efe", role: "Satın Alma", phone: "0534 300 40 50", created_at: now },
    { id: 4, name: "Nurullah Canpolat", role: "Saha Mühendisi", phone: "0535 400 50 60", created_at: now },
  ];
  return { sites: [], staff, materials: [], movements: [], orders: [], nextId: 10 };
}

const LEGACY_STAFF_MAP: Record<string, string> = {
  "Yaşar Yılmaz": "Yaşar Okudan",
  "Cihat Demir": "Cihat Okudan",
  "Harun Kaya": "Harun Efe",
  "Nurullah Şahin": "Nurullah Canpolat",
};

function migrateLegacyStaffNames(data: StoreData): boolean {
  let changed = false;
  for (const st of data.staff) {
    if (LEGACY_STAFF_MAP[st.name]) {
      st.name = LEGACY_STAFF_MAP[st.name];
      changed = true;
    }
  }
  return changed;
}

function loadStore(): StoreData {
  if (typeof window === "undefined") return seedData();
  try {
    const raw = window.localStorage.getItem(STORE_KEY);
    if (!raw) {
      const initial = seedData();
      window.localStorage.setItem(STORE_KEY, JSON.stringify(initial));
      return initial;
    }
    const parsed = JSON.parse(raw) as StoreData;
    if (migrateLegacyStaffNames(parsed)) {
      window.localStorage.setItem(STORE_KEY, JSON.stringify(parsed));
    }
    return parsed;
  } catch {
    return seedData();
  }
}

function saveStore(data: StoreData): void {
  if (typeof window === "undefined") return;
  const json = JSON.stringify(data, null, 2);
  window.localStorage.setItem(STORE_KEY, json);
  window.localStorage.setItem(DIRTY_KEY, "1");
  void syncToLocalFolder(json, buildMovementsCsv(data.movements));
  void pushCloudState(data).then((ok) => {
    if (ok) window.localStorage.removeItem(DIRTY_KEY);
  });
}

export async function syncFromCloud(): Promise<boolean> {
  if (typeof window === "undefined") return false;
  if (window.localStorage.getItem(DIRTY_KEY) === "1") {
    const local = loadStore();
    const ok = await pushCloudState(local);
    if (ok) window.localStorage.removeItem(DIRTY_KEY);
    return false;
  }
  const remote = await pullCloudState<StoreData>();
  if (remote && Array.isArray(remote.materials) && Array.isArray(remote.sites)) {
    const migrated = migrateLegacyStaffNames(remote);
    const json = JSON.stringify(remote, null, 2);
    window.localStorage.setItem(STORE_KEY, json);
    void syncToLocalFolder(json, buildMovementsCsv(remote.movements || []));
    if (migrated) {
      void pushCloudState(remote);
    }
    return true;
  }
  // Bulut boşsa mevcut yerel veriyi ilk kez buluta gönder
  const local = loadStore();
  await pushCloudState(local);
  return false;
}

export function getExportPayload(): { json: string; csv: string } {
  const s = loadStore();
  return {
    json: JSON.stringify(s, null, 2),
    csv: buildMovementsCsv(s.movements),
  };
}

export function restoreStoreFromJson(jsonText: string): void {
  const parsed = JSON.parse(jsonText) as StoreData;
  if (
    !parsed ||
    !Array.isArray(parsed.sites) ||
    !Array.isArray(parsed.staff) ||
    !Array.isArray(parsed.materials) ||
    !Array.isArray(parsed.movements) ||
    !Array.isArray(parsed.orders)
  ) {
    throw new Error("Geçersiz yedek dosyası formatı.");
  }
  saveStore(parsed);
}

export function getSession(): AuthUser | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(SESSION_KEY);
    return raw ? (JSON.parse(raw) as AuthUser) : null;
  } catch {
    return null;
  }
}

export function loginUser(username: string, password: string): AuthUser {
  const key = username.trim().toLowerCase();
  const user = USERS[key];
  const s = loadStore();
  const expectedPassword = s.passwords?.[key] || user?.password;
  if (!user || expectedPassword !== password) {
    throw new Error("Kullanıcı adı veya şifre hatalı.");
  }
  const session: AuthUser = { username: key, displayName: user.displayName };
  window.localStorage.setItem(SESSION_KEY, JSON.stringify(session));
  return session;
}

export function changeUserPassword(
  username: string,
  oldPassword: string,
  newPassword: string
): void {
  const key = username.trim().toLowerCase();
  const user = USERS[key];
  if (!user) throw new Error("Kullanıcı bulunamadı.");
  const s = loadStore();
  const currentPass = s.passwords?.[key] || user.password;
  if (currentPass !== oldPassword) {
    throw new Error("Mevcut şifre hatalı.");
  }
  if (newPassword.trim().length < 3) {
    throw new Error("Yeni şifre en az 3 karakter olmalıdır.");
  }
  if (!s.passwords) s.passwords = {};
  s.passwords[key] = newPassword.trim();
  saveStore(s);
}

export function logoutUser(): void {
  if (typeof window === "undefined") return;
  window.localStorage.removeItem(SESSION_KEY);
}

export function getAllData() {
  const s = loadStore();
  return {
    sites: s.sites,
    staff: s.staff,
    materials: s.materials.map((m) => ({
      ...m,
      is_critical: m.min_stock > 0 && m.stock <= m.min_stock,
    })),
    movements: s.movements,
    orders: s.orders,
    tools: s.tools || [],
    suppliers: s.suppliers || [],
    depots: s.depots && s.depots.length > 0 ? s.depots : [{ id: 1, name: "Ana Depo", type: "Depo" as const }],
  };
}

export function addDepot(name: string, type: "Depo" | "Araç"): Depot {
  const s = loadStore();
  if (!s.depots || s.depots.length === 0) {
    s.depots = [{ id: 1, name: "Ana Depo", type: "Depo" }];
  }
  const item: Depot = {
    id: s.nextId++,
    name: name.trim(),
    type,
  };
  s.depots.push(item);
  saveStore(s);
  return item;
}

export function deleteDepot(id: number): void {
  if (id === 1) return; // Ana Depo silinemez
  const s = loadStore();
  s.depots = (s.depots || []).filter((d) => d.id !== id);
  saveStore(s);
}

export function addTool(input: {
  name: string;
  serial_no: string;
  status: ToolStatus;
  site_id: number | null;
  staff_name: string;
  note: string;
}): ToolAsset {
  const s = loadStore();
  if (!s.tools) s.tools = [];
  const site = input.site_id ? s.sites.find((x) => x.id === input.site_id) : null;
  const item: ToolAsset = {
    id: s.nextId++,
    name: input.name.trim(),
    serial_no: input.serial_no.trim(),
    status: input.status,
    site_id: site ? site.id : null,
    site_name: site ? site.name : null,
    staff_name: input.staff_name.trim(),
    note: input.note.trim(),
    updated_at: nowIso(),
  };
  s.tools.unshift(item);
  saveStore(s);
  return item;
}

export function updateToolStatus(
  id: number,
  status: ToolStatus,
  siteId: number | null,
  staffName: string
): void {
  const s = loadStore();
  if (!s.tools) return;
  const tool = s.tools.find((t) => t.id === id);
  if (!tool) return;
  const site = siteId ? s.sites.find((x) => x.id === siteId) : null;
  tool.status = status;
  tool.site_id = site ? site.id : null;
  tool.site_name = site ? site.name : null;
  tool.staff_name = staffName.trim();
  tool.updated_at = nowIso();
  saveStore(s);
}

export function deleteTool(id: number): void {
  const s = loadStore();
  s.tools = (s.tools || []).filter((t) => t.id !== id);
  saveStore(s);
}

export function addSupplier(input: {
  name: string;
  contact_name: string;
  phone: string;
  category: string;
  note: string;
}): Supplier {
  const s = loadStore();
  if (!s.suppliers) s.suppliers = [];
  const item: Supplier = {
    id: s.nextId++,
    name: input.name.trim(),
    contact_name: input.contact_name.trim(),
    phone: input.phone.trim(),
    category: input.category.trim(),
    note: input.note.trim(),
  };
  s.suppliers.unshift(item);
  saveStore(s);
  return item;
}

export function deleteSupplier(id: number): void {
  const s = loadStore();
  s.suppliers = (s.suppliers || []).filter((x) => x.id !== id);
  saveStore(s);
}

export function applyStockAudit(
  items: { material_id: number; counted_stock: number }[]
): number {
  const s = loadStore();
  let updated = 0;
  for (const it of items) {
    if (!Number.isFinite(it.counted_stock) || it.counted_stock < 0) continue;
    const mat = s.materials.find((m) => m.id === it.material_id);
    if (!mat) continue;
    if (mat.stock !== it.counted_stock) {
      mat.stock = it.counted_stock;
      mat.is_critical = mat.min_stock > 0 && mat.stock <= mat.min_stock;
      updated++;
    }
  }
  saveStore(s);
  return updated;
}

export function addStaff(name: string, role: string, phone?: string): Staff {
  const s = loadStore();
  const item: Staff = {
    id: s.nextId++,
    name: name.trim(),
    role: role.trim(),
    phone: phone?.trim() || "",
    created_at: nowIso(),
  };
  s.staff.push(item);
  saveStore(s);
  return item;
}

export function addSite(name: string, location?: string): Site {
  const s = loadStore();
  const item: Site = {
    id: s.nextId++,
    name: name.trim(),
    location: location?.trim() || "",
    created_at: nowIso(),
  };
  s.sites.push(item);
  saveStore(s);
  return item;
}

export function addMaterial(
  name: string,
  unit: string,
  stock: number,
  minStock: number,
  code?: string,
  brand?: string,
  shelf?: string,
  unitPrice?: number
): Material {
  const s = loadStore();
  const id = s.nextId++;
  const item: Material = {
    id,
    code: (code?.trim() || `MLZ-${id}`).toUpperCase(),
    brand: brand?.trim() || "",
    shelf: shelf?.trim() || "",
    unit_price: Number.isFinite(unitPrice) && (unitPrice ?? 0) >= 0 ? Number(unitPrice) : 0,
    name: name.trim(),
    unit: unit.trim(),
    stock,
    min_stock: minStock,
    is_critical: minStock > 0 && stock <= minStock,
    created_at: nowIso(),
  };
  s.materials.push(item);
  saveStore(s);
  return item;
}

export function applyMaterialImport(
  rows: { code: string; brand?: string; name: string; unit: string; stock: number; min_stock: number; targetMaterialId: number | null }[]
): { updated: number; created: number } {
  const s = loadStore();
  let updated = 0;
  let created = 0;

  for (const r of rows) {
    if (r.targetMaterialId !== null) {
      const mat = s.materials.find((m) => m.id === r.targetMaterialId);
      if (mat) {
        mat.stock = r.stock;
        mat.min_stock = r.min_stock;
        mat.is_critical = mat.min_stock > 0 && mat.stock <= mat.min_stock;
        if (r.code) mat.code = r.code.toUpperCase();
        if (r.brand) mat.brand = r.brand.trim();
        updated++;
        continue;
      }
    }
    const id = s.nextId++;
    s.materials.push({
      id,
      code: (r.code?.trim() || `MLZ-${id}`).toUpperCase(),
      brand: r.brand?.trim() || "",
      name: r.name.trim(),
      unit: r.unit.trim() || "Adet",
      stock: r.stock,
      min_stock: r.min_stock,
      is_critical: r.min_stock > 0 && r.stock <= r.min_stock,
      created_at: nowIso(),
    });
    created++;
  }

  saveStore(s);
  return { updated, created };
}

export function updateMaterialMinStock(id: number, minStock: number): Material {
  const s = loadStore();
  const mat = s.materials.find((m) => m.id === id);
  if (!mat) throw new Error("Malzeme bulunamadı.");
  mat.min_stock = minStock;
  mat.is_critical = mat.min_stock > 0 && mat.stock <= mat.min_stock;
  saveStore(s);
  return mat;
}

export function updateMaterial(
  id: number,
  input: { code: string; name: string; unit: string; stock: number; min_stock: number; shelf?: string; unit_price?: number }
): Material {
  const s = loadStore();
  const mat = s.materials.find((m) => m.id === id);
  if (!mat) throw new Error("Malzeme bulunamadı.");
  mat.code = (input.code.trim() || `MLZ-${id}`).toUpperCase();
  mat.name = input.name.trim();
  mat.unit = input.unit.trim() || "Adet";
  mat.stock = input.stock;
  mat.min_stock = input.min_stock;
  if (input.shelf !== undefined) mat.shelf = input.shelf.trim();
  if (input.unit_price !== undefined) mat.unit_price = Math.max(0, Number(input.unit_price) || 0);
  mat.is_critical = mat.min_stock > 0 && mat.stock <= mat.min_stock;
  saveStore(s);
  return mat;
}

export function deleteMaterial(id: number): void {
  const s = loadStore();
  s.materials = s.materials.filter((m) => m.id !== id);
  saveStore(s);
}

export function updateSite(id: number, input: { name: string; location: string }): Site {
  const s = loadStore();
  const site = s.sites.find((x) => x.id === id);
  if (!site) throw new Error("Şantiye bulunamadı.");
  site.name = input.name.trim();
  site.location = input.location.trim();
  saveStore(s);
  return site;
}

export function deleteSite(id: number): void {
  const s = loadStore();
  s.sites = s.sites.filter((x) => x.id !== id);
  saveStore(s);
}

export function toggleSiteArchived(id: number): void {
  const s = loadStore();
  const site = s.sites.find((x) => x.id === id);
  if (!site) return;
  site.archived = !site.archived;
  saveStore(s);
}

export function deleteOrder(id: number): void {
  const s = loadStore();
  s.orders = s.orders.filter((o) => o.id !== id);
  saveStore(s);
}

export function receivePartialOrder(orderId: number, receivedQty: number): Order {
  if (!Number.isFinite(receivedQty) || receivedQty <= 0) {
    throw new Error("Teslim alınan miktar 0'dan büyük olmalıdır.");
  }
  const s = loadStore();
  const order = s.orders.find((o) => o.id === orderId);
  if (!order) throw new Error("Sipariş bulunamadı.");
  const prevDelivered = order.delivered_quantity || 0;
  const newDelivered = Number((prevDelivered + receivedQty).toFixed(4));
  order.delivered_quantity = newDelivered;
  order.status = newDelivered >= order.quantity ? "Teslim Alındı" : "Yolda";

  const mat = s.materials.find((m) => m.id === order.material_id);
  if (mat) {
    mat.stock = Number((mat.stock + receivedQty).toFixed(4));
    mat.is_critical = mat.min_stock > 0 && mat.stock <= mat.min_stock;
    s.movements.unshift({
      id: s.nextId++,
      type: "in",
      material_id: mat.id,
      material_name: mat.name,
      material_unit: mat.unit,
      site_id: order.site_id,
      site_name: order.site_name,
      staff_id: order.ordered_by_staff_id,
      staff_name: order.ordered_by_name,
      requested_by: order.requested_by || "",
      quantity: receivedQty,
      note: `Sipariş #${order.id} kısmi teslim (${newDelivered}/${order.quantity})`,
      created_at: nowIso(),
    });
  }
  saveStore(s);
  return order;
}

export function deleteStaff(id: number): void {
  const s = loadStore();
  s.staff = s.staff.filter((x) => x.id !== id);
  saveStore(s);
}

export function resetAllData(): void {
  const s = loadStore();
  s.sites = [];
  s.materials = [];
  s.movements = [];
  s.orders = [];
  saveStore(s);
}

export function addMovementsBatch(input: {
  type: "in" | "out" | "return";
  depot_id?: number;
  site_id: number | null;
  staff_id: number | null;
  requested_by?: string;
  note: string | null;
  items: { material_id: number; quantity: number }[];
}): Movement[] {
  const s = loadStore();
  if (!input.items.length) throw new Error("En az bir malzeme satırı eklemelisiniz.");
  for (const item of input.items) {
    if (!Number.isFinite(item.quantity) || item.quantity <= 0) {
      throw new Error("Miktar 0'dan büyük geçerli bir sayı olmalıdır.");
    }
  }

  // Check stock first for 'out'
  if (input.type === "out") {
    const needed = new Map<number, number>();
    for (const item of input.items) {
      needed.set(item.material_id, (needed.get(item.material_id) || 0) + item.quantity);
    }
    for (const [matId, qty] of needed.entries()) {
      const mat = s.materials.find((m) => m.id === matId);
      if (!mat) throw new Error("Malzeme bulunamadı.");
      if (mat.stock < qty) {
        throw new Error(`Yetersiz stok: ${mat.name} (Mevcut: ${mat.stock} ${mat.unit}, İstenen: ${qty})`);
      }
    }
  }

  const site = input.site_id ? s.sites.find((x) => x.id === input.site_id) : null;
  const staff = input.staff_id ? s.staff.find((x) => x.id === input.staff_id) : null;
  const created: Movement[] = [];

  const depotList = s.depots && s.depots.length > 0 ? s.depots : [{ id: 1, name: "Ana Depo", type: "Depo" as const }];
  const depot = depotList.find((d) => d.id === (input.depot_id || 1)) || depotList[0];

  for (const item of input.items) {
    const mat = s.materials.find((m) => m.id === item.material_id);
    if (!mat) throw new Error("Malzeme bulunamadı.");
    if (!mat.depot_stocks) mat.depot_stocks = { 1: mat.stock };
    const curDepotStock = mat.depot_stocks[depot.id] ?? (depot.id === 1 ? mat.stock : 0);
    if (input.type === "out") {
      mat.stock = Number((mat.stock - item.quantity).toFixed(4));
      mat.depot_stocks[depot.id] = Number((curDepotStock - item.quantity).toFixed(4));
    } else {
      mat.stock = Number((mat.stock + item.quantity).toFixed(4));
      mat.depot_stocks[depot.id] = Number((curDepotStock + item.quantity).toFixed(4));
    }
    const uPrice = mat.unit_price || 0;
    const mv: Movement = {
      id: s.nextId++,
      type: input.type,
      depot_id: depot.id,
      depot_name: depot.name,
      material_id: mat.id,
      material_name: mat.name,
      material_unit: mat.unit,
      site_id: site ? site.id : null,
      site_name: site ? site.name : null,
      staff_id: staff ? staff.id : null,
      staff_name: staff ? staff.name : null,
      requested_by: input.requested_by?.trim() || "",
      quantity: item.quantity,
      unit_price: uPrice,
      total_cost: Number((uPrice * item.quantity).toFixed(2)),
      note: input.note?.trim() || "",
      created_at: nowIso(),
    };
    s.movements.unshift(mv);
    created.push(mv);
  }

  saveStore(s);
  return created;
}

export function transferBetweenSites(input: {
  from_site_id: number;
  to_site_id: number;
  staff_id: number | null;
  requested_by?: string;
  note: string | null;
  items: { material_id: number; quantity: number }[];
}): Movement[] {
  if (!input.from_site_id || !input.to_site_id) {
    throw new Error("Kaynak ve hedef şantiye seçilmelidir.");
  }
  if (input.from_site_id === input.to_site_id) {
    throw new Error("Kaynak ve hedef şantiye aynı olamaz.");
  }
  if (!input.items.length) throw new Error("En az bir malzeme satırı eklemelisiniz.");
  for (const item of input.items) {
    if (!Number.isFinite(item.quantity) || item.quantity <= 0) {
      throw new Error("Transfer miktarı 0'dan büyük olmalıdır.");
    }
  }

  const s = loadStore();
  const fromSite = s.sites.find((x) => x.id === input.from_site_id);
  const toSite = s.sites.find((x) => x.id === input.to_site_id);
  if (!fromSite || !toSite) throw new Error("Şantiye bulunamadı.");
  const staff = input.staff_id ? s.staff.find((x) => x.id === input.staff_id) : null;
  const created: Movement[] = [];

  for (const item of input.items) {
    const mat = s.materials.find((m) => m.id === item.material_id);
    if (!mat) throw new Error("Malzeme bulunamadı.");
    const baseNote = input.note?.trim() ? ` (${input.note.trim()})` : "";
    const mvReturn: Movement = {
      id: s.nextId++,
      type: "return",
      material_id: mat.id,
      material_name: mat.name,
      material_unit: mat.unit,
      site_id: fromSite.id,
      site_name: fromSite.name,
      staff_id: staff ? staff.id : null,
      staff_name: staff ? staff.name : null,
      requested_by: input.requested_by?.trim() || "",
      quantity: item.quantity,
      note: `Transfer → ${toSite.name}${baseNote}`,
      created_at: nowIso(),
    };
    const mvOut: Movement = {
      id: s.nextId++,
      type: "out",
      material_id: mat.id,
      material_name: mat.name,
      material_unit: mat.unit,
      site_id: toSite.id,
      site_name: toSite.name,
      staff_id: staff ? staff.id : null,
      staff_name: staff ? staff.name : null,
      requested_by: input.requested_by?.trim() || "",
      quantity: item.quantity,
      note: `Transfer ← ${fromSite.name}${baseNote}`,
      created_at: nowIso(),
    };
    s.movements.unshift(mvOut, mvReturn);
    created.push(mvReturn, mvOut);
  }
  saveStore(s);
  return created;
}

export interface SiteMaterialSummaryRow {
  material_id: number;
  material_name: string;
  material_unit: string;
  total_out: number;
  total_return: number;
  net_remaining: number;
  net_cost: number;
}

export function getSiteMaterialSummary(siteId: number): SiteMaterialSummaryRow[] {
  const s = loadStore();
  const map = new Map<number, SiteMaterialSummaryRow>();
  for (const mv of s.movements) {
    if (mv.site_id !== siteId) continue;
    if (mv.type !== "out" && mv.type !== "return") continue;
    const mat = s.materials.find((m) => m.id === mv.material_id);
    const unitPrice = mv.unit_price ?? mat?.unit_price ?? 0;
    const existing = map.get(mv.material_id) || {
      material_id: mv.material_id,
      material_name: mv.material_name || `#${mv.material_id}`,
      material_unit: mv.material_unit || "",
      total_out: 0,
      total_return: 0,
      net_remaining: 0,
      net_cost: 0,
    };
    if (mv.type === "out") existing.total_out += mv.quantity;
    else existing.total_return += mv.quantity;
    existing.net_remaining = Number((existing.total_out - existing.total_return).toFixed(4));
    existing.net_cost = Number((existing.net_remaining * unitPrice).toFixed(2));
    map.set(mv.material_id, existing);
  }
  return Array.from(map.values()).sort((a, b) => b.net_remaining - a.net_remaining);
}

export function createQuickOrderFromCritical(
  materialId: number,
  staffId: number | null,
  requestedBy?: string
): Order {
  const s = loadStore();
  const mat = s.materials.find((m) => m.id === materialId);
  if (!mat) throw new Error("Malzeme bulunamadı.");
  const qty = Math.max(1, Math.ceil(mat.min_stock * 2 - mat.stock));
  return addOrder({
    material_id: mat.id,
    site_id: null,
    ordered_by_staff_id: staffId,
    requested_by: requestedBy || "Kritik Stok Uyarısı",
    quantity: qty,
    note: `Kritik stok takviyesi (Mevcut: ${mat.stock}, Eşik: ${mat.min_stock})`,
  });
}

export function deleteMovement(id: number): void {
  const s = loadStore();
  const idx = s.movements.findIndex((m) => m.id === id);
  if (idx === -1) throw new Error("Hareket bulunamadı.");
  const mv = s.movements[idx];
  const mat = s.materials.find((m) => m.id === mv.material_id);
  if (mat) {
    if (mv.type === "out") {
      mat.stock = Number((mat.stock + mv.quantity).toFixed(4));
    } else {
      if (mat.stock < mv.quantity) {
        throw new Error(`Geri alma için yetersiz stok (${mat.name}: ${mat.stock} ${mat.unit}).`);
      }
      mat.stock = Number((mat.stock - mv.quantity).toFixed(4));
    }
  }
  s.movements.splice(idx, 1);
  saveStore(s);
}

export function addOrder(input: {
  material_id: number;
  site_id: number | null;
  ordered_by_staff_id: number | null;
  requested_by?: string;
  quantity: number;
  note: string | null;
}): Order {
  if (!Number.isFinite(input.quantity) || input.quantity <= 0) {
    throw new Error("Sipariş miktarı 0'dan büyük olmalıdır.");
  }
  const s = loadStore();
  const mat = s.materials.find((m) => m.id === input.material_id);
  if (!mat) throw new Error("Malzeme bulunamadı.");
  const site = input.site_id ? s.sites.find((x) => x.id === input.site_id) : null;
  const staff = input.ordered_by_staff_id ? s.staff.find((x) => x.id === input.ordered_by_staff_id) : null;

  const order: Order = {
    id: s.nextId++,
    material_id: mat.id,
    material_name: mat.name,
    material_unit: mat.unit,
    site_id: site ? site.id : null,
    site_name: site ? site.name : null,
    ordered_by_staff_id: staff ? staff.id : null,
    ordered_by_name: staff ? staff.name : null,
    requested_by: input.requested_by?.trim() || "",
    quantity: input.quantity,
    status: "Sipariş Verildi",
    note: input.note?.trim() || "",
    created_at: nowIso(),
  };
  s.orders.unshift(order);
  saveStore(s);
  return order;
}

export function updateOrderStatus(id: number, status: OrderStatus, createMovement = false): Order {
  const s = loadStore();
  const order = s.orders.find((o) => o.id === id);
  if (!order) throw new Error("Sipariş bulunamadı.");
  order.status = status;

  if (status === "Teslim Alındı" && createMovement) {
    const remaining = Math.max(0, Number((order.quantity - (order.delivered_quantity || 0)).toFixed(4)));
    order.delivered_quantity = order.quantity;
    const mat = s.materials.find((m) => m.id === order.material_id);
    if (mat && remaining > 0) {
      mat.stock = Number((mat.stock + remaining).toFixed(4));
      mat.is_critical = mat.min_stock > 0 && mat.stock <= mat.min_stock;
      s.movements.unshift({
        id: s.nextId++,
        type: "in",
        material_id: mat.id,
        material_name: mat.name,
        material_unit: mat.unit,
        site_id: order.site_id,
        site_name: order.site_name,
        staff_id: order.ordered_by_staff_id,
        staff_name: order.ordered_by_name,
        requested_by: order.requested_by || "",
        quantity: remaining,
        note: `Sipariş #${order.id} teslim alındı`,
        created_at: nowIso(),
      });
    }
  }

  saveStore(s);
  return order;
}

export function buildMovementsCsv(rows: Movement[]): string {
  const typeLabel = (t: Movement["type"]) =>
    t === "in" ? "Giriş" : t === "out" ? "Şantiyeye Çıkış" : "Şantiyeden İade";

  const escape = (v: string | number | null | undefined) => {
    let str = String(v ?? "");
    if (/^[=+\-@\t\r]/.test(str)) {
      str = `'${str}`;
    }
    return `"${str.replace(/"/g, '""')}"`;
  };

  const header = ["ID", "Tarih", "İşlem Tipi", "Malzeme", "Miktar", "Birim", "Şantiye", "İşlemi Yapan", "İsteyen Kişi", "Not"].join(";");
  const lines = rows.map((r) =>
    [
      r.id,
      r.created_at,
      typeLabel(r.type),
      r.material_name,
      r.quantity,
      r.material_unit,
      r.site_name || "Merkez Depo",
      r.staff_name || "-",
      r.requested_by || "-",
      r.note || "",
    ]
      .map(escape)
      .join(";")
  );

  return "\uFEFF" + [header, ...lines].join("\r\n");
}

export function downloadMovementsCsv(siteId?: string, startDate?: string, endDate?: string): void {
  const s = loadStore();
  let rows = s.movements;
  if (siteId) {
    const sid = Number(siteId);
    rows = rows.filter((r) => r.site_id === sid);
  }
  if (startDate) {
    rows = rows.filter((r) => r.created_at.slice(0, 10) >= startDate);
  }
  if (endDate) {
    rows = rows.filter((r) => r.created_at.slice(0, 10) <= endDate);
  }

  const csv = buildMovementsCsv(rows);
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `ysr-depo-hareketler-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

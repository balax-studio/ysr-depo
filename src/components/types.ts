export type NavTab = "dashboard" | "movements" | "orders" | "materials" | "sites" | "tools";

export type ToolStatus = "Depoda" | "Şantiyede" | "Bakımda";

export interface ToolAsset {
  id: number;
  name: string;
  serial_no: string;
  status: ToolStatus;
  site_id: number | null;
  site_name: string | null;
  staff_name: string;
  note: string;
  updated_at: string;
}

export interface Supplier {
  id: number;
  name: string;
  contact_name: string;
  phone: string;
  category: string;
  note: string;
}

export interface Staff {
  id: number;
  name: string;
  role: string;
  phone: string;
  created_at?: string;
}

export interface Depot {
  id: number;
  name: string;
  type: "Depo" | "Araç";
}

export interface Material {
  id: number;
  code?: string;
  brand?: string;
  shelf?: string;
  unit_price?: number;
  depot_stocks?: Record<number, number>;
  name: string;
  unit: string;
  stock: number;
  min_stock: number;
  is_critical: boolean;
  created_at: string;
}

export interface Site {
  id: number;
  name: string;
  location: string;
  archived?: boolean;
  created_at?: string;
}

export type MovementType = "in" | "out" | "return";

export interface Movement {
  id: number;
  type: MovementType;
  site_id: number | null;
  depot_id?: number;
  depot_name?: string;
  material_id: number;
  quantity: number;
  unit_price?: number;
  total_cost?: number;
  staff_id: number | null;
  note: string;
  created_at: string;
  material_name?: string;
  material_unit?: string;
  site_name?: string | null;
  staff_name?: string | null;
  requested_by?: string;
}

export type OrderStatus = "Sipariş Verildi" | "Yolda" | "Teslim Alındı" | "İptal";

export interface Order {
  id: number;
  material_id: number;
  site_id: number | null;
  ordered_by_staff_id: number | null;
  quantity: number;
  delivered_quantity?: number;
  status: OrderStatus;
  note: string;
  created_at: string;
  material_name?: string;
  material_unit?: string;
  site_name?: string | null;
  ordered_by_name?: string | null;
  requested_by?: string;
}

export const MOVEMENT_LABELS: Record<MovementType, string> = {
  in: "Giriş",
  out: "Çıkış",
  return: "İade",
};

export function formatDateTime(iso: string): string {
  if (!iso) return "-";
  const d = new Date(iso.includes("T") ? iso : iso.replace(" ", "T") + "Z");
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString("tr-TR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function isToday(iso: string): boolean {
  if (!iso) return false;
  const d = new Date(iso.includes("T") ? iso : iso.replace(" ", "T") + "Z");
  if (Number.isNaN(d.getTime())) return false;
  const now = new Date();
  return (
    d.getFullYear() === now.getFullYear() &&
    d.getMonth() === now.getMonth() &&
    d.getDate() === now.getDate()
  );
}

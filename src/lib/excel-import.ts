import * as XLSX from "xlsx";
import type { Material } from "@/components/types";

export interface ImportPreviewRow {
  rowIndex: number;
  code: string;
  brand: string;
  name: string;
  unit: string;
  stock: number;
  min_stock: number;
  matchType: "code" | "name" | "new";
  targetMaterialId: number | null; // null = yeni malzeme olarak ekle
}

export function normalizeTr(val: string): string {
  return val
    .toLowerCase()
    .replace(/ç/g, "c")
    .replace(/ğ/g, "g")
    .replace(/ı/g, "i")
    .replace(/i̇/g, "i")
    .replace(/ö/g, "o")
    .replace(/ş/g, "s")
    .replace(/ü/g, "u")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function pickField(obj: Record<string, unknown>, keys: string[]): string {
  for (const k of Object.keys(obj)) {
    const nk = normalizeTr(k);
    if (keys.some((target) => nk === target || nk.includes(target))) {
      return String(obj[k] ?? "").trim();
    }
  }
  return "";
}

function toNum(val: string, fallback = 0): number {
  if (!val) return fallback;
  const cleaned = val.replace(",", ".").replace(/[^0-9.-]/g, "");
  const n = Number(cleaned);
  return Number.isFinite(n) && n >= 0 ? n : fallback;
}

export async function parseMaterialExcel(
  file: File,
  existingMaterials: Material[]
): Promise<ImportPreviewRow[]> {
  const buf = await file.arrayBuffer();
  const wb = XLSX.read(buf, { type: "array" });
  const sheetName = wb.SheetNames[0];
  if (!sheetName) throw new Error("Excel dosyasında sayfa bulunamadı.");

  const sheet = wb.Sheets[sheetName];
  const rawRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: "" });
  if (rawRows.length === 0) {
    throw new Error("Excel dosyası boş görünüyor.");
  }

  const byCode = new Map<string, Material>();
  const byName = new Map<string, Material>();
  for (const m of existingMaterials) {
    if (m.code) byCode.set(m.code.trim().toUpperCase(), m);
    byName.set(normalizeTr(m.name), m);
  }

  const result: ImportPreviewRow[] = [];
  rawRows.forEach((row, idx) => {
    const code = pickField(row, ["kod", "code", "sku", "malzeme kodu"]).toUpperCase();
    const brand = pickField(row, ["marka", "brand"]);
    const name = pickField(row, ["malzeme adi", "malzeme", "ad", "isim", "name", "urun"]);
    if (!name && !code) return;

    const unit = pickField(row, ["birim", "unit"]) || "Adet";
    const stock = toNum(pickField(row, ["mevcut stok", "stok", "miktar", "stock", "qty"]), 0);
    const minStock = toNum(pickField(row, ["kritik esik", "kritik", "min stok", "min_stock"]), 0);

    let matchType: ImportPreviewRow["matchType"] = "new";
    let targetMaterialId: number | null = null;

    if (code && byCode.has(code)) {
      matchType = "code";
      targetMaterialId = byCode.get(code)!.id;
    } else if (name && byName.has(normalizeTr(name))) {
      matchType = "name";
      targetMaterialId = byName.get(normalizeTr(name))!.id;
    }

    result.push({
      rowIndex: idx + 2,
      code,
      brand,
      name: name || (targetMaterialId ? existingMaterials.find((m) => m.id === targetMaterialId)?.name || code : code),
      unit,
      stock,
      min_stock: minStock,
      matchType,
      targetMaterialId,
    });
  });

  if (result.length === 0) {
    throw new Error("Geçerli malzeme satırı bulunamadı. Sütun adları: Kod, Malzeme Adı, Birim, Stok, Kritik Eşik.");
  }
  return result;
}

export function downloadMaterialTemplateXlsx(materials: Material[]): void {
  const rows = materials.map((m) => ({
    Kod: m.code || `MLZ-${m.id}`,
    Marka: m.brand || "",
    "Malzeme Adı": m.name,
    Birim: m.unit,
    "Mevcut Stok": m.stock,
    "Kritik Eşik": m.min_stock,
  }));

  const ws = XLSX.utils.json_to_sheet(rows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "Malzemeler");
  XLSX.writeFile(wb, `ysr-depo-malzeme-sablonu.xlsx`);
}

export function downloadMovementTemplateXlsx(materials: Material[]): void {
  const rows = materials.map((m) => ({
    Kod: m.code || `MLZ-${m.id}`,
    Marka: m.brand || "",
    "Malzeme Adı": m.name,
    Birim: m.unit,
    Miktar: "",
  }));

  const ws = XLSX.utils.json_to_sheet(rows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "Sevkiyat");
  XLSX.writeFile(wb, `ysr-depo-sevkiyat-sablonu.xlsx`);
}

export async function parseMovementExcel(
  file: File,
  existingMaterials: Material[]
): Promise<{
  matched: { material_id: number; quantity: number }[];
  unmatched: string[];
}> {
  const buf = await file.arrayBuffer();
  const wb = XLSX.read(buf, { type: "array" });
  const sheetName = wb.SheetNames[0];
  if (!sheetName) throw new Error("Excel dosyasında sayfa bulunamadı.");

  const sheet = wb.Sheets[sheetName];
  const rawRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: "" });
  if (rawRows.length === 0) throw new Error("Excel dosyası boş görünüyor.");

  const byCode = new Map<string, Material>();
  const byName = new Map<string, Material>();
  for (const m of existingMaterials) {
    if (m.code) byCode.set(m.code.trim().toUpperCase(), m);
    byName.set(normalizeTr(m.name), m);
  }

  const matched: { material_id: number; quantity: number }[] = [];
  const unmatched: string[] = [];

  for (const row of rawRows) {
    const code = pickField(row, ["kod", "code", "sku", "malzeme kodu"]).toUpperCase();
    const brand = pickField(row, ["marka", "brand"]);
    const name = pickField(row, ["malzeme adi", "malzeme", "ad", "isim", "name", "urun"]);
    const qty = toNum(pickField(row, ["miktar", "adet", "qty", "stok"]), 0);
    if (qty <= 0) continue;

    const mat =
      (code && byCode.get(code)) ||
      (name && byName.get(normalizeTr(name))) ||
      null;

    if (mat) {
      matched.push({ material_id: mat.id, quantity: qty });
    } else if (name || code) {
      unmatched.push(name || code);
    }
  }

  if (matched.length === 0 && unmatched.length === 0) {
    throw new Error("Miktarı 0'dan büyük geçerli bir satır bulunamadı.");
  }

  return { matched, unmatched };
}

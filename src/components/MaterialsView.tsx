"use client";

import React, { useState } from "react";
import {
  addMaterial,
  applyMaterialImport,
  deleteMaterial,
  updateMaterial,
  updateMaterialMinStock,
} from "@/lib/local-store";
import {
  downloadMaterialTemplateXlsx,
  normalizeTr,
  parseMaterialExcel,
  type ImportPreviewRow,
} from "@/lib/excel-import";
import { Material } from "./types";

interface MaterialsViewProps {
  materials: Material[];
  onMaterialCreated: () => Promise<void>;
}

export default function MaterialsView({
  materials,
  onMaterialCreated,
}: MaterialsViewProps) {
  const [name, setName] = useState("");
  const [brand, setBrand] = useState("");
  const [shelf, setShelf] = useState("");
  const [unitPrice, setUnitPrice] = useState("");
  const [unit, setUnit] = useState("Adet");
  const [stock, setStock] = useState("0");
  const [minStock, setMinStock] = useState("0");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [brandFilter, setBrandFilter] = useState("");
  const [stockFilter, setStockFilter] = useState<"all" | "in_stock" | "critical">("all");
  const [visibleLimit, setVisibleLimit] = useState(100);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editStock, setEditStock] = useState<string>("");
  const [editMinStock, setEditMinStock] = useState<string>("");
  const [savingEdit, setSavingEdit] = useState(false);
  const [importRows, setImportRows] = useState<ImportPreviewRow[] | null>(null);
  const [importMsg, setImportMsg] = useState<string | null>(null);

  async function handleExcelSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    setImportMsg(null);
    try {
      const parsed = await parseMaterialExcel(file, materials);
      setImportRows(parsed);
    } catch (err) {
      setError((err as Error).message || "Excel dosyası okunamadı.");
    } finally {
      e.target.value = "";
    }
  }

  async function handleConfirmImport() {
    if (!importRows) return;
    const res = applyMaterialImport(importRows);
    setImportRows(null);
    setImportMsg(
      `İçe aktarma tamamlandı: ${res.updated} malzeme güncellendi, ${res.created} yeni malzeme eklendi.`
    );
    await onMaterialCreated();
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!name.trim() || !unit.trim()) {
      setError("Malzeme adı ve birimi zorunludur.");
      return;
    }

    setSubmitting(true);
    try {
      addMaterial(
        name.trim(),
        unit.trim(),
        Number(stock || 0),
        Number(minStock || 0),
        undefined,
        brand.trim(),
        shelf.trim(),
        Number(unitPrice || 0)
      );
      setName("");
      setBrand("");
      setShelf("");
      setUnitPrice("");
      setStock("0");
      setMinStock("0");
      await onMaterialCreated();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleSaveMinStock(m: Material) {
    const newStock = Number(editStock);
    const newMin = Number(editMinStock);
    if (Number.isNaN(newStock) || newStock < 0 || Number.isNaN(newMin) || newMin < 0) {
      setError("Stok ve kritik eşik 0 veya daha büyük olmalıdır.");
      return;
    }
    setSavingEdit(true);
    setError(null);
    try {
      updateMaterial(m.id, {
        code: m.code || `MLZ-${m.id}`,
        name: m.name,
        unit: m.unit,
        stock: newStock,
        min_stock: newMin,
      });
      setEditingId(null);
      await onMaterialCreated();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSavingEdit(false);
    }
  }

  const brandCounts = materials.reduce<Record<string, number>>((acc, m) => {
    const b = (m.brand || "").trim();
    if (b) acc[b] = (acc[b] || 0) + 1;
    return acc;
  }, {});
  const brands = Object.keys(brandCounts).sort((a, b) => a.localeCompare(b, "tr"));

  const filtered = materials.filter((m) => {
    if (brandFilter && (m.brand || "") !== brandFilter) return false;
    if (stockFilter === "in_stock" && m.stock <= 0) return false;
    if (stockFilter === "critical" && !m.is_critical) return false;
    const tokens = normalizeTr(search).split(" ").filter(Boolean);
    if (tokens.length === 0) return true;
    const hay = normalizeTr(`${m.code || ""} ${m.brand || ""} ${m.name} ${m.unit}`);
    return tokens.every((t) => hay.includes(t));
  });
  const visibleMaterials = filtered.slice(0, visibleLimit);

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-2xl font-bold text-[#18191B] tracking-tight">
          Malzemeler &amp; Stok
        </h2>
        <p className="text-sm text-[#4B4E54]">
          Depo malzeme kataloğu, mevcut stok miktarları ve kritik eşik takibi
        </p>
      </div>

      {/* Yeni Malzeme Ekleme */}
      <section className="bg-white border border-[#D6D3CD] rounded-[6px] p-4 sm:p-6">
        <h3 className="font-display font-bold text-base text-[#18191B] mb-4">
          Yeni Malzeme Ekle
        </h3>
        <form
          onSubmit={handleCreate}
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 items-end"
        >
          <div className="lg:col-span-2">
            <label className="block text-xs font-semibold text-[#4B4E54] mb-1">
              Malzeme Adı *
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Örn: Nervürlü İnşaat Demiri Ø12"
              className="w-full min-h-[44px] px-3 rounded-[4px] bg-white border border-[#9E9A93] text-sm text-[#18191B] focus:outline-none focus:border-[#D9531E]"
              required
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#4B4E54] mb-1">
              Marka
            </label>
            <input
              type="text"
              value={brand}
              onChange={(e) => setBrand(e.target.value)}
              placeholder="Örn: GF Hakan / Duyar"
              className="w-full min-h-[44px] px-3 rounded-[4px] bg-white border border-[#9E9A93] text-sm text-[#18191B] focus:outline-none focus:border-[#D9531E]"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#4B4E54] mb-1">
              Raf / Göz
            </label>
            <input
              type="text"
              value={shelf}
              onChange={(e) => setShelf(e.target.value)}
              placeholder="Örn: A2-R3"
              className="w-full min-h-[44px] px-3 rounded-[4px] bg-white border border-[#9E9A93] text-sm font-mono text-[#18191B] focus:outline-none focus:border-[#D9531E]"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#4B4E54] mb-1">
              Birim Fiyat (₺)
            </label>
            <input
              type="number"
              step="any"
              min="0"
              value={unitPrice}
              onChange={(e) => setUnitPrice(e.target.value)}
              placeholder="0"
              className="w-full min-h-[44px] px-3 rounded-[4px] bg-white border border-[#9E9A93] text-sm font-mono text-[#18191B] focus:outline-none focus:border-[#D9531E]"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#4B4E54] mb-1">
              Birim *
            </label>
            <input
              type="text"
              value={unit}
              onChange={(e) => setUnit(e.target.value)}
              placeholder="Adet, Ton, m³..."
              className="w-full min-h-[44px] px-3 rounded-[4px] bg-white border border-[#9E9A93] text-sm text-[#18191B] focus:outline-none focus:border-[#D9531E]"
              required
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#4B4E54] mb-1">
              Başlangıç Stok
            </label>
            <input
              type="number"
              step="any"
              min="0"
              value={stock}
              onChange={(e) => setStock(e.target.value)}
              className="w-full min-h-[44px] px-3 rounded-[4px] bg-white border border-[#9E9A93] text-sm font-mono tabular-nums text-[#18191B] focus:outline-none focus:border-[#D9531E]"
            />
          </div>

          <div className="flex gap-2 items-end">
            <div className="flex-1">
              <label className="block text-xs font-semibold text-[#4B4E54] mb-1">
                Kritik Eşik
              </label>
              <input
                type="number"
                step="any"
                min="0"
                value={minStock}
                onChange={(e) => setMinStock(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-[4px] bg-white border border-[#9E9A93] text-sm font-mono tabular-nums text-[#18191B] focus:outline-none focus:border-[#D9531E]"
              />
            </div>
            <button
              type="submit"
              disabled={submitting}
              className="min-h-[44px] px-5 rounded-[4px] bg-[#D9531E] hover:bg-[#B84214] disabled:opacity-50 text-white text-sm font-semibold transition-colors shrink-0"
            >
              {submitting ? "..." : "Ekle"}
            </button>
          </div>
        </form>
        {error && (
          <div className="mt-3 p-3 rounded-[4px] bg-[#FEE2E2] border border-[#FCA5A5] text-sm text-[#B91C1C]">
            {error}
          </div>
        )}
        {importMsg && (
          <div className="mt-3 p-3 rounded-[4px] bg-[#DCFCE7] border border-[#86EFAC] text-sm text-[#15803D]">
            {importMsg}
          </div>
        )}
      </section>

      {/* Excel / CSV Akıllı İçe Aktarma */}
      <section className="bg-white border border-[#D6D3CD] rounded-[6px] p-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="font-display font-bold text-base text-[#18191B]">
              Excel / CSV ile Toplu Malzeme İçe Aktar
            </h3>
            <p className="text-xs text-[#6E7178] mt-0.5">
              İsim karışıklığını önlemek için önce şablonu indirin; sistem Kod ve normalize edilmiş isimle otomatik eşleştirip önizleme sunar.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => downloadMaterialTemplateXlsx(materials)}
              className="min-h-[44px] px-4 rounded-[4px] bg-[#EAE8E3] hover:bg-[#D6D3CD] text-[#18191B] border border-[#D6D3CD] text-sm font-semibold transition-colors"
            >
              Şablon Excel İndir (.xlsx)
            </button>
            <label className="min-h-[44px] px-4 rounded-[4px] bg-[#18191B] hover:bg-[#2E3035] text-white text-sm font-semibold inline-flex items-center cursor-pointer transition-colors">
              Excel / CSV Seç
              <input
                type="file"
                accept=".xlsx,.xls,.csv"
                onChange={handleExcelSelect}
                className="hidden"
              />
            </label>
          </div>
        </div>

        {importRows && (
          <div className="mt-4 border-t border-[#D6D3CD] pt-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-3">
              <div className="text-sm font-semibold text-[#18191B]">
                Önizleme ({importRows.length} satır) — Eşleştirmeleri kontrol edip onaylayın:
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setImportRows(null)}
                  className="min-h-[38px] px-3 rounded-[4px] bg-[#EAE8E3] text-[#18191B] text-xs font-semibold"
                >
                  İptal
                </button>
                <button
                  type="button"
                  onClick={handleConfirmImport}
                  className="min-h-[38px] px-4 rounded-[4px] bg-[#D9531E] hover:bg-[#B84315] text-white text-xs font-semibold"
                >
                  Onayla ve İçe Aktar
                </button>
              </div>
            </div>
            <div className="overflow-x-auto border border-[#D6D3CD] rounded-[4px]">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-[#F4F3F0] border-b border-[#D6D3CD] text-[#4B4E54] uppercase">
                    <th className="py-2 px-3">Kod</th>
                    <th className="py-2 px-3">Excel Adı</th>
                    <th className="py-2 px-3">Stok / Eşik</th>
                    <th className="py-2 px-3">Durum</th>
                    <th className="py-2 px-3">Hedef Malzeme</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#D6D3CD]">
                  {importRows.map((row, idx) => (
                    <tr key={row.rowIndex}>
                      <td className="py-2 px-3 font-mono">{row.code || "-"}</td>
                      <td className="py-2 px-3 font-medium">{row.name} ({row.unit})</td>
                      <td className="py-2 px-3 font-mono">{row.stock} / {row.min_stock}</td>
                      <td className="py-2 px-3">
                        <span
                          className={`px-2 py-0.5 rounded-[2px] font-semibold ${
                            row.matchType === "code"
                              ? "bg-[#DCFCE7] text-[#15803D]"
                              : row.matchType === "name"
                              ? "bg-[#FEF3C7] text-[#B45309]"
                              : "bg-[#E0F2FE] text-[#0369A1]"
                          }`}
                        >
                          {row.matchType === "code"
                            ? "Kod Eşleşti"
                            : row.matchType === "name"
                            ? "İsim Eşleşti"
                            : "Yeni Malzeme"}
                        </span>
                      </td>
                      <td className="py-2 px-3">
                        <select
                          value={row.targetMaterialId ?? "new"}
                          onChange={(e) => {
                            const val = e.target.value === "new" ? null : Number(e.target.value);
                            setImportRows((prev) =>
                              prev
                                ? prev.map((r, i) => (i === idx ? { ...r, targetMaterialId: val } : r))
                                : null
                            );
                          }}
                          className="min-h-[34px] px-2 bg-white border border-[#9E9A93] rounded-[4px] text-xs"
                        >
                          <option value="new">+ Yeni Malzeme Olarak Ekle</option>
                          {materials.map((m) => (
                            <option key={m.id} value={m.id}>
                              [{m.code || `MLZ-${m.id}`}] {m.name}
                            </option>
                          ))}
                        </select>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </section>

      {/* Malzeme Listesi */}
      <section className="bg-white border border-[#D6D3CD] rounded-[6px] overflow-hidden">
        <div className="p-4 bg-[#EAE8E3] border-b border-[#D6D3CD] space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <h3 className="font-display font-bold text-base text-[#18191B]">
              Stok Listesi ({filtered.length})
            </h3>
            <input
              type="search"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setVisibleLimit(100);
              }}
              placeholder="Kod, marka veya malzeme ara..."
              className="min-h-[44px] px-3 rounded-[4px] bg-white border border-[#9E9A93] text-sm text-[#18191B] sm:w-72 focus:outline-none focus:border-[#D9531E]"
            />
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                setBrandFilter("");
                setVisibleLimit(100);
              }}
              className={`min-h-[34px] px-2.5 rounded-[4px] text-xs font-semibold border ${
                brandFilter === ""
                  ? "bg-[#18191B] text-white border-[#18191B]"
                  : "bg-white text-[#4B4E54] border-[#D6D3CD]"
              }`}
            >
              Tümü ({materials.length})
            </button>
            {brands.map((b) => (
              <button
                key={b}
                type="button"
                onClick={() => {
                  setBrandFilter(b);
                  setVisibleLimit(100);
                }}
                className={`min-h-[34px] px-2.5 rounded-[4px] text-xs font-semibold border ${
                  brandFilter === b
                    ? "bg-[#D9531E] text-white border-[#D9531E]"
                    : "bg-white text-[#4B4E54] border-[#D6D3CD]"
                }`}
              >
                {b} ({brandCounts[b]})
              </button>
            ))}
            <span className="hidden sm:inline mx-1 text-[#9E9A93]">|</span>
            <div className="flex flex-wrap items-center gap-1.5 w-full sm:w-auto">
              {(
                [
                  { id: "all", label: "Tüm Stoklar" },
                  { id: "in_stock", label: "Stokta Var (>0)" },
                  { id: "critical", label: "Kritik Stok" },
                ] as const
              ).map((sf) => (
                <button
                  key={sf.id}
                  type="button"
                  onClick={() => {
                    setStockFilter(sf.id);
                    setVisibleLimit(100);
                  }}
                  className={`min-h-[34px] px-2.5 rounded-[4px] text-xs font-semibold border ${
                    stockFilter === sf.id
                      ? "bg-[#0F766E] text-white border-[#0F766E]"
                      : "bg-white text-[#4B4E54] border-[#D6D3CD]"
                  }`}
                >
                  {sf.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#D6D3CD] bg-[#F4F3F0] text-xs font-semibold uppercase tracking-wider text-[#4B4E54]">
                <th className="py-3 px-4">Malzeme Adı</th>
                <th className="py-3 px-4">Birim</th>
                <th className="py-3 px-4 text-right">Mevcut Stok</th>
                <th className="py-3 px-4 text-right">Kritik Eşik</th>
                <th className="py-3 px-4">Durum</th>
                <th className="py-3 px-4 text-right">İşlem</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#D6D3CD] text-sm">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 px-4 text-center text-[#6E7178]">
                    Malzeme bulunamadı.
                  </td>
                </tr>
              ) : (
                visibleMaterials.map((m) => (
                  <tr
                    key={m.id}
                    className={m.is_critical ? "bg-[#FEE2E2]/30" : "hover:bg-[#F4F3F0]/60"}
                  >
                    <td className="py-3 px-4 font-medium text-[#18191B]">
                      <span className="inline-block mr-2 px-1.5 py-0.5 rounded-[2px] bg-[#EAE8E3] text-[#4B4E54] font-mono text-xs">
                        {m.code || `MLZ-${m.id}`}
                      </span>
                      {m.brand && (
                        <span className="inline-block mr-2 px-1.5 py-0.5 rounded-[2px] bg-[#FEF3C7] text-[#B45309] text-xs font-semibold">
                          {m.brand}
                        </span>
                      )}
                      {m.shelf && (
                        <span className="inline-block mr-2 px-1.5 py-0.5 rounded-[2px] bg-[#E0F2FE] text-[#0369A1] font-mono text-xs">
                          Raf: {m.shelf}
                        </span>
                      )}
                      {m.name}
                      {(m.unit_price ?? 0) > 0 && (
                        <span className="ml-2 text-xs font-mono text-[#0F766E]">
                          ({m.unit_price} ₺)
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-[#4B4E54]">{m.unit}</td>
                    <td
                      className={`py-3 px-4 text-right font-mono font-bold tabular-nums ${
                        m.is_critical ? "text-[#B91C1C]" : "text-[#18191B]"
                      }`}
                    >
                      {editingId === m.id ? (
                        <input
                          type="number"
                          step="any"
                          min="0"
                          value={editStock}
                          onChange={(e) => setEditStock(e.target.value)}
                          className="w-24 min-h-[44px] px-2 rounded-[4px] bg-white border border-[#D9531E] text-right font-mono text-sm text-[#18191B]"
                        />
                      ) : (
                        <div className="inline-flex items-center gap-1.5">
                          <span>{m.stock}</span>
                          <button
                            type="button"
                            onClick={async () => {
                              updateMaterial(m.id, {
                                code: m.code || `MLZ-${m.id}`,
                                name: m.name,
                                unit: m.unit,
                                stock: Math.max(0, m.stock - 1),
                                min_stock: m.min_stock,
                              });
                              await onMaterialCreated();
                            }}
                            className="w-7 h-7 rounded-[4px] bg-[#EAE8E3] hover:bg-[#D6D3CD] text-xs font-bold text-[#18191B]"
                          >
                            -1
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              updateMaterial(m.id, {
                                code: m.code || `MLZ-${m.id}`,
                                name: m.name,
                                unit: m.unit,
                                stock: m.stock + 1,
                                min_stock: m.min_stock,
                              });
                              await onMaterialCreated();
                            }}
                            className="w-7 h-7 rounded-[4px] bg-[#EAE8E3] hover:bg-[#D6D3CD] text-xs font-bold text-[#18191B]"
                          >
                            +1
                          </button>
                        </div>
                      )}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-[#6E7178]">
                      {editingId === m.id ? (
                        <input
                          type="number"
                          step="any"
                          min="0"
                          value={editMinStock}
                          onChange={(e) => setEditMinStock(e.target.value)}
                          className="w-24 min-h-[44px] px-2 rounded-[4px] bg-white border border-[#D9531E] text-right font-mono text-sm text-[#18191B]"
                        />
                      ) : (
                        m.min_stock
                      )}
                    </td>
                    <td className="py-3 px-4">
                      {m.is_critical ? (
                        <span className="inline-block px-2 py-0.5 rounded-[2px] bg-[#FEE2E2] text-[#B91C1C] text-xs font-semibold">
                          Kritik
                        </span>
                      ) : (
                        <span className="inline-block px-2 py-0.5 rounded-[2px] bg-[#DCFCE7] text-[#15803D] text-xs font-semibold">
                          Yeterli
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="inline-flex items-center gap-2">
                        {editingId === m.id ? (
                          <button
                            type="button"
                            disabled={savingEdit}
                            onClick={() => handleSaveMinStock(m)}
                            className="min-h-[38px] px-3 rounded-[4px] bg-[#15803D] text-white text-xs font-semibold"
                          >
                            Kaydet
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              setEditingId(m.id);
                              setEditStock(String(m.stock));
                              setEditMinStock(String(m.min_stock));
                            }}
                            className="min-h-[38px] px-3 rounded-[4px] bg-[#EAE8E3] hover:bg-[#D6D3CD] text-[#18191B] text-xs font-semibold"
                          >
                            Düzenle
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={async () => {
                            if (!window.confirm(`"${m.name}" malzemesini silmek istediğinize emin misiniz?`)) return;
                            deleteMaterial(m.id);
                            await onMaterialCreated();
                          }}
                          className="min-h-[38px] px-3 rounded-[4px] bg-[#FEF2F2] hover:bg-[#FEE2E2] text-[#B91C1C] border border-[#FCA5A5] text-xs font-semibold"
                        >
                          Sil
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        {filtered.length > visibleLimit && (
          <div className="p-4 border-t border-[#D6D3CD] bg-[#F4F3F0] flex items-center justify-between">
            <span className="text-xs text-[#6E7178]">
              {visibleMaterials.length} / {filtered.length} malzeme gösteriliyor
            </span>
            <button
              type="button"
              onClick={() => setVisibleLimit((v) => v + 200)}
              className="min-h-[40px] px-4 rounded-[4px] bg-[#18191B] hover:bg-[#2E3035] text-white text-xs font-semibold"
            >
              Daha Fazla Göster (+200)
            </button>
          </div>
        )}
      </section>
    </div>
  );
}

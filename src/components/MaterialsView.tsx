"use client";

import React, { useState } from "react";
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
  const [unit, setUnit] = useState("Adet");
  const [stock, setStock] = useState("0");
  const [minStock, setMinStock] = useState("0");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editMinStock, setEditMinStock] = useState<string>("");
  const [savingEdit, setSavingEdit] = useState(false);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!name.trim() || !unit.trim()) {
      setError("Malzeme adı ve birimi zorunludur.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/materials", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          unit: unit.trim(),
          stock: Number(stock || 0),
          min_stock: Number(minStock || 0),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Malzeme eklenemedi.");
      setName("");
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
    const val = Number(editMinStock);
    if (Number.isNaN(val) || val < 0) {
      setError("Kritik eşik 0 veya daha büyük olmalıdır.");
      return;
    }
    setSavingEdit(true);
    setError(null);
    try {
      const res = await fetch("/api/materials", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: m.id,
          name: m.name,
          unit: m.unit,
          min_stock: val,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Kritik eşik güncellenemedi.");
      setEditingId(null);
      await onMaterialCreated();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSavingEdit(false);
    }
  }

  const filtered = materials.filter((m) =>
    m.name.toLowerCase().includes(search.trim().toLowerCase())
  );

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
      </section>

      {/* Malzeme Listesi */}
      <section className="bg-white border border-[#D6D3CD] rounded-[6px] overflow-hidden">
        <div className="p-4 bg-[#EAE8E3] border-b border-[#D6D3CD] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h3 className="font-display font-bold text-base text-[#18191B]">
            Stok Listesi ({filtered.length})
          </h3>
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Malzeme ara..."
            className="min-h-[44px] px-3 rounded-[4px] bg-white border border-[#9E9A93] text-sm text-[#18191B] sm:w-64 focus:outline-none focus:border-[#D9531E]"
          />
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
                  <td colSpan={5} className="py-8 px-4 text-center text-[#6E7178]">
                    Malzeme bulunamadı.
                  </td>
                </tr>
              ) : (
                filtered.map((m) => (
                  <tr
                    key={m.id}
                    className={m.is_critical ? "bg-[#FEE2E2]/30" : "hover:bg-[#F4F3F0]/60"}
                  >
                    <td className="py-3 px-4 font-medium text-[#18191B]">{m.name}</td>
                    <td className="py-3 px-4 text-[#4B4E54]">{m.unit}</td>
                    <td
                      className={`py-3 px-4 text-right font-mono font-bold tabular-nums ${
                        m.is_critical ? "text-[#B91C1C]" : "text-[#18191B]"
                      }`}
                    >
                      {m.stock}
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
                        <span className="px-2 py-0.5 rounded-[2px] text-xs font-semibold bg-[#FEE2E2] text-[#B91C1C] border border-[#FCA5A5]">
                          Kritik Stok
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 rounded-[2px] text-xs font-semibold bg-[#CCFBF1] text-[#0F766E] border border-[#5EEAD4]">
                          Yeterli
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      {editingId === m.id ? (
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={savingEdit}
                            onClick={() => handleSaveMinStock(m)}
                            className="min-h-[44px] px-3 rounded-[4px] bg-[#D9531E] hover:bg-[#B84214] text-white text-xs font-semibold"
                          >
                            {savingEdit ? "..." : "Kaydet"}
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingId(null)}
                            className="min-h-[44px] px-3 rounded-[4px] bg-white border border-[#9E9A93] text-xs font-semibold text-[#4B4E54]"
                          >
                            İptal
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            setEditingId(m.id);
                            setEditMinStock(String(m.min_stock));
                          }}
                          className="min-h-[44px] px-3 rounded-[4px] bg-white hover:bg-[#EAE8E3] border border-[#9E9A93] text-xs font-semibold text-[#18191B]"
                        >
                          Kritik Eşik Düzenle
                        </button>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

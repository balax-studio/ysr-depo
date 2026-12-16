"use client";

import React, { useState, useEffect } from "react";
import {
  Material,
  Movement,
  MovementType,
  Site,
  Staff,
  MOVEMENT_LABELS,
  formatDateTime,
} from "./types";

interface MovementsViewProps {
  materials: Material[];
  sites: Site[];
  staffList: Staff[];
  movements: Movement[];
  activeStaffId: number | null;
  onMovementCreated: () => Promise<void>;
}

interface BatchRow {
  key: number;
  material_id: string;
  quantity: string;
}

const TYPE_BADGE: Record<MovementType, string> = {
  in: "bg-[#CCFBF1] text-[#0F766E] border-[#5EEAD4]",
  out: "bg-[#DBEAFE] text-[#1D4ED8] border-[#93C5FD]",
  return: "bg-[#FEF3C7] text-[#B45309] border-[#FCD34D]",
};

export default function MovementsView({
  materials,
  sites,
  staffList,
  movements,
  activeStaffId,
  onMovementCreated,
}: MovementsViewProps) {
  const [type, setType] = useState<MovementType>("out");
  const [siteId, setSiteId] = useState<string>("");
  const [staffId, setStaffId] = useState<string>(activeStaffId ? String(activeStaffId) : "");
  const [note, setNote] = useState<string>("");
  const [rows, setRows] = useState<BatchRow[]>([{ key: 1, material_id: "", quantity: "" }]);
  const [submitting, setSubmitting] = useState(false);
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Quick new material mini-form
  const [showQuickMaterial, setShowQuickMaterial] = useState(false);
  const [qmName, setQmName] = useState("");
  const [qmUnit, setQmUnit] = useState("Adet");
  const [qmStock, setQmStock] = useState("0");
  const [qmMinStock, setQmMinStock] = useState("0");
  const [qmSubmitting, setQmSubmitting] = useState(false);

  // Filters
  const [filterSiteId, setFilterSiteId] = useState<string>("");
  const [filterType, setFilterType] = useState<string>("");
  const [filterDate, setFilterDate] = useState<string>("");
  const [searchQuery, setSearchQuery] = useState<string>("");

  useEffect(() => {
    if (activeStaffId && !staffId) {
      setStaffId(String(activeStaffId));
    }
  }, [activeStaffId, staffId]);

  useEffect(() => {
    if (materials.length > 0) {
      setRows((prev) =>
        prev.map((r, idx) =>
          idx === 0 && !r.material_id ? { ...r, material_id: String(materials[0].id) } : r
        )
      );
    }
  }, [materials]);

  function addRow() {
    setRows((prev) => [
      ...prev,
      {
        key: Date.now() + Math.random(),
        material_id: materials.length > 0 ? String(materials[0].id) : "",
        quantity: "",
      },
    ]);
  }

  function removeRow(key: number) {
    setRows((prev) => (prev.length > 1 ? prev.filter((r) => r.key !== key) : prev));
  }

  function updateRow(key: number, field: "material_id" | "quantity", value: string) {
    setRows((prev) => prev.map((r) => (r.key === key ? { ...r, [field]: value } : r)));
  }

  async function handleQuickMaterialCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!qmName.trim() || !qmUnit.trim()) {
      setError("Hızlı malzeme için ad ve birim zorunludur.");
      return;
    }
    setQmSubmitting(true);
    setError(null);
    try {
      const res = await fetch("/api/materials", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: qmName.trim(),
          unit: qmUnit.trim(),
          stock: Number(qmStock || 0),
          min_stock: Number(qmMinStock || 0),
        }),
      });
      const created = await res.json();
      if (!res.ok) throw new Error(created.error || "Malzeme eklenemedi.");
      await onMovementCreated();
      if (created.id) {
        setRows((prev) => {
          const updated = [...prev];
          updated[updated.length - 1] = {
            ...updated[updated.length - 1],
            material_id: String(created.id),
          };
          return updated;
        });
      }
      setQmName("");
      setQmStock("0");
      setQmMinStock("0");
      setShowQuickMaterial(false);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setQmSubmitting(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);

    const items = rows.map((r) => ({
      material_id: Number(r.material_id),
      quantity: Number(r.quantity),
    }));

    if (items.some((it) => !it.material_id || Number.isNaN(it.quantity) || it.quantity <= 0)) {
      setError("Lütfen tüm satırlarda geçerli malzeme ve pozitif miktar girin.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/movements", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type,
          site_id: siteId ? Number(siteId) : null,
          staff_id: staffId ? Number(staffId) : activeStaffId,
          note: note.trim(),
          items,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Hareket kaydedilemedi.");
      }
      setRows([
        {
          key: Date.now(),
          material_id: materials.length > 0 ? String(materials[0].id) : "",
          quantity: "",
        },
      ]);
      setNote("");
      setSuccessMsg(`${items.length} kalem hareket başarıyla kaydedildi.`);
      await onMovementCreated();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDeleteMovement(id: number) {
    if (!window.confirm("Bu hareketi silmek ve stok etkisini geri almak istediğinize emin misiniz?")) {
      return;
    }
    setDeletingId(id);
    setError(null);
    setSuccessMsg(null);
    try {
      const res = await fetch(`/api/movements?id=${id}`, { method: "DELETE" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Hareket silinemedi.");
      setSuccessMsg(`Hareket #${id} silindi ve stok güncellendi.`);
      await onMovementCreated();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setDeletingId(null);
    }
  }

  const filteredMovements = movements.filter((mv) => {
    if (filterSiteId && String(mv.site_id ?? "") !== filterSiteId) return false;
    if (filterType && mv.type !== filterType) return false;
    if (filterDate) {
      const mvDate = mv.created_at.slice(0, 10);
      if (mvDate !== filterDate) return false;
    }
    if (searchQuery.trim()) {
      const q = searchQuery.trim().toLowerCase();
      const matMatch = (mv.material_name ?? "").toLowerCase().includes(q);
      const noteMatch = (mv.note ?? "").toLowerCase().includes(q);
      if (!matMatch && !noteMatch) return false;
    }
    return true;
  });

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-2xl font-bold text-[#18191B] tracking-tight">
          Depo Hareketleri
        </h2>
        <p className="text-sm text-[#4B4E54]">
          Toplu veya tekli depo girişi, şantiyeye çıkış ve şantiyeden iade kayıtları
        </p>
      </div>

      {/* Kayıt Formu */}
      <section className="bg-white border border-[#D6D3CD] rounded-[6px] p-4 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <h3 className="font-display font-bold text-base text-[#18191B]">
            Yeni Hareket Kaydı
          </h3>
          <button
            type="button"
            onClick={() => setShowQuickMaterial((v) => !v)}
            className="min-h-[44px] px-3 rounded-[4px] bg-[#EAE8E3] hover:bg-[#D6D3CD] text-[#18191B] border border-[#9E9A93] text-xs font-semibold transition-colors"
          >
            {showQuickMaterial ? "Hızlı Malzeme Kapat" : "+ Hızlı Yeni Malzeme"}
          </button>
        </div>

        {/* Inline Quick New Material */}
        {showQuickMaterial && (
          <form
            onSubmit={handleQuickMaterialCreate}
            className="mb-5 p-4 rounded-[4px] bg-[#F4F3F0] border border-[#D6D3CD] grid grid-cols-1 sm:grid-cols-5 gap-3 items-end"
          >
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-[#4B4E54] mb-1">
                Yeni Malzeme Adı *
              </label>
              <input
                type="text"
                value={qmName}
                onChange={(e) => setQmName(e.target.value)}
                placeholder="Örn: Çimento 50kg"
                className="w-full min-h-[44px] px-3 rounded-[4px] bg-white border border-[#9E9A93] text-sm"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#4B4E54] mb-1">
                Birim *
              </label>
              <input
                type="text"
                value={qmUnit}
                onChange={(e) => setQmUnit(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-[4px] bg-white border border-[#9E9A93] text-sm"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#4B4E54] mb-1">
                Başlangıç / Min
              </label>
              <div className="flex gap-1.5">
                <input
                  type="number"
                  min="0"
                  step="any"
                  value={qmStock}
                  onChange={(e) => setQmStock(e.target.value)}
                  placeholder="Stok"
                  className="w-1/2 min-h-[44px] px-2 rounded-[4px] bg-white border border-[#9E9A93] text-sm font-mono tabular-nums"
                />
                <input
                  type="number"
                  min="0"
                  step="any"
                  value={qmMinStock}
                  onChange={(e) => setQmMinStock(e.target.value)}
                  placeholder="Min"
                  className="w-1/2 min-h-[44px] px-2 rounded-[4px] bg-white border border-[#9E9A93] text-sm font-mono tabular-nums"
                />
              </div>
            </div>
            <button
              type="submit"
              disabled={qmSubmitting}
              className="min-h-[44px] px-4 rounded-[4px] bg-[#18191B] hover:bg-[#2E3035] disabled:opacity-50 text-white text-xs font-semibold"
            >
              {qmSubmitting ? "Ekleniyor..." : "Malzemeyi Ekle"}
            </button>
          </form>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Type Selector */}
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-[#4B4E54] mb-2">
              İşlem Tipi
            </label>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  { id: "in", label: "Giriş" },
                  { id: "out", label: "Şantiyeye Çıkış" },
                  { id: "return", label: "Şantiyeden İade" },
                ] as const
              ).map((opt) => {
                const active = type === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setType(opt.id)}
                    className={`min-h-[44px] px-3 rounded-[4px] text-sm font-semibold border transition-colors ${
                      active
                        ? "bg-[#18191B] text-white border-[#18191B]"
                        : "bg-[#F4F3F0] text-[#4B4E54] border-[#D6D3CD] hover:bg-[#EAE8E3]"
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Site, Staff, Note */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#4B4E54] mb-1">
                Şantiye / Hedef
              </label>
              <select
                value={siteId}
                onChange={(e) => setSiteId(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-[4px] bg-white border border-[#9E9A93] text-sm text-[#18191B] focus:outline-none focus:border-[#D9531E]"
              >
                <option value="">Ana Depo</option>
                {sites.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#4B4E54] mb-1">
                İşlemi Yapan
              </label>
              <select
                value={staffId}
                onChange={(e) => setStaffId(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-[4px] bg-white border border-[#9E9A93] text-sm text-[#18191B] focus:outline-none focus:border-[#D9531E]"
              >
                <option value="">Seçilmedi</option>
                {staffList.map((st) => (
                  <option key={st.id} value={st.id}>
                    {st.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#4B4E54] mb-1">
                Not / İrsaliye No
              </label>
              <input
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Örn: İrsaliye #4521"
                className="w-full min-h-[44px] px-3 rounded-[4px] bg-white border border-[#9E9A93] text-sm text-[#18191B] focus:outline-none focus:border-[#D9531E]"
              />
            </div>
          </div>

          {/* Dynamic Material Rows */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="block text-xs font-semibold uppercase tracking-wider text-[#4B4E54]">
                Malzeme Kalemleri ({rows.length})
              </label>
              <button
                type="button"
                onClick={addRow}
                className="min-h-[44px] px-3 rounded-[4px] bg-[#F4F3F0] hover:bg-[#EAE8E3] border border-[#9E9A93] text-xs font-semibold text-[#18191B]"
              >
                + Satır Ekle
              </button>
            </div>

            {rows.map((row) => (
              <div
                key={row.key}
                className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center bg-[#F4F3F0] p-2 rounded-[4px] border border-[#D6D3CD]"
              >
                <div className="sm:col-span-7">
                  <select
                    value={row.material_id}
                    onChange={(e) => updateRow(row.key, "material_id", e.target.value)}
                    className="w-full min-h-[44px] px-3 rounded-[4px] bg-white border border-[#9E9A93] text-sm text-[#18191B] focus:outline-none focus:border-[#D9531E]"
                    required
                  >
                    <option value="">Malzeme Seçin</option>
                    {materials.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.name} (Stok: {m.stock} {m.unit})
                      </option>
                    ))}
                  </select>
                </div>
                <div className="sm:col-span-3">
                  <input
                    type="number"
                    step="any"
                    min="0.01"
                    value={row.quantity}
                    onChange={(e) => updateRow(row.key, "quantity", e.target.value)}
                    placeholder="Miktar"
                    className="w-full min-h-[44px] px-3 rounded-[4px] bg-white border border-[#9E9A93] text-sm font-mono tabular-nums text-[#18191B] focus:outline-none focus:border-[#D9531E]"
                    required
                  />
                </div>
                <div className="sm:col-span-2 flex justify-end">
                  <button
                    type="button"
                    onClick={() => removeRow(row.key)}
                    disabled={rows.length === 1}
                    className="w-full min-h-[44px] px-3 rounded-[4px] bg-white hover:bg-[#FEE2E2] disabled:opacity-40 text-[#B91C1C] border border-[#D6D3CD] text-xs font-semibold"
                  >
                    Sil
                  </button>
                </div>
              </div>
            ))}
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={submitting}
              className="min-h-[44px] px-6 rounded-[4px] bg-[#D9531E] hover:bg-[#B84214] disabled:opacity-50 text-white text-sm font-semibold transition-colors"
            >
              {submitting ? "Kaydediliyor..." : "Hareketleri Kaydet"}
            </button>
          </div>

          {error && (
            <div className="p-3 rounded-[4px] bg-[#FEE2E2] border border-[#FCA5A5] text-sm text-[#B91C1C]">
              {error}
            </div>
          )}
          {successMsg && (
            <div className="p-3 rounded-[4px] bg-[#CCFBF1] border border-[#5EEAD4] text-sm text-[#0F766E]">
              {successMsg}
            </div>
          )}
        </form>
      </section>

      {/* Filtreli Tablo */}
      <section className="bg-white border border-[#D6D3CD] rounded-[6px] overflow-hidden">
        <div className="p-4 bg-[#EAE8E3] border-b border-[#D6D3CD] flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <h3 className="font-display font-bold text-base text-[#18191B]">
            Hareket Geçmişi ({filteredMovements.length})
          </h3>
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Malzeme veya not ara..."
              className="min-h-[44px] px-3 rounded-[4px] bg-white border border-[#9E9A93] text-sm text-[#18191B] sm:w-52"
            />
            <select
              value={filterType}
              onChange={(e) => setFilterType(e.target.value)}
              className="min-h-[44px] px-3 rounded-[4px] bg-white border border-[#9E9A93] text-sm text-[#18191B]"
            >
              <option value="">Tüm Tipler</option>
              <option value="in">Giriş</option>
              <option value="out">Çıkış</option>
              <option value="return">İade</option>
            </select>
            <select
              value={filterSiteId}
              onChange={(e) => setFilterSiteId(e.target.value)}
              className="min-h-[44px] px-3 rounded-[4px] bg-white border border-[#9E9A93] text-sm text-[#18191B]"
            >
              <option value="">Tüm Şantiyeler</option>
              {sites.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
            <input
              type="date"
              value={filterDate}
              onChange={(e) => setFilterDate(e.target.value)}
              className="min-h-[44px] px-3 rounded-[4px] bg-white border border-[#9E9A93] text-sm font-mono text-[#18191B]"
            />
            {(filterType || filterSiteId || filterDate || searchQuery) && (
              <button
                type="button"
                onClick={() => {
                  setFilterType("");
                  setFilterSiteId("");
                  setFilterDate("");
                  setSearchQuery("");
                }}
                className="min-h-[44px] px-3 rounded-[4px] bg-white border border-[#9E9A93] text-xs font-semibold text-[#4B4E54] hover:text-[#18191B]"
              >
                Temizle
              </button>
            )}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#D6D3CD] bg-[#F4F3F0] text-xs font-semibold uppercase tracking-wider text-[#4B4E54]">
                <th className="py-3 px-4">Tip</th>
                <th className="py-3 px-4">Malzeme</th>
                <th className="py-3 px-4 text-right">Miktar</th>
                <th className="py-3 px-4">Şantiye</th>
                <th className="py-3 px-4">Personel</th>
                <th className="py-3 px-4">Not</th>
                <th className="py-3 px-4">Tarih</th>
                <th className="py-3 px-4 text-right">İşlem</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#D6D3CD] text-sm">
              {filteredMovements.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-8 px-4 text-center text-[#6E7178]">
                    Kayıt bulunamadı.
                  </td>
                </tr>
              ) : (
                filteredMovements.map((mv) => (
                  <tr key={mv.id} className="hover:bg-[#F4F3F0]/60">
                    <td className="py-3 px-4 whitespace-nowrap">
                      <span
                        className={`px-2 py-0.5 rounded-[2px] text-xs font-semibold border ${
                          TYPE_BADGE[mv.type] ?? "bg-[#EAE8E3] text-[#18191B] border-[#D6D3CD]"
                        }`}
                      >
                        {MOVEMENT_LABELS[mv.type] ?? mv.type}
                      </span>
                    </td>
                    <td className="py-3 px-4 font-medium text-[#18191B]">
                      {mv.material_name ?? `#${mv.material_id}`}
                    </td>
                    <td className="py-3 px-4 text-right font-mono font-semibold tabular-nums whitespace-nowrap">
                      {mv.type === "out" ? "-" : "+"}
                      {mv.quantity} {mv.material_unit ?? ""}
                    </td>
                    <td className="py-3 px-4 text-[#4B4E54]">
                      {mv.site_name ?? "Ana Depo"}
                    </td>
                    <td className="py-3 px-4 text-[#4B4E54]">{mv.staff_name ?? "-"}</td>
                    <td className="py-3 px-4 text-[#6E7178] max-w-[200px] truncate">
                      {mv.note || "-"}
                    </td>
                    <td className="py-3 px-4 font-mono text-xs tabular-nums text-[#6E7178] whitespace-nowrap">
                      {formatDateTime(mv.created_at)}
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <button
                        type="button"
                        disabled={deletingId === mv.id}
                        onClick={() => handleDeleteMovement(mv.id)}
                        className="min-h-[44px] px-3 rounded-[4px] bg-white hover:bg-[#FEE2E2] disabled:opacity-50 text-[#B91C1C] border border-[#FCA5A5] text-xs font-semibold"
                      >
                        {deletingId === mv.id ? "..." : "Geri Al / Sil"}
                      </button>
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

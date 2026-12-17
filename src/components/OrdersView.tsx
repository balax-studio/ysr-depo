"use client";

import React, { useState } from "react";
import MaterialCombobox from "./MaterialCombobox";
import { addOrder, deleteOrder, receivePartialOrder, updateOrderStatus } from "@/lib/local-store";
import {
  Material,
  Order,
  OrderStatus,
  Site,
  Staff,
  formatDateTime,
} from "./types";

interface OrdersViewProps {
  materials: Material[];
  sites: Site[];
  staffList: Staff[];
  orders: Order[];
  activeStaffId: number | null;
  onOrderChanged: () => Promise<void>;
}

const ORDER_STATUSES: OrderStatus[] = [
  "Sipariş Verildi",
  "Yolda",
  "Teslim Alındı",
  "İptal",
];

const STATUS_BADGE: Record<OrderStatus, string> = {
  "Sipariş Verildi": "bg-[#FEF3C7] text-[#B45309] border-[#FCD34D]",
  Yolda: "bg-[#DBEAFE] text-[#1D4ED8] border-[#93C5FD]",
  "Teslim Alındı": "bg-[#CCFBF1] text-[#0F766E] border-[#5EEAD4]",
  İptal: "bg-[#FEE2E2] text-[#B91C1C] border-[#FCA5A5]",
};

export default function OrdersView({
  materials,
  sites,
  staffList,
  orders,
  activeStaffId,
  onOrderChanged,
}: OrdersViewProps) {
  const [materialId, setMaterialId] = useState<string>("");
  const [siteId, setSiteId] = useState<string>("");
  const [orderedByStaffId, setOrderedByStaffId] = useState<string>(
    activeStaffId ? String(activeStaffId) : ""
  );
  const [quantity, setQuantity] = useState<string>("");
  const [note, setNote] = useState<string>("");
  const [submitting, setSubmitting] = useState(false);
  const [updatingId, setUpdatingId] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<"all" | "active" | "delivered" | "cancelled">("all");
  const [orderSearch, setOrderSearch] = useState("");

  async function handleCreateOrder(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const qty = Number(quantity);
    if (!materialId || Number.isNaN(qty) || qty <= 0) {
      setError("Geçerli malzeme ve pozitif miktar zorunludur.");
      return;
    }

    setSubmitting(true);
    try {
      addOrder({
        material_id: Number(materialId),
        site_id: siteId ? Number(siteId) : null,
        ordered_by_staff_id: orderedByStaffId ? Number(orderedByStaffId) : activeStaffId,
        quantity: qty,
        note: note.trim(),
      });
      setQuantity("");
      setNote("");
      await onOrderChanged();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleStatusChange(
    orderId: number,
    status: OrderStatus,
    createMovement = false
  ) {
    setUpdatingId(orderId);
    setError(null);
    try {
      updateOrderStatus(orderId, status, createMovement);
      await onOrderChanged();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setUpdatingId(null);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-2xl font-bold text-[#18191B] tracking-tight">
          Siparişler
        </h2>
        <p className="text-sm text-[#4B4E54]">
          Merkez depo ve şantiye malzeme siparişleri ile teslimat takibi
        </p>
      </div>

      {/* Yeni Sipariş Formu */}
      <section className="bg-white border border-[#D6D3CD] rounded-[6px] p-4 sm:p-6">
        <h3 className="font-display font-bold text-base text-[#18191B] mb-4">
          Yeni Sipariş Oluştur
        </h3>
        <form onSubmit={handleCreateOrder} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#4B4E54] mb-1">
                Malzeme *
              </label>
              <MaterialCombobox
                materials={materials}
                value={materialId}
                onChange={(val) => setMaterialId(val)}
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#4B4E54] mb-1">
                Nereye (Şantiye / Merkez Depo)
              </label>
              <select
                value={siteId}
                onChange={(e) => setSiteId(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-[4px] bg-white border border-[#9E9A93] text-sm text-[#18191B] focus:outline-none focus:border-[#D9531E]"
              >
                <option value="">Merkez Depo</option>
                {sites.filter((s) => !s.archived).map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#4B4E54] mb-1">
                Miktar *
              </label>
              <input
                type="number"
                step="any"
                min="0.01"
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
                placeholder="0"
                className="w-full min-h-[44px] px-3 rounded-[4px] bg-white border border-[#9E9A93] text-sm font-mono tabular-nums text-[#18191B] focus:outline-none focus:border-[#D9531E]"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#4B4E54] mb-1">
                Siparişi Veren
              </label>
              <select
                value={orderedByStaffId}
                onChange={(e) => setOrderedByStaffId(e.target.value)}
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
          </div>

          <div className="flex flex-col sm:flex-row gap-4 items-stretch sm:items-end">
            <div className="flex-1">
              <label className="block text-xs font-semibold text-[#4B4E54] mb-1">
                Sipariş Notu / Tedarikçi
              </label>
              <input
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Örn: Acil sevkiyat, ABC Tedarik"
                className="w-full min-h-[44px] px-3 rounded-[4px] bg-white border border-[#9E9A93] text-sm text-[#18191B] focus:outline-none focus:border-[#D9531E]"
              />
            </div>
            <button
              type="submit"
              disabled={submitting}
              className="min-h-[44px] px-6 rounded-[4px] bg-[#D9531E] hover:bg-[#B84214] disabled:opacity-50 text-white text-sm font-semibold transition-colors shrink-0"
            >
              {submitting ? "Oluşturuluyor..." : "Sipariş Ver"}
            </button>
          </div>

          {error && (
            <div className="p-3 rounded-[4px] bg-[#FEE2E2] border border-[#FCA5A5] text-sm text-[#B91C1C]">
              {error}
            </div>
          )}
        </form>
      </section>

      {/* Sipariş Listesi */}
      <section className="bg-white border border-[#D6D3CD] rounded-[6px] overflow-hidden">
        <div className="px-4 py-3 bg-[#EAE8E3] border-b border-[#D6D3CD] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h3 className="font-display font-bold text-base text-[#18191B]">
            Sipariş Listesi ({orders.length})
          </h3>
          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                { id: "all", label: "Tümü" },
                { id: "active", label: "Aktif" },
                { id: "delivered", label: "Teslim Alındı" },
                { id: "cancelled", label: "İptal" },
              ] as const
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setStatusFilter(f.id)}
                className={`min-h-[34px] px-2.5 rounded-[4px] text-xs font-semibold border ${
                  statusFilter === f.id
                    ? "bg-[#18191B] text-white border-[#18191B]"
                    : "bg-white text-[#4B4E54] border-[#D6D3CD]"
                }`}
              >
                {f.label}
              </button>
            ))}
            <input
              type="search"
              value={orderSearch}
              onChange={(e) => setOrderSearch(e.target.value)}
              placeholder="Malzeme, şantiye veya not ara..."
              className="min-h-[38px] px-3 rounded-[4px] bg-white border border-[#9E9A93] text-xs sm:w-52"
            />
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#D6D3CD] bg-[#F4F3F0] text-xs font-semibold uppercase tracking-wider text-[#4B4E54]">
                <th className="py-3 px-4">Durum</th>
                <th className="py-3 px-4">Malzeme</th>
                <th className="py-3 px-4 text-right">Miktar</th>
                <th className="py-3 px-4">Hedef</th>
                <th className="py-3 px-4">Sipariş Veren</th>
                <th className="py-3 px-4">Not</th>
                <th className="py-3 px-4">Tarih</th>
                <th className="py-3 px-4">Durum Güncelle</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#D6D3CD] text-sm">
              {orders.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-8 px-4 text-center text-[#6E7178]">
                    Henüz sipariş kaydı yok.
                  </td>
                </tr>
              ) : (
                orders
                  .filter((ord) => {
                    if (statusFilter === "active" && ord.status !== "Sipariş Verildi" && ord.status !== "Yolda") return false;
                    if (statusFilter === "delivered" && ord.status !== "Teslim Alındı") return false;
                    if (statusFilter === "cancelled" && ord.status !== "İptal") return false;
                    const q = orderSearch.trim().toLowerCase();
                    if (!q) return true;
                    return (
                      (ord.material_name || "").toLowerCase().includes(q) ||
                      (ord.site_name || "").toLowerCase().includes(q) ||
                      (ord.note || "").toLowerCase().includes(q)
                    );
                  })
                  .map((ord) => (
                  <tr key={ord.id} className="hover:bg-[#F4F3F0]/60">
                    <td className="py-3 px-4 whitespace-nowrap">
                      <span
                        className={`px-2 py-0.5 rounded-[2px] text-xs font-semibold border ${
                          STATUS_BADGE[ord.status] ?? "bg-[#EAE8E3] text-[#18191B] border-[#D6D3CD]"
                        }`}
                      >
                        {ord.status}
                      </span>
                    </td>
                    <td className="py-3 px-4 font-medium text-[#18191B]">
                      {ord.material_name ?? `#${ord.material_id}`}
                    </td>
                    <td className="py-3 px-4 text-right font-mono font-semibold tabular-nums whitespace-nowrap">
                      {ord.quantity} {ord.material_unit ?? ""}
                      {(ord.delivered_quantity ?? 0) > 0 && (
                        <div className="text-[10px] text-[#0F766E]">
                          Teslim: {ord.delivered_quantity} / {ord.quantity}
                        </div>
                      )}
                    </td>
                    <td className="py-3 px-4 text-[#4B4E54]">
                      {ord.site_name ?? "Merkez Depo"}
                    </td>
                    <td className="py-3 px-4 text-[#4B4E54]">
                      {ord.ordered_by_name ?? "-"}
                    </td>
                    <td className="py-3 px-4 text-[#6E7178] max-w-[200px] truncate">
                      {ord.note || "-"}
                    </td>
                    <td className="py-3 px-4 font-mono text-xs tabular-nums text-[#6E7178] whitespace-nowrap">
                      {formatDateTime(ord.created_at)}
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex flex-wrap items-center gap-2">
                        <select
                          value={ord.status}
                          disabled={updatingId === ord.id}
                          onChange={(e) => {
                            const next = e.target.value as OrderStatus;
                            handleStatusChange(ord.id, next, next === "Teslim Alındı");
                          }}
                          aria-label={`Sipariş #${ord.id} durumu`}
                          className="min-h-[44px] px-2.5 rounded-[4px] bg-white border border-[#9E9A93] text-xs font-semibold text-[#18191B] focus:outline-none focus:border-[#D9531E]"
                        >
                          {ORDER_STATUSES.map((st) => (
                            <option key={st} value={st}>
                              {st}
                            </option>
                          ))}
                        </select>
                        {(ord.status === "Sipariş Verildi" || ord.status === "Yolda") && (
                          <>
                            <button
                              type="button"
                              disabled={updatingId === ord.id}
                              onClick={() =>
                                handleStatusChange(ord.id, "Teslim Alındı", true)
                              }
                              className="min-h-[44px] px-3 rounded-[4px] bg-[#0F766E] hover:bg-[#115E59] disabled:opacity-50 text-white text-xs font-semibold whitespace-nowrap"
                            >
                              Teslim Al &amp; Stoğa İşle
                            </button>
                            <button
                              type="button"
                              disabled={updatingId === ord.id}
                              onClick={async () => {
                                const remaining = ord.quantity - (ord.delivered_quantity || 0);
                                const raw = window.prompt(
                                  `Kısmi teslim alınan miktarı girin (Kalan: ${remaining} ${ord.material_unit || ""}):`,
                                  String(remaining)
                                );
                                if (!raw) return;
                                const qty = Number(raw);
                                if (!Number.isFinite(qty) || qty <= 0) return;
                                receivePartialOrder(ord.id, qty);
                                await onOrderChanged();
                              }}
                              className="min-h-[44px] px-3 rounded-[4px] bg-[#EAE8E3] hover:bg-[#D6D3CD] text-[#18191B] text-xs font-semibold whitespace-nowrap"
                            >
                              Kısmi Teslim
                            </button>
                          </>
                        )}
                        <button
                          type="button"
                          onClick={async () => {
                            if (!window.confirm(`Sipariş #${ord.id} kaydını silmek istediğinize emin misiniz?`)) return;
                            deleteOrder(ord.id);
                            await onOrderChanged();
                          }}
                          className="min-h-[44px] px-3 rounded-[4px] bg-[#FEF2F2] hover:bg-[#FEE2E2] text-[#B91C1C] border border-[#FCA5A5] text-xs font-semibold whitespace-nowrap"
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
      </section>
    </div>
  );
}

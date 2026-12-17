"use client";

import React from "react";
import {
  Material,
  Movement,
  Order,
  NavTab,
  MOVEMENT_LABELS,
  formatDateTime,
  isToday,
} from "./types";

interface DashboardViewProps {
  materials: Material[];
  movements: Movement[];
  orders: Order[];
  onNavigate: (tab: NavTab) => void;
}

const TYPE_BADGE: Record<string, string> = {
  in: "bg-[#CCFBF1] text-[#0F766E] border-[#5EEAD4]",
  out: "bg-[#DBEAFE] text-[#1D4ED8] border-[#93C5FD]",
  return: "bg-[#FEF3C7] text-[#B45309] border-[#FCD34D]",
};

export default function DashboardView({
  materials,
  movements,
  orders,
  onNavigate,
}: DashboardViewProps) {
  const criticalMaterials = materials.filter((m) => m.is_critical);
  const activeOrders = orders.filter(
    (o) => o.status === "Sipariş Verildi" || o.status === "Yolda"
  );
  const todayMovements = movements.filter((m) => isToday(m.created_at));
  const recentMovements = movements.slice(0, 8);

  return (
    <div className="space-y-6">
      {/* Header + Quick Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-bold text-[#18191B] tracking-tight">
            Genel Bakış
          </h2>
          <p className="text-sm text-[#4B4E54]">
            Depo stok durumu, kritik eşikler ve son saha hareketleri
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => onNavigate("movements")}
            className="min-h-[44px] px-5 rounded-[4px] bg-[#D9531E] hover:bg-[#B84214] text-white text-sm font-semibold transition-colors"
          >
            + Hareket Ekle
          </button>
          <button
            type="button"
            onClick={() => onNavigate("orders")}
            className="min-h-[44px] px-5 rounded-[4px] bg-white hover:bg-[#EAE8E3] text-[#18191B] border border-[#9E9A93] text-sm font-semibold transition-colors"
          >
            + Sipariş Ver
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <button
          type="button"
          onClick={() => onNavigate("materials")}
          className="text-left bg-white hover:border-[#D9531E] border border-[#D6D3CD] rounded-[6px] p-4 transition-colors"
        >
          <div className="text-xs font-semibold uppercase tracking-wider text-[#6E7178]">
            Toplam Malzeme
          </div>
          <div className="mt-2 font-mono text-3xl font-bold tabular-nums text-[#18191B]">
            {materials.length}
          </div>
          <div className="mt-1 text-xs text-[#4B4E54]">Kayıtlı stok kalemi</div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate("materials")}
          className={`text-left border rounded-[6px] p-4 transition-colors ${
            criticalMaterials.length > 0
              ? "bg-[#FEE2E2] border-[#FCA5A5] hover:border-[#B91C1C]"
              : "bg-white border-[#D6D3CD] hover:border-[#D9531E]"
          }`}
        >
          <div
            className={`text-xs font-semibold uppercase tracking-wider ${
              criticalMaterials.length > 0 ? "text-[#B91C1C]" : "text-[#6E7178]"
            }`}
          >
            Kritik Stok Uyarıları
          </div>
          <div
            className={`mt-2 font-mono text-3xl font-bold tabular-nums ${
              criticalMaterials.length > 0 ? "text-[#B91C1C]" : "text-[#18191B]"
            }`}
          >
            {criticalMaterials.length}
          </div>
          <div
            className={`mt-1 text-xs ${
              criticalMaterials.length > 0 ? "text-[#991B1B]" : "text-[#4B4E54]"
            }`}
          >
            Minimum eşik altı kalem
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate("orders")}
          className="text-left bg-white hover:border-[#D9531E] border border-[#D6D3CD] rounded-[6px] p-4 transition-colors"
        >
          <div className="text-xs font-semibold uppercase tracking-wider text-[#6E7178]">
            Aktif Siparişler
          </div>
          <div className="mt-2 font-mono text-3xl font-bold tabular-nums text-[#18191B]">
            {activeOrders.length}
          </div>
          <div className="mt-1 text-xs text-[#4B4E54]">Sipariş verildi / Yolda</div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate("movements")}
          className="text-left bg-white hover:border-[#D9531E] border border-[#D6D3CD] rounded-[6px] p-4 transition-colors"
        >
          <div className="text-xs font-semibold uppercase tracking-wider text-[#6E7178]">
            Bugünkü Hareketler
          </div>
          <div className="mt-2 font-mono text-3xl font-bold tabular-nums text-[#18191B]">
            {todayMovements.length}
          </div>
          <div className="mt-1 text-xs text-[#4B4E54]">Giriş, çıkış ve iade</div>
        </button>
      </div>

      {/* Two-Column Detail Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Kritik Stok Listesi */}
        <section className="bg-white border border-[#D6D3CD] rounded-[6px] overflow-hidden">
          <div className="px-4 py-3 bg-[#EAE8E3] border-b border-[#D6D3CD] flex items-center justify-between">
            <h3 className="font-display font-bold text-base text-[#18191B]">
              Kritik Stok Listesi
            </h3>
            <button
              type="button"
              onClick={() => onNavigate("materials")}
              className="min-h-[44px] px-2 text-xs font-semibold text-[#D9531E] hover:text-[#B84214]"
            >
              Tümünü Gör →
            </button>
          </div>
          {criticalMaterials.length === 0 ? (
            <div className="p-6 text-sm text-[#4B4E54]">
              Kritik stok seviyesinin altında malzeme bulunmuyor.
            </div>
          ) : (
            <div className="divide-y divide-[#D6D3CD]">
              {criticalMaterials.map((m) => (
                <div
                  key={m.id}
                  className="px-4 py-3 flex items-center justify-between gap-3"
                >
                  <div>
                    <div className="font-medium text-sm text-[#18191B]">{m.name}</div>
                    <div className="text-xs text-[#6E7178] font-mono tabular-nums">
                      Min. Eşik: {m.min_stock} {m.unit}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="font-mono text-sm font-bold tabular-nums text-[#B91C1C]">
                      {m.stock} {m.unit}
                    </span>
                    <span className="px-2 py-0.5 rounded-[2px] text-xs font-semibold bg-[#FEE2E2] text-[#B91C1C] border border-[#FCA5A5]">
                      Kritik
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Son Hareketler */}
        <section className="bg-white border border-[#D6D3CD] rounded-[6px] overflow-hidden">
          <div className="px-4 py-3 bg-[#EAE8E3] border-b border-[#D6D3CD] flex items-center justify-between">
            <h3 className="font-display font-bold text-base text-[#18191B]">
              Son Hareketler
            </h3>
            <button
              type="button"
              onClick={() => onNavigate("movements")}
              className="min-h-[44px] px-2 text-xs font-semibold text-[#D9531E] hover:text-[#B84214]"
            >
              Tümünü Gör →
            </button>
          </div>
          {recentMovements.length === 0 ? (
            <div className="p-6 text-sm text-[#4B4E54]">
              Henüz malzeme hareketi kaydedilmemiş.
            </div>
          ) : (
            <div className="divide-y divide-[#D6D3CD]">
              {recentMovements.map((mv) => (
                <div
                  key={mv.id}
                  className="px-4 py-3 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span
                        className={`px-2 py-0.5 rounded-[2px] text-xs font-semibold border ${
                          TYPE_BADGE[mv.type] ?? "bg-[#EAE8E3] text-[#18191B] border-[#D6D3CD]"
                        }`}
                      >
                        {MOVEMENT_LABELS[mv.type] ?? mv.type}
                      </span>
                      <span className="font-medium text-sm text-[#18191B] truncate">
                        {mv.material_name ?? `Malzeme #${mv.material_id}`}
                      </span>
                    </div>
                    <div className="mt-1 text-xs text-[#6E7178] truncate">
                      {mv.site_name ?? "Ana Depo"} • {mv.staff_name ?? "-"}
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="font-mono text-sm font-bold tabular-nums text-[#18191B]">
                      {mv.type === "out" ? "-" : "+"}
                      {mv.quantity} {mv.material_unit ?? ""}
                    </div>
                    <div className="text-xs text-[#6E7178] font-mono tabular-nums">
                      {formatDateTime(mv.created_at)}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

"use client";

import React, { useEffect, useState, useCallback } from "react";
import AppShell from "@/components/AppShell";
import DashboardView from "@/components/DashboardView";
import MovementsView from "@/components/MovementsView";
import OrdersView from "@/components/OrdersView";
import MaterialsView from "@/components/MaterialsView";
import SitesReportsView from "@/components/SitesReportsView";
import {
  Material,
  Movement,
  NavTab,
  Order,
  Site,
  Staff,
} from "@/components/types";

const STAFF_STORAGE_KEY = "ysr_active_staff_id";

interface DepoClientProps {
  currentUser: { username: string; displayName: string };
}

export default function DepoClient({ currentUser }: DepoClientProps) {
  const [activeTab, setActiveTab] = useState<NavTab>("dashboard");
  const [staffList, setStaffList] = useState<Staff[]>([]);
  const [activeStaffId, setActiveStaffId] = useState<number | null>(null);
  const [materials, setMaterials] = useState<Material[]>([]);
  const [sites, setSites] = useState<Site[]>([]);
  const [movements, setMovements] = useState<Movement[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const fetchAll = useCallback(async () => {
    try {
      const [stRes, matRes, siteRes, mvRes, ordRes] = await Promise.all([
        fetch("/api/staff"),
        fetch("/api/materials"),
        fetch("/api/sites"),
        fetch("/api/movements"),
        fetch("/api/orders"),
      ]);
      if (
        stRes.status === 401 ||
        matRes.status === 401 ||
        siteRes.status === 401 ||
        mvRes.status === 401 ||
        ordRes.status === 401
      ) {
        window.location.reload();
        return;
      }
      if (!stRes.ok || !matRes.ok || !siteRes.ok || !mvRes.ok || !ordRes.ok) {
        throw new Error("Veriler yüklenirken bir hata oluştu.");
      }
      const [stData, matData, siteData, mvData, ordData] = await Promise.all([
        stRes.json(),
        matRes.json(),
        siteRes.json(),
        mvRes.json(),
        ordRes.json(),
      ]);
      setStaffList(stData);
      setMaterials(matData);
      setSites(siteData);
      setMovements(mvData);
      setOrders(ordData);
      setLoadError(null);

      setActiveStaffId((prev) => {
        if (prev && stData.some((s: Staff) => s.id === prev)) return prev;
        const saved =
          typeof window !== "undefined"
            ? Number(window.localStorage.getItem(STAFF_STORAGE_KEY))
            : 0;
        if (saved && stData.some((s: Staff) => s.id === saved)) return saved;
        return stData.length > 0 ? stData[0].id : null;
      });
    } catch (err) {
      setLoadError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchAll();
  }, [fetchAll]);

  function handleSelectStaff(id: number) {
    setActiveStaffId(id);
    if (typeof window !== "undefined") {
      window.localStorage.setItem(STAFF_STORAGE_KEY, String(id));
    }
  }

  async function handleAddStaff(payload: {
    name: string;
    role: string;
    phone: string;
  }) {
    const res = await fetch("/api/staff", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || "Personel eklenemedi.");
    await fetchAll();
    if (data.id) {
      handleSelectStaff(data.id);
    }
  }

  const criticalCount = materials.filter((m) => m.is_critical).length;

  return (
    <AppShell
      activeTab={activeTab}
      onTabChange={setActiveTab}
      staffList={staffList}
      activeStaffId={activeStaffId}
      onSelectStaff={handleSelectStaff}
      onAddStaff={handleAddStaff}
      criticalCount={criticalCount}
      currentUser={currentUser}
    >
      {loadError && (
        <div className="mb-6 p-4 rounded-[6px] bg-[#FEE2E2] border border-[#FCA5A5] text-sm text-[#B91C1C] flex items-center justify-between gap-4">
          <span>{loadError}</span>
          <button
            type="button"
            onClick={fetchAll}
            className="min-h-[44px] px-4 rounded-[4px] bg-[#B91C1C] text-white text-xs font-semibold shrink-0"
          >
            Tekrar Dene
          </button>
        </div>
      )}

      {loading ? (
        <div className="bg-white border border-[#D6D3CD] rounded-[6px] p-8 text-center text-sm text-[#4B4E54]">
          Depo verileri yükleniyor...
        </div>
      ) : (
        <>
          {activeTab === "dashboard" && (
            <DashboardView
              materials={materials}
              movements={movements}
              orders={orders}
              onNavigate={setActiveTab}
            />
          )}
          {activeTab === "movements" && (
            <MovementsView
              materials={materials}
              sites={sites}
              staffList={staffList}
              movements={movements}
              activeStaffId={activeStaffId}
              onMovementCreated={fetchAll}
            />
          )}
          {activeTab === "orders" && (
            <OrdersView
              materials={materials}
              sites={sites}
              staffList={staffList}
              orders={orders}
              activeStaffId={activeStaffId}
              onOrderChanged={fetchAll}
            />
          )}
          {activeTab === "materials" && (
            <MaterialsView
              materials={materials}
              onMaterialCreated={fetchAll}
            />
          )}
          {activeTab === "sites" && (
            <SitesReportsView
              sites={sites}
              onSiteCreated={fetchAll}
            />
          )}
        </>
      )}
    </AppShell>
  );
}

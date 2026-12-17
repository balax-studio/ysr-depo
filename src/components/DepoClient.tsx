"use client";

import React, { useEffect, useState, useCallback } from "react";
import AppShell from "@/components/AppShell";
import DashboardView from "@/components/DashboardView";
import MovementsView from "@/components/MovementsView";
import OrdersView from "@/components/OrdersView";
import MaterialsView from "@/components/MaterialsView";
import SitesReportsView from "@/components/SitesReportsView";
import ToolsHubView from "@/components/ToolsHubView";
import {
  addStaff,
  getAllData,
  syncFromCloud,
} from "@/lib/local-store";
import { restoreSavedFolder } from "@/lib/folder-sync";
import {
  Depot,
  Material,
  Movement,
  NavTab,
  Order,
  Site,
  Staff,
  Supplier,
  ToolAsset,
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
  const [tools, setTools] = useState<ToolAsset[]>([]);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [depots, setDepots] = useState<Depot[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const fetchAll = useCallback(async () => {
    try {
      const data = getAllData();
      setStaffList(data.staff);
      setMaterials(data.materials);
      setSites(data.sites);
      setMovements(data.movements);
      setOrders(data.orders);
      setTools(data.tools || []);
      setSuppliers(data.suppliers || []);
      setDepots(data.depots || [{ id: 1, name: "Ana Depo", type: "Depo" }]);
      setLoadError(null);

      setActiveStaffId((prev) => {
        const matchedUser = data.staff.find(
          (s: Staff) => s.name.toLowerCase() === currentUser.displayName.toLowerCase()
        );
        if (matchedUser) return matchedUser.id;
        if (prev && data.staff.some((s: Staff) => s.id === prev)) return prev;
        const saved =
          typeof window !== "undefined"
            ? Number(window.localStorage.getItem(STAFF_STORAGE_KEY))
            : 0;
        if (saved && data.staff.some((s: Staff) => s.id === saved)) return saved;
        return data.staff.length > 0 ? data.staff[0].id : null;
      });
    } catch (err) {
      setLoadError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }, [currentUser.displayName]);

  useEffect(() => {
    const bootTimer = window.setTimeout(() => {
      void fetchAll();
    }, 0);
    void restoreSavedFolder();
    const runSync = () => {
      void syncFromCloud().then((updated) => {
        if (updated) void fetchAll();
      });
    };
    runSync();
    window.addEventListener("online", runSync);
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") runSync();
    }, 15000);
    return () => {
      window.clearTimeout(bootTimer);
      window.removeEventListener("online", runSync);
      window.clearInterval(timer);
    };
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
    const created = addStaff(payload.name, payload.role, payload.phone);
    await fetchAll();
    handleSelectStaff(created.id);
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
      onSyncCloud={async () => {
        await syncFromCloud();
        await fetchAll();
      }}
      materials={materials}
      sites={sites}
      orders={orders}
      tools={tools}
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
              depots={depots}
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
              depots={depots}
              onSiteCreated={fetchAll}
            />
          )}
          {activeTab === "tools" && (
            <ToolsHubView
              tools={tools}
              suppliers={suppliers}
              materials={materials}
              sites={sites}
              staffList={staffList}
              onChanged={fetchAll}
            />
          )}
        </>
      )}
    </AppShell>
  );
}

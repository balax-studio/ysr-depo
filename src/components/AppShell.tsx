"use client";

import React, { useEffect, useState } from "react";
import { getExportPayload, logoutUser } from "@/lib/local-store";
import {
  connectLocalFolder,
  getSyncState,
  subscribeSyncState,
  type SyncState,
} from "@/lib/folder-sync";
import {
  getCloudState,
  subscribeCloudState,
  type CloudSyncState,
} from "@/lib/cloud-sync";
import { syncFromCloud } from "@/lib/local-store";
import { NavTab, Staff } from "./types";

interface AppShellProps {
  activeTab: NavTab;
  onTabChange: (tab: NavTab) => void;
  staffList: Staff[];
  activeStaffId: number | null;
  onSelectStaff: (id: number) => void;
  onAddStaff: (payload: { name: string; role: string; phone: string }) => Promise<void>;
  criticalCount: number;
  currentUser?: { username: string; displayName: string };
  children: React.ReactNode;
}

const TABS: { id: NavTab; label: string }[] = [
  { id: "dashboard", label: "Genel Bakış" },
  { id: "movements", label: "Hareketler" },
  { id: "orders", label: "Siparişler" },
  { id: "materials", label: "Malzemeler & Stok" },
  { id: "sites", label: "Şantiyeler & Raporlar" },
  { id: "tools", label: "Ek Araçlar" },
];

export default function AppShell({
  activeTab,
  onTabChange,
  staffList,
  activeStaffId,
  onSelectStaff,
  onAddStaff,
  criticalCount,
  currentUser,
  children,
}: AppShellProps) {
  const [showAddStaff, setShowAddStaff] = useState(false);
  const [name, setName] = useState("");
  const [role, setRole] = useState("");
  const [phone, setPhone] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [syncState, setSyncState] = useState<SyncState>(() => getSyncState());
  const [cloudState, setCloudState] = useState<CloudSyncState>(() => getCloudState());
  const [theme, setTheme] = useState<"light" | "dark">("light");

  useEffect(() => {
    const saved = window.localStorage.getItem("ysr_theme_v1");
    if (saved === "dark") {
      setTheme("dark");
      document.documentElement.setAttribute("data-theme", "dark");
    }
    const unsub1 = subscribeSyncState(setSyncState);
    const unsub2 = subscribeCloudState(setCloudState);
    const onKey = (e: KeyboardEvent) => {
      if (e.altKey && e.key >= "1" && e.key <= "6") {
        const idx = Number(e.key) - 1;
        if (TABS[idx]) {
          e.preventDefault();
          onTabChange(TABS[idx].id);
        }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      unsub1();
      unsub2();
      window.removeEventListener("keydown", onKey);
    };
  }, [onTabChange]);

  const activeStaff = staffList.find((s) => s.id === activeStaffId) ?? null;

  async function handleCreateStaff(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim() || !role.trim()) {
      setError("Ad Soyad ve Görev alanları zorunludur.");
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      await onAddStaff({ name: name.trim(), role: role.trim(), phone: phone.trim() });
      setName("");
      setRole("");
      setPhone("");
      setShowAddStaff(false);
    } catch (err) {
      setError((err as Error).message || "Personel eklenemedi.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#F4F3F0] text-[#18191B]">
      {/* Top Asphalt Header */}
      <header className="bg-[#18191B] text-white border-b border-[#2E3035]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-[4px] bg-[#D9531E] flex items-center justify-center font-display font-bold text-white text-base tracking-tight shrink-0">
                YSR
              </div>
              <div>
                <h1 className="font-display font-bold text-lg leading-tight tracking-tight text-white">
                  YSR Depo
                </h1>
                <p className="text-xs text-[#9E9A93] leading-tight">
                  Şantiye Malzeme &amp; Stok Kontrolü
                </p>
              </div>
            </div>
            {criticalCount > 0 && (
              <button
                type="button"
                onClick={() => onTabChange("materials")}
                className="sm:hidden min-h-[44px] px-3 rounded-[4px] bg-[#B91C1C] text-white text-xs font-semibold flex items-center gap-1.5"
              >
                <span className="font-mono tabular-nums">{criticalCount}</span> Kritik
              </button>
            )}
          </div>

          {/* Aktif Personel (Giriş Yapan Kişiye Kilitli) */}
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs text-[#D6D3CD] font-medium hidden sm:inline">
              Aktif Personel:
            </span>
            <span className="min-h-[44px] px-3 rounded-[4px] bg-[#26282C] text-white border border-[#4B4E54] text-sm font-medium inline-flex items-center">
              {activeStaff ? `${activeStaff.name} (${activeStaff.role})` : currentUser?.displayName || "Personel"}
            </span>
            <button
              type="button"
              onClick={() => void syncFromCloud()}
              title={
                cloudState.error
                  ? cloudState.error
                  : `Son bulut senkron: ${cloudState.lastSyncAt || "-"} (Yenilemek için tıkla)`
              }
              className={`hidden sm:inline-flex items-center min-h-[44px] px-3 rounded-[4px] border text-xs font-semibold transition-colors ${
                cloudState.status === "online"
                  ? "bg-[#0F766E] border-[#14B8A6] text-white"
                  : cloudState.status === "error"
                  ? "bg-[#B91C1C] border-[#EF4444] text-white"
                  : "bg-[#26282C] border-[#4B4E54] text-[#EAE8E3]"
              }`}
            >
              {cloudState.status === "online"
                ? "Bulut: Online"
                : cloudState.status === "syncing"
                ? "Bulut: ..."
                : cloudState.status === "error"
                ? "Bulut: Hata"
                : "Bulut"}
            </button>
            <button
              type="button"
              onClick={() => void connectLocalFolder(getExportPayload())}
              title={
                syncState.connected
                  ? `Otomatik senkron aktif (${syncState.folderName}) - Son: ${syncState.lastSyncAt || "-"}`
                  : "Tarihli klasöre otomatik yedekleme için klasör seç"
              }
              className={`hidden sm:inline-flex items-center min-h-[44px] px-3 rounded-[4px] border text-xs font-semibold transition-colors ${
                syncState.connected
                  ? "bg-[#15803D] border-[#16A34A] text-white"
                  : "bg-[#26282C] hover:bg-[#32353B] border-[#4B4E54] text-[#EAE8E3]"
              }`}
            >
              {syncState.connected
                ? `Klasör: ${syncState.folderName} (Oto)`
                : "Yerel Klasör Bağla"}
            </button>
            <button
              type="button"
              onClick={() => {
                const next = theme === "dark" ? "light" : "dark";
                setTheme(next);
                document.documentElement.setAttribute("data-theme", next);
                window.localStorage.setItem("ysr_theme_v1", next);
              }}
              className="min-h-[44px] px-3 rounded-[4px] bg-[#26282C] hover:bg-[#32353B] text-[#EAE8E3] border border-[#4B4E54] text-xs font-semibold transition-colors"
            >
              {theme === "dark" ? "Açık Mod" : "Koyu Mod"}
            </button>
            <button
              type="button"
              onClick={() => setShowAddStaff((v) => !v)}
              className="min-h-[44px] px-3 rounded-[4px] bg-[#26282C] hover:bg-[#32353B] text-white border border-[#4B4E54] text-sm font-medium transition-colors"
            >
              {showAddStaff ? "Kapat" : "+ Personel"}
            </button>
            {currentUser && (
              <div className="flex items-center gap-2 pl-2 border-l border-[#4B4E54]">
                <span className="px-2.5 py-1 rounded-[2px] bg-[#26282C] border border-[#4B4E54] text-xs font-semibold text-[#EAE8E3]">
                  {currentUser.displayName}
                </span>
                <button
                  type="button"
                  onClick={async () => {
                    logoutUser();
                    window.location.reload();
                  }}
                  className="min-h-[44px] px-3 rounded-[4px] bg-[#26282C] hover:bg-[#B91C1C] text-white border border-[#4B4E54] text-xs font-semibold transition-colors"
                >
                  Çıkış Yap
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Inline Add Staff Drawer */}
        {showAddStaff && (
          <div className="border-t border-[#2E3035] bg-[#202226]">
            <form
              onSubmit={handleCreateStaff}
              className="max-w-7xl mx-auto px-4 sm:px-6 py-3 flex flex-col sm:flex-row items-stretch sm:items-end gap-3"
            >
              <div className="flex-1">
                <label className="block text-xs text-[#D6D3CD] mb-1">Ad Soyad *</label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Örn: Ahmet Yılmaz"
                  className="w-full min-h-[44px] px-3 rounded-[4px] bg-[#18191B] border border-[#4B4E54] text-white text-sm focus:outline-none focus:border-[#D9531E]"
                  required
                />
              </div>
              <div className="flex-1">
                <label className="block text-xs text-[#D6D3CD] mb-1">Görev *</label>
                <input
                  type="text"
                  value={role}
                  onChange={(e) => setRole(e.target.value)}
                  placeholder="Örn: Depo Sorumlusu"
                  className="w-full min-h-[44px] px-3 rounded-[4px] bg-[#18191B] border border-[#4B4E54] text-white text-sm focus:outline-none focus:border-[#D9531E]"
                  required
                />
              </div>
              <div className="flex-1">
                <label className="block text-xs text-[#D6D3CD] mb-1">Telefon</label>
                <input
                  type="text"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="05XX XXX XX XX"
                  className="w-full min-h-[44px] px-3 rounded-[4px] bg-[#18191B] border border-[#4B4E54] text-white text-sm font-mono focus:outline-none focus:border-[#D9531E]"
                />
              </div>
              <button
                type="submit"
                disabled={submitting}
                className="min-h-[44px] px-5 rounded-[4px] bg-[#D9531E] hover:bg-[#B84214] disabled:opacity-50 text-white text-sm font-semibold transition-colors shrink-0"
              >
                {submitting ? "Ekleniyor..." : "Personel Ekle"}
              </button>
            </form>
            {error && (
              <div className="max-w-7xl mx-auto px-4 sm:px-6 pb-3 text-xs text-[#FCA5A5]">
                {error}
              </div>
            )}
          </div>
        )}
      </header>

      {/* Navigation Tabs (Desktop) */}
      <nav className="hidden sm:block bg-white border-b border-[#D6D3CD] sticky top-0 z-20">
        <div className="max-w-7xl mx-auto px-2 sm:px-6 flex items-center gap-1 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {TABS.map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => onTabChange(tab.id)}
                className={`min-h-[48px] px-4 text-sm font-semibold whitespace-nowrap border-b-2 transition-colors flex items-center gap-2 ${
                  isActive
                    ? "border-[#D9531E] text-[#D9531E] bg-[#FCECE5]/50"
                    : "border-transparent text-[#4B4E54] hover:text-[#18191B] hover:bg-[#EAE8E3]/60"
                }`}
              >
                <span>{tab.label}</span>
                {tab.id === "materials" && criticalCount > 0 && (
                  <span className="px-1.5 py-0.5 rounded-[2px] bg-[#FEE2E2] text-[#B91C1C] border border-[#FCA5A5] text-xs font-mono tabular-nums">
                    {criticalCount}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </nav>

      {/* Active Staff Context Strip (subtle, useful on field) */}
      {activeStaff && (
        <div className="bg-[#EAE8E3] border-b border-[#D6D3CD] text-xs text-[#4B4E54]">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 py-1.5 flex items-center justify-between">
            <span>
              İşlem yapan personel: <strong className="text-[#18191B]">{activeStaff.name}</strong> ({activeStaff.role})
            </span>
          </div>
        </div>
      )}

      {/* Main Content */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 pb-20 sm:pb-6">
        {children}
      </main>

      {/* Mobile Bottom Nav */}
      <nav className="sm:hidden fixed bottom-0 inset-x-0 z-30 bg-[#18191B] border-t border-[#2E3035] grid grid-cols-6">
        {TABS.map((tab) => {
          const isActive = activeTab === tab.id;
          const shortLabel =
            tab.id === "dashboard"
              ? "Özet"
              : tab.id === "movements"
              ? "Hareket"
              : tab.id === "orders"
              ? "Sipariş"
              : tab.id === "materials"
              ? "Stok"
              : tab.id === "sites"
              ? "Şantiye"
              : "Araçlar";
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onTabChange(tab.id)}
              className={`min-h-[52px] px-1 text-[11px] font-semibold flex flex-col items-center justify-center ${
                isActive ? "text-[#D9531E] bg-[#26282C]" : "text-[#EAE8E3]"
              }`}
            >
              {shortLabel}
            </button>
          );
        })}
      </nav>
    </div>
  );
}

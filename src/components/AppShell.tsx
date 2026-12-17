"use client";

import React, { useEffect, useState } from "react";
import { changeUserPassword, getExportPayload, logoutUser, syncFromCloud } from "@/lib/local-store";
import { normalizeTr } from "@/lib/excel-import";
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
import { Material, NavTab, Order, Site, Staff, ToolAsset } from "./types";

interface AppShellProps {
  activeTab: NavTab;
  onTabChange: (tab: NavTab) => void;
  staffList: Staff[];
  activeStaffId: number | null;
  onSelectStaff: (id: number) => void;
  onAddStaff: (payload: { name: string; role: string; phone: string }) => Promise<void>;
  criticalCount: number;
  currentUser?: { username: string; displayName: string };
  onSyncCloud?: () => Promise<void>;
  materials?: Material[];
  sites?: Site[];
  orders?: Order[];
  tools?: ToolAsset[];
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
  onSelectStaff: _onSelectStaff,
  onAddStaff,
  criticalCount,
  currentUser,
  onSyncCloud,
  materials = [],
  sites = [],
  orders = [],
  tools = [],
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
  const [theme, setTheme] = useState<"light" | "dark">(() => {
    if (typeof window !== "undefined" && window.localStorage.getItem("ysr_theme_v1") === "dark") {
      return "dark";
    }
    return "light";
  });
  const [mountNow] = useState<number>(() => Date.now());
  const [showProfile, setShowProfile] = useState(false);
  const [showNotifs, setShowNotifs] = useState(false);
  const [showSearch, setShowSearch] = useState(false);
  const [globalQuery, setGlobalQuery] = useState("");
  const [oldPass, setOldPass] = useState("");
  const [newPass, setNewPass] = useState("");
  const [passMsg, setPassMsg] = useState<string | null>(null);

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
  }, [theme]);

  useEffect(() => {
    const unsub1 = subscribeSyncState(setSyncState);
    const unsub2 = subscribeCloudState(setCloudState);
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setShowSearch((v) => !v);
        setGlobalQuery("");
      }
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
          <div className="flex flex-wrap items-center gap-2 relative">
            <button
              type="button"
              onClick={() => {
                setShowSearch(true);
                setGlobalQuery("");
              }}
              className="min-h-[44px] px-3 rounded-[4px] bg-[#26282C] hover:bg-[#32353B] text-[#EAE8E3] border border-[#4B4E54] text-xs font-semibold inline-flex items-center gap-1.5"
            >
              <span>Ara</span>
              <span className="hidden sm:inline font-mono text-[10px] text-[#9E9A93]">Ctrl+K</span>
            </button>

            {/* Bildirim Zili */}
            {(() => {
              const activeOrdersCount = orders.filter(
                (o) => o.status === "Sipariş Verildi" || o.status === "Yolda"
              ).length;
              const over30ToolsCount = tools.filter(
                (t) =>
                  t.status === "Şantiyede" &&
                  t.updated_at &&
                  mountNow - Date.parse(t.updated_at.replace(" ", "T")) > 30 * 24 * 60 * 60 * 1000
              ).length;
              const notifCount = criticalCount + activeOrdersCount + over30ToolsCount;
              return (
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => {
                      setShowNotifs((v) => !v);
                      setShowProfile(false);
                    }}
                    className="min-h-[44px] px-3 rounded-[4px] bg-[#26282C] hover:bg-[#32353B] text-[#EAE8E3] border border-[#4B4E54] text-xs font-semibold inline-flex items-center gap-1.5"
                  >
                    <span>Bildirim</span>
                    {notifCount > 0 && (
                      <span className="px-1.5 py-0.5 rounded-[2px] bg-[#D9531E] text-white font-mono text-[10px]">
                        {notifCount}
                      </span>
                    )}
                  </button>
                  {showNotifs && (
                    <div className="absolute right-0 mt-1 w-72 bg-white text-[#18191B] border-2 border-[#18191B] rounded-[4px] z-50 p-3 space-y-2 text-xs">
                      <div className="font-bold border-b border-[#D6D3CD] pb-1.5 flex justify-between">
                        <span>Sistem Uyarıları</span>
                        <button type="button" onClick={() => setShowNotifs(false)} className="text-[#6E7178]">×</button>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          onTabChange("materials");
                          setShowNotifs(false);
                        }}
                        className="w-full text-left p-2 rounded-[4px] hover:bg-[#F4F3F0] flex justify-between"
                      >
                        <span>Kritik Stok</span>
                        <span className="font-mono font-bold text-[#B91C1C]">{criticalCount}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          onTabChange("orders");
                          setShowNotifs(false);
                        }}
                        className="w-full text-left p-2 rounded-[4px] hover:bg-[#F4F3F0] flex justify-between"
                      >
                        <span>Açık Siparişler</span>
                        <span className="font-mono font-bold text-[#1D4ED8]">{activeOrdersCount}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          onTabChange("tools");
                          setShowNotifs(false);
                        }}
                        className="w-full text-left p-2 rounded-[4px] hover:bg-[#F4F3F0] flex justify-between"
                      >
                        <span>30+ Gün Sahada Alet</span>
                        <span className="font-mono font-bold text-[#B45309]">{over30ToolsCount}</span>
                      </button>
                    </div>
                  )}
                </div>
              );
            })()}

            <button
              type="button"
              onClick={() => void (onSyncCloud ? onSyncCloud() : syncFromCloud())}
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
              onClick={() => setShowAddStaff((v) => !v)}
              className="min-h-[44px] px-3 rounded-[4px] bg-[#26282C] hover:bg-[#32353B] text-white border border-[#4B4E54] text-xs font-semibold transition-colors"
            >
              {showAddStaff ? "Kapat" : "+ Personel"}
            </button>

            {currentUser && (
              <div className="relative">
                <button
                  type="button"
                  onClick={() => {
                    setShowProfile((v) => !v);
                    setShowNotifs(false);
                    setPassMsg(null);
                  }}
                  className="min-h-[44px] px-3 rounded-[4px] bg-[#D9531E] hover:bg-[#B84214] text-white text-xs font-semibold inline-flex items-center gap-1.5"
                >
                  <span>{currentUser.displayName}</span>
                  <span>▼</span>
                </button>
                {showProfile && (
                  <div className="absolute right-0 mt-1 w-72 bg-white text-[#18191B] border-2 border-[#18191B] rounded-[4px] z-50 p-3 space-y-3 text-xs">
                    <div className="border-b border-[#D6D3CD] pb-2 flex justify-between items-center">
                      <div>
                        <div className="font-bold text-sm">{currentUser.displayName}</div>
                        <div className="text-[#6E7178]">{activeStaff?.role || "Personel"}</div>
                      </div>
                      <button type="button" onClick={() => setShowProfile(false)} className="text-[#6E7178] text-sm">×</button>
                    </div>

                    <div className="space-y-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          const next = theme === "dark" ? "light" : "dark";
                          setTheme(next);
                          document.documentElement.setAttribute("data-theme", next);
                          window.localStorage.setItem("ysr_theme_v1", next);
                        }}
                        className="w-full min-h-[38px] px-3 rounded-[4px] bg-[#F4F3F0] hover:bg-[#EAE8E3] text-left font-semibold"
                      >
                        Tema: {theme === "dark" ? "Açık Moda Geç" : "Koyu Moda Geç"}
                      </button>
                      <button
                        type="button"
                        onClick={() => void connectLocalFolder(getExportPayload())}
                        className="w-full min-h-[38px] px-3 rounded-[4px] bg-[#F4F3F0] hover:bg-[#EAE8E3] text-left font-semibold"
                      >
                        {syncState.connected ? `Klasör: ${syncState.folderName}` : "Yerel Klasör Bağla"}
                      </button>
                    </div>

                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        setPassMsg(null);
                        try {
                          changeUserPassword(currentUser.username, oldPass, newPass);
                          setOldPass("");
                          setNewPass("");
                          setPassMsg("Şifre güncellendi.");
                        } catch (err) {
                          setPassMsg((err as Error).message);
                        }
                      }}
                      className="border-t border-[#D6D3CD] pt-2 space-y-1.5"
                    >
                      <div className="font-semibold text-[#4B4E54]">Şifre Değiştir</div>
                      <input
                        type="password"
                        value={oldPass}
                        onChange={(e) => setOldPass(e.target.value)}
                        placeholder="Mevcut şifre"
                        className="w-full min-h-[36px] px-2 rounded-[4px] border border-[#9E9A93]"
                        required
                      />
                      <input
                        type="password"
                        value={newPass}
                        onChange={(e) => setNewPass(e.target.value)}
                        placeholder="Yeni şifre (en az 3 karakter)"
                        className="w-full min-h-[36px] px-2 rounded-[4px] border border-[#9E9A93]"
                        required
                      />
                      <button
                        type="submit"
                        className="w-full min-h-[36px] rounded-[4px] bg-[#18191B] text-white font-semibold"
                      >
                        Şifreyi Güncelle
                      </button>
                      {passMsg && <div className="text-[11px] font-semibold text-[#0F766E]">{passMsg}</div>}
                    </form>

                    <button
                      type="button"
                      onClick={() => {
                        logoutUser();
                        window.location.reload();
                      }}
                      className="w-full min-h-[38px] rounded-[4px] bg-[#FEE2E2] hover:bg-[#FCA5A5] text-[#B91C1C] font-semibold"
                    >
                      Çıkış Yap
                    </button>
                  </div>
                )}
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
      {/* Global Ctrl+K Search Modal */}
      {showSearch && (
        <div
          className="fixed inset-0 z-50 bg-black/50 flex items-start justify-center pt-20 p-4"
          onClick={() => setShowSearch(false)}
        >
          <div
            className="w-full max-w-lg bg-white text-[#18191B] border-2 border-[#18191B] rounded-[6px] overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-3 bg-[#F4F3F0] border-b border-[#D6D3CD] flex items-center gap-2">
              <input
                type="text"
                autoFocus
                value={globalQuery}
                onChange={(e) => setGlobalQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Escape") setShowSearch(false);
                }}
                placeholder="Malzeme, şantiye, sipariş veya el aleti ara..."
                className="w-full min-h-[42px] px-3 rounded-[4px] bg-white border border-[#9E9A93] text-sm focus:outline-none focus:border-[#D9531E]"
              />
              <button
                type="button"
                onClick={() => setShowSearch(false)}
                className="min-h-[42px] px-3 rounded-[4px] bg-[#EAE8E3] text-xs font-semibold"
              >
                Esc
              </button>
            </div>
            <div className="max-h-80 overflow-y-auto divide-y divide-[#EAE8E3] text-xs">
              {(() => {
                const q = normalizeTr(globalQuery);
                const matHits = materials
                  .filter((m) => !q || normalizeTr(`${m.code || ""} ${m.brand || ""} ${m.name}`).includes(q))
                  .slice(0, 8);
                const siteHits = sites
                  .filter((s) => !q || normalizeTr(`${s.name} ${s.location}`).includes(q))
                  .slice(0, 5);
                const toolHits = tools
                  .filter((t) => !q || normalizeTr(`${t.serial_no} ${t.name}`).includes(q))
                  .slice(0, 5);
                if (matHits.length === 0 && siteHits.length === 0 && toolHits.length === 0) {
                  return <div className="p-4 text-[#6E7178]">Sonuç bulunamadı.</div>;
                }
                return (
                  <>
                    {matHits.map((m) => (
                      <button
                        key={`m-${m.id}`}
                        type="button"
                        onClick={() => {
                          onTabChange("materials");
                          setShowSearch(false);
                        }}
                        className="w-full px-4 py-2.5 text-left hover:bg-[#F4F3F0] flex justify-between items-center"
                      >
                        <span>
                          <strong className="font-mono mr-1.5">{m.code || `MLZ-${m.id}`}</strong>
                          {m.name}
                        </span>
                        <span className="font-mono text-[#0F766E]">{m.stock} {m.unit}</span>
                      </button>
                    ))}
                    {siteHits.map((s) => (
                      <button
                        key={`s-${s.id}`}
                        type="button"
                        onClick={() => {
                          onTabChange("sites");
                          setShowSearch(false);
                        }}
                        className="w-full px-4 py-2.5 text-left hover:bg-[#F4F3F0] flex justify-between items-center"
                      >
                        <span>Şantiye: <strong>{s.name}</strong></span>
                        <span className="text-[#6E7178]">{s.location}</span>
                      </button>
                    ))}
                    {toolHits.map((t) => (
                      <button
                        key={`t-${t.id}`}
                        type="button"
                        onClick={() => {
                          onTabChange("tools");
                          setShowSearch(false);
                        }}
                        className="w-full px-4 py-2.5 text-left hover:bg-[#F4F3F0] flex justify-between items-center"
                      >
                        <span>Alet: <strong>{t.name}</strong></span>
                        <span className="text-[#6E7178]">{t.status}</span>
                      </button>
                    ))}
                  </>
                );
              })()}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

"use client";

import React, { useEffect, useState } from "react";
import {
  addDepot,
  addSite,
  deleteDepot,
  deleteSite,
  downloadMovementsCsv,
  getExportPayload,
  getSiteMaterialSummary,
  resetAllData,
  restoreStoreFromJson,
  toggleSiteArchived,
} from "@/lib/local-store";
import {
  connectLocalFolder,
  getSyncState,
  subscribeSyncState,
  syncToLocalFolder,
  type SyncState,
} from "@/lib/folder-sync";
import { Depot, Site } from "./types";

interface SitesReportsViewProps {
  sites: Site[];
  depots?: Depot[];
  onSiteCreated: () => Promise<void>;
}

export default function SitesReportsView({
  sites,
  depots = [{ id: 1, name: "Ana Depo", type: "Depo" }],
  onSiteCreated,
}: SitesReportsViewProps) {
  const [name, setName] = useState("");
  const [location, setLocation] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [expandedSiteId, setExpandedSiteId] = useState<number | null>(null);
  const [syncState, setSyncState] = useState<SyncState>(() => getSyncState());
  const [restoreMsg, setRestoreMsg] = useState<string | null>(null);
  const [depotName, setDepotName] = useState("");
  const [depotType, setDepotType] = useState<"Depo" | "Araç">("Araç");

  useEffect(() => {
    return subscribeSyncState(setSyncState);
  }, []);

  async function handleRestoreFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      restoreStoreFromJson(text);
      setRestoreMsg("Yedek başarıyla geri yüklendi.");
      await onSiteCreated();
    } catch (err) {
      setError((err as Error).message || "Yedek geri yüklenemedi.");
    } finally {
      e.target.value = "";
    }
  }

  // Export filters
  const [exportSiteId, setExportSiteId] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");

  async function handleCreateSite(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!name.trim() || !location.trim()) {
      setError("Şantiye adı ve konum zorunludur.");
      return;
    }

    setSubmitting(true);
    try {
      addSite(name.trim(), location.trim());
      setName("");
      setLocation("");
      await onSiteCreated();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSubmitting(false);
    }
  }

  function handleExportCsv() {
    downloadMovementsCsv(exportSiteId || undefined, startDate || undefined, endDate || undefined);
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-2xl font-bold text-[#18191B] tracking-tight">
          Şantiyeler &amp; Raporlar
        </h2>
        <p className="text-sm text-[#4B4E54]">
          Aktif şantiye listesi, yeni şantiye kaydı ve Excel/CSV hareket raporu
        </p>
      </div>

      {/* Excel/CSV Rapor İndir */}
      <section className="bg-white border border-[#D6D3CD] rounded-[6px] p-4 sm:p-6">
        <h3 className="font-display font-bold text-base text-[#18191B] mb-1">
          Excel / CSV Hareket Raporu İndir
        </h3>
        <p className="text-xs text-[#6E7178] mb-4">
          Şantiye ve tarih aralığı seçerek tüm depo hareketlerini UTF-8 CSV formatında indirin.
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 items-end">
          <div>
            <label className="block text-xs font-semibold text-[#4B4E54] mb-1">
              Şantiye
            </label>
            <select
              value={exportSiteId}
              onChange={(e) => setExportSiteId(e.target.value)}
              className="w-full min-h-[44px] px-3 rounded-[4px] bg-white border border-[#9E9A93] text-sm text-[#18191B] focus:outline-none focus:border-[#D9531E]"
            >
              <option value="">Tüm Şantiyeler</option>
              {sites.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#4B4E54] mb-1">
              Başlangıç Tarihi
            </label>
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="w-full min-h-[44px] px-3 rounded-[4px] bg-white border border-[#9E9A93] text-sm font-mono text-[#18191B] focus:outline-none focus:border-[#D9531E]"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#4B4E54] mb-1">
              Bitiş Tarihi
            </label>
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="w-full min-h-[44px] px-3 rounded-[4px] bg-white border border-[#9E9A93] text-sm font-mono text-[#18191B] focus:outline-none focus:border-[#D9531E]"
            />
          </div>

          <button
            type="button"
            onClick={handleExportCsv}
            className="min-h-[44px] px-5 rounded-[4px] bg-[#18191B] hover:bg-[#2E3035] text-white text-sm font-semibold transition-colors"
          >
            Excel / CSV İndir
          </button>
        </div>
      </section>

      {/* Yeni Şantiye Ekleme */}
      <section className="bg-white border border-[#D6D3CD] rounded-[6px] p-4 sm:p-6">
        <h3 className="font-display font-bold text-base text-[#18191B] mb-4">
          Yeni Şantiye Ekle
        </h3>
        <form
          onSubmit={handleCreateSite}
          className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-end"
        >
          <div>
            <label className="block text-xs font-semibold text-[#4B4E54] mb-1">
              Şantiye Adı *
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Örn: Kuzey Marmara Lojistik"
              className="w-full min-h-[44px] px-3 rounded-[4px] bg-white border border-[#9E9A93] text-sm text-[#18191B] focus:outline-none focus:border-[#D9531E]"
              required
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#4B4E54] mb-1">
              Konum / İlçe *
            </label>
            <input
              type="text"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="Örn: Tuzla, İstanbul"
              className="w-full min-h-[44px] px-3 rounded-[4px] bg-white border border-[#9E9A93] text-sm text-[#18191B] focus:outline-none focus:border-[#D9531E]"
              required
            />
          </div>
          <button
            type="submit"
            disabled={submitting}
            className="min-h-[44px] px-5 rounded-[4px] bg-[#D9531E] hover:bg-[#B84214] disabled:opacity-50 text-white text-sm font-semibold transition-colors"
          >
            {submitting ? "Ekleniyor..." : "Şantiye Ekle"}
          </button>
        </form>
        {error && (
          <div className="mt-3 p-3 rounded-[4px] bg-[#FEE2E2] border border-[#FCA5A5] text-sm text-[#B91C1C]">
            {error}
          </div>
        )}
      </section>

      {/* Şantiye Listesi */}
      <section className="bg-white border border-[#D6D3CD] rounded-[6px] overflow-hidden">
        <div className="px-4 py-3 bg-[#EAE8E3] border-b border-[#D6D3CD]">
          <h3 className="font-display font-bold text-base text-[#18191B]">
            Kayıtlı Şantiyeler ({sites.length})
          </h3>
        </div>
        {sites.length === 0 ? (
          <div className="p-6 text-sm text-[#6E7178]">Henüz şantiye kaydı yok.</div>
        ) : (
          <div className="divide-y divide-[#D6D3CD]">
            {sites.map((s) => {
              const isOpen = expandedSiteId === s.id;
              const summary = isOpen ? getSiteMaterialSummary(s.id) : [];
              return (
                <div key={s.id} className="px-4 py-3.5">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                      <div className="font-medium text-sm text-[#18191B] flex items-center gap-2">
                        <span>{s.name}</span>
                        {s.archived && (
                          <span className="px-1.5 py-0.5 rounded-[2px] bg-[#EAE8E3] text-[#4B4E54] text-[10px] font-semibold">
                            Tamamlandı (Arşiv)
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-[#6E7178]">{s.location}</div>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs text-[#6E7178] tabular-nums">
                        ID #{s.id}
                      </span>
                      <button
                        type="button"
                        onClick={async () => {
                          toggleSiteArchived(s.id);
                          await onSiteCreated();
                        }}
                        className="min-h-[38px] px-3 rounded-[4px] bg-white hover:bg-[#F4F3F0] border border-[#D6D3CD] text-[#4B4E54] text-xs font-semibold"
                      >
                        {s.archived ? "Aktif Et" : "Arşivle"}
                      </button>
                      <button
                        type="button"
                        onClick={() => setExpandedSiteId(isOpen ? null : s.id)}
                        className="min-h-[38px] px-3 rounded-[4px] bg-[#EAE8E3] hover:bg-[#D6D3CD] text-[#18191B] text-xs font-semibold"
                      >
                        {isOpen ? "Özeti Gizle" : "Malzeme Özeti"}
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          if (!window.confirm(`"${s.name}" şantiyesini silmek istediğinize emin misiniz?`)) return;
                          deleteSite(s.id);
                          await onSiteCreated();
                        }}
                        className="min-h-[38px] px-3 rounded-[4px] bg-[#FEF2F2] hover:bg-[#FEE2E2] text-[#B91C1C] border border-[#FCA5A5] text-xs font-semibold"
                      >
                        Sil
                      </button>
                    </div>
                  </div>
                  {isOpen && (
                    <div className="mt-3 border border-[#D6D3CD] rounded-[4px] overflow-x-auto bg-[#F4F3F0]">
                      {summary.length === 0 ? (
                        <div className="p-3 text-xs text-[#6E7178]">
                          Bu şantiyeye henüz malzeme çıkışı veya iadesi yapılmamış.
                        </div>
                      ) : (
                        <table className="w-full text-left border-collapse text-xs">
                          <thead>
                            <tr className="border-b border-[#D6D3CD] bg-[#EAE8E3] text-[#4B4E54] uppercase">
                              <th className="py-2 px-3">Malzeme</th>
                              <th className="py-2 px-3 text-right">Toplam Giden</th>
                              <th className="py-2 px-3 text-right">İade</th>
                              <th className="py-2 px-3 text-right">Sahada Net Kalan</th>
                              <th className="py-2 px-3 text-right">Net Maliyet (₺)</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-[#D6D3CD] bg-white">
                            {summary.map((row) => (
                              <tr key={row.material_id}>
                                <td className="py-2 px-3 font-medium">{row.material_name}</td>
                                <td className="py-2 px-3 text-right font-mono">{row.total_out} {row.material_unit}</td>
                                <td className="py-2 px-3 text-right font-mono text-[#B45309]">{row.total_return} {row.material_unit}</td>
                                <td className="py-2 px-3 text-right font-mono font-bold text-[#18191B]">{row.net_remaining} {row.material_unit}</td>
                                <td className="py-2 px-3 text-right font-mono font-semibold text-[#0F766E]">
                                  {row.net_cost > 0 ? `${row.net_cost.toLocaleString("tr-TR")} ₺` : "-"}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Depolar & Servis Araçları */}
      <section className="bg-white border border-[#D6D3CD] rounded-[6px] p-4 sm:p-6">
        <h3 className="font-display font-bold text-base text-[#18191B] mb-1">
          Depolar &amp; Servis Araçları ({depots.length})
        </h3>
        <p className="text-xs text-[#6E7178] mb-4">
          Ana depo dışında şantiyeye malzeme taşıyan servis araçları veya ek depolar tanımlayın.
        </p>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!depotName.trim()) return;
            addDepot(depotName, depotType);
            setDepotName("");
            await onSiteCreated();
          }}
          className="flex flex-wrap gap-2 mb-4"
        >
          <input
            type="text"
            value={depotName}
            onChange={(e) => setDepotName(e.target.value)}
            placeholder="Örn: 34 ABC 123 Kamyonet / İkitelli Depo"
            className="flex-1 min-w-[200px] min-h-[44px] px-3 rounded-[4px] bg-white border border-[#9E9A93] text-sm"
          />
          <select
            value={depotType}
            onChange={(e) => setDepotType(e.target.value as "Depo" | "Araç")}
            className="min-h-[44px] px-3 rounded-[4px] bg-white border border-[#9E9A93] text-sm"
          >
            <option value="Araç">Servis Aracı</option>
            <option value="Depo">Depo</option>
          </select>
          <button
            type="submit"
            className="min-h-[44px] px-4 rounded-[4px] bg-[#18191B] text-white text-sm font-semibold"
          >
            Ekle
          </button>
        </form>
        <div className="flex flex-wrap gap-2">
          {depots.map((d) => (
            <div
              key={d.id}
              className="inline-flex items-center gap-2 px-3 py-1.5 rounded-[4px] bg-[#F4F3F0] border border-[#D6D3CD] text-xs font-medium"
            >
              <span>{d.name} ({d.type})</span>
              {d.id !== 1 && (
                <button
                  type="button"
                  onClick={async () => {
                    deleteDepot(d.id);
                    await onSiteCreated();
                  }}
                  className="text-[#B91C1C] font-bold"
                >
                  ×
                </button>
              )}
            </div>
          ))}
        </div>
      </section>

      {/* Local Folder Auto-Sync Card */}
      <section className="bg-[#FFFFFF] border border-[#D6D3CD] rounded-[4px] p-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-3">
          <div>
            <h3 className="font-display font-bold text-base text-[#18191B]">
              Tarihli Yerel Klasöre Otomatik Senkronizasyon
            </h3>
            <p className="text-xs text-[#6E7178] mt-0.5">
              Seçtiğiniz klasörün içine her gün için tarihli klasör (<code>YYYY-MM-DD/</code>) açar; her işlemde JSON yedek ve Excel CSV dosyasını otomatik kaydeder.
            </p>
          </div>
          <span
            className={`px-2.5 py-1 rounded-[2px] text-xs font-mono font-semibold ${
              syncState.connected
                ? "bg-[#DCFCE7] text-[#15803D] border border-[#86EFAC]"
                : "bg-[#EAE8E3] text-[#4B4E54] border border-[#D6D3CD]"
            }`}
          >
            {syncState.connected ? `Bağlı: ${syncState.folderName}` : "Bağlı Değil"}
          </span>
        </div>

        {syncState.lastSyncAt && (
          <div className="text-xs font-mono text-[#4B4E54] mb-3">
            Son otomatik kayıt: {syncState.lastSyncAt}
          </div>
        )}
        {syncState.error && (
          <div className="mb-3 px-3 py-2 bg-[#FEF2F2] border border-[#B91C1C] text-[#B91C1C] text-xs">
            {syncState.error}
          </div>
        )}
        {restoreMsg && (
          <div className="mb-3 px-3 py-2 bg-[#DCFCE7] border border-[#15803D] text-[#15803D] text-xs">
            {restoreMsg}
          </div>
        )}

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => void connectLocalFolder(getExportPayload())}
            className="min-h-[44px] px-4 rounded-[4px] bg-[#D9531E] hover:bg-[#B84315] text-white text-sm font-semibold transition-colors"
          >
            {syncState.connected ? "Klasörü Değiştir" : "Klasör Seç & Bağla"}
          </button>
          {syncState.connected && (
            <button
              type="button"
              onClick={() => {
                const payload = getExportPayload();
                void syncToLocalFolder(payload.json, payload.csv);
              }}
              className="min-h-[44px] px-4 rounded-[4px] bg-[#18191B] hover:bg-[#2E3035] text-white text-sm font-semibold transition-colors"
            >
              Şimdi Senkronize Et
            </button>
          )}
          <label className="min-h-[44px] px-4 rounded-[4px] bg-[#EAE8E3] hover:bg-[#D6D3CD] text-[#18191B] border border-[#D6D3CD] text-sm font-semibold inline-flex items-center cursor-pointer transition-colors">
            Yedekten Geri Yükle (.json)
            <input
              type="file"
              accept=".json,application/json"
              onChange={handleRestoreFile}
              className="hidden"
            />
          </label>
          <button
            type="button"
            onClick={async () => {
              if (!window.confirm("Tüm demo/mevcut malzemeler, şantiyeler, hareketler ve siparişler silinecek. Sıfırdan temiz başlamak istediğinize emin misiniz?")) return;
              resetAllData();
              await onSiteCreated();
            }}
            className="min-h-[44px] px-4 rounded-[4px] bg-[#FEF2F2] hover:bg-[#FEE2E2] text-[#B91C1C] border border-[#FCA5A5] text-sm font-semibold transition-colors"
          >
            Tüm Verileri Sıfırla (Temiz Başla)
          </button>
        </div>
      </section>
    </div>
  );
}

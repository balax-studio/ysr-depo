"use client";

import React, { useState } from "react";
import {
  addSupplier,
  addTool,
  applyStockAudit,
  deleteSupplier,
  deleteTool,
  updateToolStatus,
} from "@/lib/local-store";
import { normalizeTr } from "@/lib/excel-import";
import type { Material, Site, Staff, Supplier, ToolAsset, ToolStatus } from "./types";

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function isOver30Days(tool: ToolAsset): boolean {
  if (tool.status !== "Şantiyede" || !tool.updated_at) return false;
  const ts = Date.parse(tool.updated_at.replace(" ", "T"));
  if (Number.isNaN(ts)) return false;
  return Date.now() - ts > 30 * 24 * 60 * 60 * 1000;
}

function printToolZimmet(t: ToolAsset) {
  const win = window.open("", "_blank", "width=700,height=600");
  if (!win) return;
  win.document.write(`<!DOCTYPE html><html lang="tr"><head><meta charset="utf-8" /><title>Zimmet Tutanağı #${t.id}</title>
<style>body{font-family:Arial,sans-serif;padding:28px;color:#18191B}h2{border-bottom:2px solid #18191B;padding-bottom:8px}table{width:100%;border-collapse:collapse;margin:16px 0}th,td{border:1px solid #D6D3CD;padding:10px;text-align:left;font-size:13px}th{background:#F4F3F0;width:180px}.signs{display:flex;gap:24px;margin-top:48px}.sign{flex:1;border-top:1px solid #18191B;padding-top:8px;text-align:center;font-size:12px}</style></head>
<body><h2>YSR DEPO — EL ALETİ ZİMMET TUTANAĞI</h2>
<table>
<tr><th>Tarih</th><td>${escapeHtml(t.updated_at)}</td></tr>
<tr><th>Alet / Ekipman</th><td>${escapeHtml(t.name)}</td></tr>
<tr><th>Seri / Demirbaş No</th><td>${escapeHtml(t.serial_no || "-")}</td></tr>
<tr><th>Durum</th><td>${escapeHtml(t.status)}</td></tr>
<tr><th>Şantiye / Konum</th><td>${escapeHtml(t.site_name || "Merkez Depo")}</td></tr>
<tr><th>Zimmetli Personel</th><td>${escapeHtml(t.staff_name || "-")}</td></tr>
<tr><th>Not</th><td>${escapeHtml(t.note || "-")}</td></tr>
</table>
<div class="signs"><div class="sign">Teslim Eden (Depo)</div><div class="sign">Teslim Alan (${escapeHtml(t.staff_name || "Personel")})</div></div>
<script>window.onload=()=>window.print();</script></body></html>`);
  win.document.close();
}

function normalizeWaPhone(phone: string): string {
  const digits = phone.replace(/\D/g, "");
  if (digits.startsWith("0")) return "90" + digits.slice(1);
  if (digits.startsWith("90")) return digits;
  return digits;
}

interface ToolsHubViewProps {
  tools: ToolAsset[];
  suppliers: Supplier[];
  materials: Material[];
  sites: Site[];
  staffList: Staff[];
  onChanged: () => Promise<void>;
}

export default function ToolsHubView({
  tools,
  suppliers,
  materials,
  sites,
  staffList,
  onChanged,
}: ToolsHubViewProps) {
  const [subTab, setSubTab] = useState<"tools" | "suppliers" | "audit">("tools");

  // Tools state
  const [tName, setTName] = useState("");
  const [tSerial, setTSerial] = useState("");
  const [tStatus, setTStatus] = useState<ToolStatus>("Depoda");
  const [tSiteId, setTSiteId] = useState("");
  const [tStaff, setTStaff] = useState("");
  const [tNote, setTNote] = useState("");

  // Suppliers state
  const [sName, setSName] = useState("");
  const [sContact, setSContact] = useState("");
  const [sPhone, setSPhone] = useState("");
  const [sCat, setSCat] = useState("");
  const [sNote, setSNote] = useState("");

  // Stock Audit state
  const [auditSearch, setAuditSearch] = useState("");
  const [counts, setCounts] = useState<Record<number, string>>({});
  const [auditMsg, setAuditMsg] = useState<string | null>(null);

  const auditMaterials = materials
    .filter((m) => {
      const tokens = normalizeTr(auditSearch).split(" ").filter(Boolean);
      if (tokens.length === 0) return true;
      const hay = normalizeTr(`${m.code || ""} ${m.brand || ""} ${m.name}`);
      return tokens.every((t) => hay.includes(t));
    })
    .slice(0, 50);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl font-bold text-[#18191B] tracking-tight">
            Ek Araçlar (Opsiyonel)
          </h2>
          <p className="text-sm text-[#4B4E54]">
            El aletleri zimmeti, tedarikçi rehberi ve ay sonu stok sayım farkı
          </p>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              { id: "tools", label: `El Aletleri (${tools.length})` },
              { id: "suppliers", label: `Tedarikçiler (${suppliers.length})` },
              { id: "audit", label: "Stok Sayım" },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSubTab(tab.id)}
              className={`min-h-[40px] px-3.5 rounded-[4px] text-xs font-semibold border ${
                subTab === tab.id
                  ? "bg-[#18191B] text-white border-[#18191B]"
                  : "bg-white text-[#4B4E54] border-[#D6D3CD] hover:bg-[#EAE8E3]"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* 1. El Aletleri & Zimmet */}
      {subTab === "tools" && (
        <div className="space-y-6">
          <section className="bg-white border border-[#D6D3CD] rounded-[6px] p-4 sm:p-6">
            <h3 className="font-display font-bold text-base text-[#18191B] mb-4">
              Yeni El Aleti / Demirbaş Ekle
            </h3>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!tName.trim()) return;
                addTool({
                  name: tName,
                  serial_no: tSerial,
                  status: tStatus,
                  site_id: tSiteId ? Number(tSiteId) : null,
                  staff_name: tStaff,
                  note: tNote,
                });
                setTName("");
                setTSerial("");
                setTNote("");
                await onChanged();
              }}
              className="grid grid-cols-1 sm:grid-cols-6 gap-3 items-end"
            >
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-[#4B4E54] mb-1">
                  Alet / Ekipman Adı *
                </label>
                <input
                  type="text"
                  required
                  value={tName}
                  onChange={(e) => setTName(e.target.value)}
                  placeholder="Örn: Hilti Kırıcı Delici"
                  className="w-full min-h-[44px] px-3 rounded-[4px] bg-white border border-[#9E9A93] text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#4B4E54] mb-1">
                  Seri / Demirbaş No
                </label>
                <input
                  type="text"
                  value={tSerial}
                  onChange={(e) => setTSerial(e.target.value)}
                  placeholder="Örn: HLT-04"
                  className="w-full min-h-[44px] px-3 rounded-[4px] bg-white border border-[#9E9A93] text-sm font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#4B4E54] mb-1">
                  Durum
                </label>
                <select
                  value={tStatus}
                  onChange={(e) => setTStatus(e.target.value as ToolStatus)}
                  className="w-full min-h-[44px] px-3 rounded-[4px] bg-white border border-[#9E9A93] text-sm"
                >
                  <option value="Depoda">Depoda</option>
                  <option value="Şantiyede">Şantiyede</option>
                  <option value="Bakımda">Bakımda</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#4B4E54] mb-1">
                  Şantiye
                </label>
                <select
                  value={tSiteId}
                  onChange={(e) => setTSiteId(e.target.value)}
                  className="w-full min-h-[44px] px-3 rounded-[4px] bg-white border border-[#9E9A93] text-sm"
                >
                  <option value="">Merkez Depo</option>
                  {sites.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#4B4E54] mb-1">
                  Zimmetli Kişi
                </label>
                <select
                  value={tStaff}
                  onChange={(e) => setTStaff(e.target.value)}
                  className="w-full min-h-[44px] px-3 rounded-[4px] bg-white border border-[#9E9A93] text-sm"
                >
                  <option value="">Seçilmedi</option>
                  {staffList.map((st) => (
                    <option key={st.id} value={st.name}>
                      {st.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="sm:col-span-5">
                <input
                  type="text"
                  value={tNote}
                  onChange={(e) => setTNote(e.target.value)}
                  placeholder="Not (opsiyonel)"
                  className="w-full min-h-[44px] px-3 rounded-[4px] bg-white border border-[#9E9A93] text-sm"
                />
              </div>
              <button
                type="submit"
                className="min-h-[44px] px-4 rounded-[4px] bg-[#D9531E] hover:bg-[#B84214] text-white text-sm font-semibold"
              >
                Ekle
              </button>
            </form>
          </section>

          <section className="bg-white border border-[#D6D3CD] rounded-[6px] overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="bg-[#F4F3F0] border-b border-[#D6D3CD] text-xs font-semibold uppercase text-[#4B4E54]">
                  <th className="py-3 px-4">Alet</th>
                  <th className="py-3 px-4">Durum</th>
                  <th className="py-3 px-4">Konum / Şantiye</th>
                  <th className="py-3 px-4">Zimmetli</th>
                  <th className="py-3 px-4 text-right">İşlem</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#D6D3CD]">
                {tools.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-6 px-4 text-center text-[#6E7178]">
                      Henüz kayıtlı el aleti yok.
                    </td>
                  </tr>
                ) : (
                  tools.map((t) => (
                    <tr key={t.id}>
                      <td className="py-3 px-4 font-medium">
                        {t.serial_no && (
                          <span className="mr-2 px-1.5 py-0.5 rounded-[2px] bg-[#EAE8E3] font-mono text-xs">
                            {t.serial_no}
                          </span>
                        )}
                        {t.name}
                        {isOver30Days(t) && (
                          <span className="ml-2 px-1.5 py-0.5 rounded-[2px] bg-[#FEF3C7] text-[#B45309] border border-[#FCD34D] text-[10px] font-semibold">
                            30+ Gün Sahada
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4">
                        <select
                          value={t.status}
                          onChange={async (e) => {
                            updateToolStatus(t.id, e.target.value as ToolStatus, t.site_id, t.staff_name);
                            await onChanged();
                          }}
                          className="min-h-[38px] px-2 rounded-[4px] bg-white border border-[#9E9A93] text-xs font-semibold"
                        >
                          <option value="Depoda">Depoda</option>
                          <option value="Şantiyede">Şantiyede</option>
                          <option value="Bakımda">Bakımda</option>
                        </select>
                      </td>
                      <td className="py-3 px-4 text-[#4B4E54]">
                        <select
                          value={t.site_id ? String(t.site_id) : ""}
                          onChange={async (e) => {
                            const nextSite = e.target.value ? Number(e.target.value) : null;
                            updateToolStatus(t.id, t.status, nextSite, t.staff_name);
                            await onChanged();
                          }}
                          className="min-h-[38px] px-2 rounded-[4px] bg-white border border-[#9E9A93] text-xs"
                        >
                          <option value="">Merkez Depo</option>
                          {sites.filter((s) => !s.archived).map((s) => (
                            <option key={s.id} value={s.id}>
                              {s.name}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="py-3 px-4 text-[#4B4E54]">
                        <select
                          value={t.staff_name || ""}
                          onChange={async (e) => {
                            updateToolStatus(t.id, t.status, t.site_id, e.target.value);
                            await onChanged();
                          }}
                          className="min-h-[38px] px-2 rounded-[4px] bg-white border border-[#9E9A93] text-xs"
                        >
                          <option value="">Seçilmedi</option>
                          {staffList.map((st) => (
                            <option key={st.id} value={st.name}>
                              {st.name}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => printToolZimmet(t)}
                            className="min-h-[38px] px-2.5 rounded-[4px] bg-[#18191B] text-white text-xs font-semibold"
                          >
                            Zimmet Fişi
                          </button>
                          <a
                            href={`https://wa.me/?text=${encodeURIComponent(`*YSR Depo Zimmet*\nAlet: ${t.name} (${t.serial_no || "-"})\nDurum: ${t.status}\nYer: ${t.site_name || "Merkez Depo"}\nZimmetli: ${t.staff_name || "-"}`)}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="min-h-[38px] px-2.5 rounded-[4px] bg-[#DCFCE7] text-[#15803D] border border-[#86EFAC] text-xs font-semibold inline-flex items-center"
                          >
                            WhatsApp
                          </a>
                          <button
                            type="button"
                            onClick={async () => {
                              if (!window.confirm(`"${t.name}" silinsin mi?`)) return;
                              deleteTool(t.id);
                              await onChanged();
                            }}
                            className="min-h-[38px] px-3 rounded-[4px] bg-[#FEF2F2] text-[#B91C1C] border border-[#FCA5A5] text-xs font-semibold"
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
          </section>
        </div>
      )}

      {/* 2. Tedarikçiler */}
      {subTab === "suppliers" && (
        <div className="space-y-6">
          <section className="bg-white border border-[#D6D3CD] rounded-[6px] p-4 sm:p-6">
            <h3 className="font-display font-bold text-base text-[#18191B] mb-4">
              Yeni Tedarikçi Ekle
            </h3>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!sName.trim()) return;
                addSupplier({
                  name: sName,
                  contact_name: sContact,
                  phone: sPhone,
                  category: sCat,
                  note: sNote,
                });
                setSName("");
                setSContact("");
                setSPhone("");
                setSCat("");
                setSNote("");
                await onChanged();
              }}
              className="grid grid-cols-1 sm:grid-cols-5 gap-3 items-end"
            >
              <div>
                <label className="block text-xs font-semibold text-[#4B4E54] mb-1">Firma Adı *</label>
                <input
                  type="text"
                  required
                  value={sName}
                  onChange={(e) => setSName(e.target.value)}
                  placeholder="Örn: Özkan Tesisat"
                  className="w-full min-h-[44px] px-3 rounded-[4px] bg-white border border-[#9E9A93] text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#4B4E54] mb-1">Yetkili</label>
                <input
                  type="text"
                  value={sContact}
                  onChange={(e) => setSContact(e.target.value)}
                  placeholder="Ad Soyad"
                  className="w-full min-h-[44px] px-3 rounded-[4px] bg-white border border-[#9E9A93] text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#4B4E54] mb-1">Telefon</label>
                <input
                  type="text"
                  value={sPhone}
                  onChange={(e) => setSPhone(e.target.value)}
                  placeholder="05XX XXX XX XX"
                  className="w-full min-h-[44px] px-3 rounded-[4px] bg-white border border-[#9E9A93] text-sm font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#4B4E54] mb-1">Kategori / Marka</label>
                <input
                  type="text"
                  value={sCat}
                  onChange={(e) => setSCat(e.target.value)}
                  placeholder="GF Hakan / Vana"
                  className="w-full min-h-[44px] px-3 rounded-[4px] bg-white border border-[#9E9A93] text-sm"
                />
              </div>
              <button
                type="submit"
                className="min-h-[44px] px-4 rounded-[4px] bg-[#D9531E] hover:bg-[#B84214] text-white text-sm font-semibold"
              >
                Tedarikçi Ekle
              </button>
            </form>
          </section>

          <section className="bg-white border border-[#D6D3CD] rounded-[6px] overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="bg-[#F4F3F0] border-b border-[#D6D3CD] text-xs font-semibold uppercase text-[#4B4E54]">
                  <th className="py-3 px-4">Firma</th>
                  <th className="py-3 px-4">Yetkili</th>
                  <th className="py-3 px-4">Telefon</th>
                  <th className="py-3 px-4">Kategori</th>
                  <th className="py-3 px-4 text-right">İşlem</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#D6D3CD]">
                {suppliers.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-6 px-4 text-center text-[#6E7178]">
                      Henüz kayıtlı tedarikçi yok.
                    </td>
                  </tr>
                ) : (
                  suppliers.map((sup) => (
                    <tr key={sup.id}>
                      <td className="py-3 px-4 font-medium">{sup.name}</td>
                      <td className="py-3 px-4 text-[#4B4E54]">{sup.contact_name || "-"}</td>
                      <td className="py-3 px-4 font-mono">
                        {sup.phone ? (
                          <a href={`tel:${sup.phone}`} className="text-[#D9531E] underline">
                            {sup.phone}
                          </a>
                        ) : (
                          "-"
                        )}
                      </td>
                      <td className="py-3 px-4 text-[#4B4E54]">{sup.category || "-"}</td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          {sup.phone && (
                            <a
                              href={`https://wa.me/${normalizeWaPhone(sup.phone)}?text=${encodeURIComponent(`Merhaba ${sup.contact_name || sup.name}, YSR Depo'dan malzeme teklifi/siparişi hakkında yazıyorum.`)}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="min-h-[38px] px-2.5 rounded-[4px] bg-[#DCFCE7] text-[#15803D] border border-[#86EFAC] text-xs font-semibold inline-flex items-center"
                            >
                              WhatsApp
                            </a>
                          )}
                          <button
                            type="button"
                            onClick={async () => {
                              if (!window.confirm(`"${sup.name}" silinsin mi?`)) return;
                              deleteSupplier(sup.id);
                              await onChanged();
                            }}
                            className="min-h-[38px] px-3 rounded-[4px] bg-[#FEF2F2] text-[#B91C1C] border border-[#FCA5A5] text-xs font-semibold"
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
          </section>
        </div>
      )}

      {/* 3. Stok Sayım & Fire Farkı */}
      {subTab === "audit" && (
        <section className="bg-white border border-[#D6D3CD] rounded-[6px] overflow-hidden">
          <div className="p-4 bg-[#EAE8E3] border-b border-[#D6D3CD] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="font-display font-bold text-base text-[#18191B]">
                Stok Sayım &amp; Fire Farkı
              </h3>
              <p className="text-xs text-[#4B4E54]">
                Fiili sayımı girin, farkı görün ve tek tıkla sistem stoğunu eşitleyin.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="search"
                value={auditSearch}
                onChange={(e) => setAuditSearch(e.target.value)}
                placeholder="Kod, marka veya malzeme ara..."
                className="min-h-[44px] px-3 rounded-[4px] bg-white border border-[#9E9A93] text-sm sm:w-64"
              />
              <button
                type="button"
                onClick={() => {
                  const diffs = materials
                    .filter((m) => counts[m.id] !== undefined && counts[m.id] !== "" && Number(counts[m.id]) !== m.stock)
                    .map((m) => [m.code || `MLZ-${m.id}`, m.name, m.unit, m.stock, Number(counts[m.id]), Number(counts[m.id]) - m.stock].join(";"));
                  if (diffs.length === 0) return;
                  const csv = "\uFEFF" + ["Kod;Malzeme;Birim;Sistem;Fiili;Fark", ...diffs].join("\r\n");
                  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
                  const url = URL.createObjectURL(blob);
                  const a = document.createElement("a");
                  a.href = url;
                  a.download = `ysr-sayim-fark-${new Date().toISOString().slice(0, 10)}.csv`;
                  a.click();
                  URL.revokeObjectURL(url);
                }}
                className="min-h-[44px] px-3 rounded-[4px] bg-white hover:bg-[#F4F3F0] text-[#18191B] border border-[#9E9A93] text-xs font-semibold"
              >
                Fark Raporu (CSV)
              </button>
              <button
                type="button"
                onClick={async () => {
                  const payload = Object.entries(counts)
                    .filter(([, val]) => val !== "" && !Number.isNaN(Number(val)))
                    .map(([id, val]) => ({ material_id: Number(id), counted_stock: Number(val) }));
                  if (payload.length === 0) return;
                  const changed = applyStockAudit(payload);
                  setCounts({});
                  setAuditMsg(`${changed} malzemenin stoğu fiili sayıma göre güncellendi.`);
                  await onChanged();
                }}
                className="min-h-[44px] px-4 rounded-[4px] bg-[#D9531E] hover:bg-[#B84214] text-white text-sm font-semibold"
              >
                Sayımı Uygula
              </button>
            </div>
          </div>

          {auditMsg && (
            <div className="m-4 p-3 rounded-[4px] bg-[#DCFCE7] border border-[#86EFAC] text-sm text-[#15803D]">
              {auditMsg}
            </div>
          )}

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="bg-[#F4F3F0] border-b border-[#D6D3CD] text-xs font-semibold uppercase text-[#4B4E54]">
                  <th className="py-3 px-4">Malzeme</th>
                  <th className="py-3 px-4 text-right">Sistem Stoğu</th>
                  <th className="py-3 px-4 text-right">Fiili Sayım</th>
                  <th className="py-3 px-4 text-right">Fark</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#D6D3CD]">
                {auditMaterials.map((m) => {
                  const val = counts[m.id] ?? "";
                  const diff = val !== "" && !Number.isNaN(Number(val)) ? Number(val) - m.stock : null;
                  return (
                    <tr key={m.id}>
                      <td className="py-2.5 px-4 font-medium">
                        <span className="mr-2 px-1.5 py-0.5 rounded-[2px] bg-[#EAE8E3] font-mono text-xs">
                          {m.code || `MLZ-${m.id}`}
                        </span>
                        {m.name} ({m.unit})
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono">{m.stock}</td>
                      <td className="py-2.5 px-4 text-right">
                        <input
                          type="number"
                          step="any"
                          min="0"
                          value={val}
                          onChange={(e) => setCounts((prev) => ({ ...prev, [m.id]: e.target.value }))}
                          placeholder={String(m.stock)}
                          className="w-24 min-h-[38px] px-2 rounded-[4px] bg-white border border-[#9E9A93] text-right font-mono text-sm"
                        />
                      </td>
                      <td
                        className={`py-2.5 px-4 text-right font-mono font-bold ${
                          diff === null
                            ? "text-[#6E7178]"
                            : diff < 0
                            ? "text-[#B91C1C]"
                            : diff > 0
                            ? "text-[#15803D]"
                            : "text-[#4B4E54]"
                        }`}
                      >
                        {diff === null ? "-" : diff > 0 ? `+${diff}` : diff}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}

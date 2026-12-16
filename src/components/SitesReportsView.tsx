"use client";

import React, { useState } from "react";
import { Site } from "./types";

interface SitesReportsViewProps {
  sites: Site[];
  onSiteCreated: () => Promise<void>;
}

export default function SitesReportsView({
  sites,
  onSiteCreated,
}: SitesReportsViewProps) {
  const [name, setName] = useState("");
  const [location, setLocation] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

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
      const res = await fetch("/api/sites", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          location: location.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Şantiye eklenemedi.");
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
    const params = new URLSearchParams();
    if (exportSiteId) params.set("site_id", exportSiteId);
    if (startDate) params.set("start_date", startDate);
    if (endDate) params.set("end_date", endDate);
    const qs = params.toString();
    window.location.href = `/api/export${qs ? `?${qs}` : ""}`;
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
            {sites.map((s) => (
              <div
                key={s.id}
                className="px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
              >
                <div>
                  <div className="font-medium text-sm text-[#18191B]">{s.name}</div>
                  <div className="text-xs text-[#6E7178]">{s.location}</div>
                </div>
                <span className="font-mono text-xs text-[#6E7178] tabular-nums">
                  ID #{s.id}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

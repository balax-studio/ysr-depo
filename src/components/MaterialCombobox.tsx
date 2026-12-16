"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { normalizeTr } from "@/lib/excel-import";
import type { Material } from "./types";

const RECENT_KEY = "ysr_recent_materials_v1";

function getRecentIds(): number[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(RECENT_KEY);
    return raw ? (JSON.parse(raw) as number[]) : [];
  } catch {
    return [];
  }
}

function pushRecentId(id: number) {
  if (typeof window === "undefined") return;
  const prev = getRecentIds().filter((x) => x !== id);
  window.localStorage.setItem(RECENT_KEY, JSON.stringify([id, ...prev].slice(0, 5)));
}

interface MaterialComboboxProps {
  materials: Material[];
  value: string;
  onChange: (materialId: string) => void;
  prioritizeInStock?: boolean;
  placeholder?: string;
}

export default function MaterialCombobox({
  materials,
  value,
  onChange,
  prioritizeInStock = false,
  placeholder = "Kod, marka veya malzeme ara (örn: 110 dirsek)...",
}: MaterialComboboxProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [highlightIdx, setHighlightIdx] = useState(0);
  const containerRef = useRef<HTMLDivElement>(null);

  const selected = useMemo(
    () => materials.find((m) => String(m.id) === String(value)) || null,
    [materials, value]
  );

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const filtered = useMemo(() => {
    const tokens = normalizeTr(query).split(" ").filter(Boolean);
    let list = materials;
    if (tokens.length > 0) {
      list = materials.filter((m) => {
        const hay = normalizeTr(`${m.code || ""} ${m.brand || ""} ${m.name} ${m.unit}`);
        return tokens.every((t) => hay.includes(t));
      });
    } else {
      const recentIds = getRecentIds();
      const recentSet = new Set(recentIds);
      const recents = recentIds
        .map((id) => materials.find((m) => m.id === id))
        .filter((m): m is Material => Boolean(m));
      const rest = materials.filter((m) => !recentSet.has(m.id));
      list = [...recents, ...rest];
    }
    if (prioritizeInStock && tokens.length > 0) {
      list = [...list].sort((a, b) => (b.stock > 0 ? 1 : 0) - (a.stock > 0 ? 1 : 0));
    }
    return list.slice(0, 40);
  }, [materials, query, prioritizeInStock]);

  function selectItem(m: Material) {
    pushRecentId(m.id);
    onChange(String(m.id));
    setOpen(false);
    setQuery("");
  }

  return (
    <div ref={containerRef} className="relative w-full">
      <button
        type="button"
        onClick={() => {
          setOpen((v) => !v);
          setQuery("");
          setHighlightIdx(0);
        }}
        className="w-full min-h-[44px] px-3 rounded-[4px] bg-white border border-[#9E9A93] text-left text-sm text-[#18191B] flex items-center justify-between gap-2 focus:outline-none focus:border-[#D9531E]"
      >
        <span className="truncate">
          {selected
            ? `[${selected.code || `MLZ-${selected.id}`}] ${selected.name} (${selected.stock} ${selected.unit})`
            : "Malzeme seçin..."}
        </span>
        <span className="text-xs text-[#6E7178] shrink-0">▼</span>
      </button>

      {open && (
        <div className="absolute z-40 mt-1 w-full bg-white border-2 border-[#18191B] rounded-[4px] overflow-hidden">
          <div className="p-2 bg-[#F4F3F0] border-b border-[#D6D3CD] flex items-center gap-1.5">
            <input
              type="text"
              autoFocus
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setHighlightIdx(0);
              }}
              onKeyDown={(e) => {
                if (e.key === "ArrowDown") {
                  e.preventDefault();
                  setHighlightIdx((i) => Math.min(i + 1, Math.max(0, filtered.length - 1)));
                } else if (e.key === "ArrowUp") {
                  e.preventDefault();
                  setHighlightIdx((i) => Math.max(0, i - 1));
                } else if (e.key === "Enter" && filtered[highlightIdx]) {
                  e.preventDefault();
                  selectItem(filtered[highlightIdx]);
                } else if (e.key === "Escape") {
                  setOpen(false);
                }
              }}
              placeholder={placeholder}
              className="w-full min-h-[40px] px-3 rounded-[4px] bg-white border border-[#9E9A93] text-sm text-[#18191B] focus:outline-none focus:border-[#D9531E]"
            />
            {query && (
              <button
                type="button"
                onClick={() => {
                  setQuery("");
                  setHighlightIdx(0);
                }}
                aria-label="Aramayı temizle"
                className="min-h-[40px] px-2.5 rounded-[4px] bg-[#EAE8E3] hover:bg-[#D6D3CD] text-xs font-bold text-[#18191B]"
              >
                ×
              </button>
            )}
          </div>
          <div className="max-h-64 overflow-y-auto divide-y divide-[#EAE8E3]">
            {filtered.length === 0 ? (
              <div className="p-3 text-xs text-[#6E7178]">Eşleşen malzeme bulunamadı.</div>
            ) : (
              filtered.map((m, idx) => {
                const isSelected = String(m.id) === String(value);
                const isHighlighted = idx === highlightIdx;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => selectItem(m)}
                    className={`w-full px-3 py-2.5 text-left text-xs flex items-center justify-between gap-2 hover:bg-[#F4F3F0] ${
                      isSelected ? "bg-[#FCECE5] font-semibold" : isHighlighted ? "bg-[#F4F3F0]" : ""
                    }`}
                  >
                    <div className="min-w-0">
                      <span className="font-mono text-[11px] text-[#4B4E54] mr-1.5">
                        {m.code || `MLZ-${m.id}`}
                      </span>
                      {m.brand && (
                        <span className="px-1.5 py-0.5 mr-1.5 rounded-[2px] bg-[#FEF3C7] text-[#B45309] text-[10px] font-semibold">
                          {m.brand}
                        </span>
                      )}
                      <span className="text-[#18191B]">{m.name}</span>
                    </div>
                    <span
                      className={`font-mono shrink-0 ${
                        m.stock > 0 ? "text-[#0F766E] font-semibold" : "text-[#6E7178]"
                      }`}
                    >
                      {m.stock} {m.unit}
                    </span>
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}

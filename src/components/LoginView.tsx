"use client";

import React, { useState } from "react";

export default function LoginView() {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!username.trim() || !password) {
      setError("Kullanıcı adı ve şifre zorunludur.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username: username.trim(), password }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Kullanıcı adı veya şifre hatalı.");
      }
      window.location.reload();
    } catch (err) {
      setError((err as Error).message);
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-[#F4F3F0] px-4 py-8">
      <div className="w-full max-w-md bg-white border border-[#D6D3CD] rounded-[6px] overflow-hidden">
        {/* Top Asphalt Header */}
        <div className="bg-[#18191B] px-6 py-5 border-b border-[#2E3035] flex items-center gap-3">
          <div className="w-10 h-10 rounded-[4px] bg-[#D9531E] flex items-center justify-center font-display font-bold text-white text-base tracking-tight shrink-0">
            YSR
          </div>
          <div>
            <h1 className="font-display font-bold text-xl text-white leading-tight">
              YSR Depo
            </h1>
            <p className="text-xs text-[#9E9A93] leading-tight">
              Şantiye Malzeme &amp; Stok Kontrolü
            </p>
          </div>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div>
            <h2 className="font-display font-bold text-lg text-[#18191B]">
              Sistem Girişi
            </h2>
            <p className="text-xs text-[#4B4E54]">
              Devam etmek için kullanıcı bilgilerinizi girin.
            </p>
          </div>

          {error && (
            <div className="p-3 rounded-[4px] bg-[#FEE2E2] border border-[#FCA5A5] text-sm text-[#B91C1C]">
              {error}
            </div>
          )}

          <div>
            <label
              htmlFor="login-username"
              className="block text-xs font-semibold text-[#4B4E54] mb-1"
            >
              Kullanıcı Adı
            </label>
            <input
              id="login-username"
              type="text"
              autoComplete="username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="Kullanıcı adınız"
              className="w-full min-h-[44px] px-3 rounded-[4px] bg-white border border-[#9E9A93] text-sm text-[#18191B] focus:outline-none focus:border-[#D9531E]"
              required
            />
          </div>

          <div>
            <label
              htmlFor="login-password"
              className="block text-xs font-semibold text-[#4B4E54] mb-1"
            >
              Şifre
            </label>
            <input
              id="login-password"
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full min-h-[44px] px-3 rounded-[4px] bg-white border border-[#9E9A93] text-sm text-[#18191B] focus:outline-none focus:border-[#D9531E]"
              required
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full min-h-[44px] px-5 rounded-[4px] bg-[#D9531E] hover:bg-[#B84214] disabled:opacity-50 text-white text-sm font-semibold transition-colors"
          >
            {submitting ? "Giriş Yapılıyor..." : "Giriş Yap"}
          </button>
        </form>
      </div>
    </div>
  );
}

"use client";

import { FormEvent, useState } from "react";
import { loginUser, type AuthUser } from "@/lib/local-store";

interface LoginViewProps {
  onSuccess?: (user: AuthUser) => void;
}

export function LoginView({ onSuccess }: LoginViewProps) {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const user = loginUser(username, password);
      if (onSuccess) {
        onSuccess(user);
      } else {
        window.location.reload();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Giriş başarısız.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#F4F3F0] text-[#1A1D1E] flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-[#FFFFFF] border-2 border-[#1A1D1E] p-6 sm:p-8">
        <div className="border-b-2 border-[#D6D3CD] pb-4 mb-6">
          <div className="inline-block bg-[#D9531E] text-white text-xs font-mono font-bold px-2.5 py-1 tracking-wider uppercase mb-2">
            YSR DEPO
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-[#1A1D1E]">
            Malzeme & Şantiye Takip
          </h1>
          <p className="text-sm text-[#57534E] mt-1">
            Devam etmek için personel hesabınızla giriş yapın.
          </p>
        </div>

        {error && (
          <div
            role="alert"
            className="mb-4 border border-[#B91C1C] bg-[#FEF2F2] text-[#B91C1C] px-3 py-2.5 text-sm font-medium"
          >
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label
              htmlFor="login-username"
              className="block text-xs font-mono font-semibold uppercase tracking-wider text-[#57534E] mb-1.5"
            >
              Kullanıcı Adı
            </label>
            <input
              id="login-username"
              type="text"
              autoComplete="username"
              required
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="Örn: yasar"
              className="w-full min-h-[44px] px-3 bg-[#F4F3F0] border border-[#D6D3CD] text-[#1A1D1E] text-sm focus:outline-none focus:border-[#D9531E]"
            />
          </div>

          <div>
            <label
              htmlFor="login-password"
              className="block text-xs font-mono font-semibold uppercase tracking-wider text-[#57534E] mb-1.5"
            >
              Şifre
            </label>
            <input
              id="login-password"
              type="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full min-h-[44px] px-3 bg-[#F4F3F0] border border-[#D6D3CD] text-[#1A1D1E] text-sm focus:outline-none focus:border-[#D9531E]"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full min-h-[44px] bg-[#D9531E] hover:bg-[#B84315] disabled:opacity-60 text-white font-semibold text-sm tracking-wide uppercase transition-colors cursor-pointer"
          >
            {submitting ? "Giriş Yapılıyor..." : "Giriş Yap"}
          </button>
        </form>
      </div>
    </div>
  );
}

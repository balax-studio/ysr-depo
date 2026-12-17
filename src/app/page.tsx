"use client";

import { useEffect, useState } from "react";
import DepoClient from "@/components/DepoClient";
import { LoginView } from "@/components/LoginView";
import { getSession, type AuthUser } from "@/lib/local-store";

export default function HomePage() {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [checked, setChecked] = useState(false);

  useEffect(() => {
    const id = window.setTimeout(() => {
      setUser(getSession());
      setChecked(true);
    }, 0);
    return () => window.clearTimeout(id);
  }, []);

  if (!checked) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F8FAFC] text-[#0F172A] font-mono text-sm">
        Yükleniyor...
      </div>
    );
  }

  if (!user) {
    return <LoginView onSuccess={(u) => setUser(u)} />;
  }

  return <DepoClient currentUser={user} />;
}

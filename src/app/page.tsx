"use client";

import { useEffect, useState } from "react";
import DepoClient from "@/components/DepoClient";
import { LoginView } from "@/components/LoginView";
import { getSession, type AuthUser } from "@/lib/local-store";

export default function HomePage() {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [checked, setChecked] = useState(false);

  useEffect(() => {
    setUser(getSession());
    setChecked(true);
  }, []);

  if (!checked) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F4F3F0] text-[#1A1D1E] font-mono text-sm">
        Yükleniyor...
      </div>
    );
  }

  if (!user) {
    return <LoginView onSuccess={(u) => setUser(u)} />;
  }

  return <DepoClient currentUser={user} onLogout={() => setUser(null)} />;
}

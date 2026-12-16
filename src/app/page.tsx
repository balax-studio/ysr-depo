import { Suspense } from "react";
import { cookies } from "next/headers";
import { verifySessionToken } from "@/lib/auth";
import LoginView from "@/components/LoginView";
import DepoClient from "@/components/DepoClient";

async function SessionGate() {
  const cookieStore = await cookies();
  const token = cookieStore.get("ysr_session")?.value;
  const session = verifySessionToken(token);

  if (!session) {
    return <LoginView />;
  }

  return <DepoClient currentUser={session} />;
}

export default function HomePage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-[#F4F3F0] text-sm text-[#4B4E54]">
          Yükleniyor...
        </div>
      }
    >
      <SessionGate />
    </Suspense>
  );
}

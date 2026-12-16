const SUPABASE_URL = "https://qyozuenvjyzzcgfgposa.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_sx0tI-mlWdwLQPG-s0P1VQ_9YaAPYu2";

export interface CloudSyncState {
  status: "idle" | "syncing" | "online" | "error";
  lastSyncAt: string | null;
  error: string | null;
}

type CloudListener = (state: CloudSyncState) => void;
const listeners = new Set<CloudListener>();

let cloudState: CloudSyncState = {
  status: "idle",
  lastSyncAt: null,
  error: null,
};

function notify() {
  for (const fn of listeners) fn(cloudState);
}

export function getCloudState(): CloudSyncState {
  return cloudState;
}

export function subscribeCloudState(listener: CloudListener): () => void {
  listeners.add(listener);
  listener(cloudState);
  return () => {
    listeners.delete(listener);
  };
}

function headers(extra?: Record<string, string>): Record<string, string> {
  return {
    apikey: SUPABASE_ANON_KEY,
    Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
    "Content-Type": "application/json",
    ...extra,
  };
}

export async function pullCloudState<T>(): Promise<T | null> {
  cloudState = { ...cloudState, status: "syncing", error: null };
  notify();
  try {
    const res = await fetch(
      `${SUPABASE_URL}/rest/v1/ysr_state?id=eq.main&select=data,updated_at`,
      { headers: headers(), cache: "no-store" }
    );
    if (!res.ok) {
      throw new Error(`Supabase okuma hatası (${res.status})`);
    }
    const rows = (await res.json()) as { data: T; updated_at: string }[];
    cloudState = {
      status: "online",
      lastSyncAt: new Date().toLocaleTimeString("tr-TR", {
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
      }),
      error: null,
    };
    notify();
    return rows.length > 0 ? rows[0].data : null;
  } catch (err) {
    cloudState = {
      ...cloudState,
      status: "error",
      error: (err as Error).message || "Bulut senkronizasyon hatası",
    };
    notify();
    return null;
  }
}

export async function pushCloudState<T>(data: T): Promise<boolean> {
  cloudState = { ...cloudState, status: "syncing", error: null };
  notify();
  try {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/ysr_state`, {
      method: "POST",
      headers: headers({ Prefer: "resolution=merge-duplicates" }),
      body: JSON.stringify({
        id: "main",
        data,
        updated_at: new Date().toISOString(),
      }),
    });
    if (!res.ok) {
      throw new Error(`Supabase yazma hatası (${res.status})`);
    }
    cloudState = {
      status: "online",
      lastSyncAt: new Date().toLocaleTimeString("tr-TR", {
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
      }),
      error: null,
    };
    notify();
    return true;
  } catch (err) {
    cloudState = {
      ...cloudState,
      status: "error",
      error: (err as Error).message || "Buluta yazılamadı",
    };
    notify();
    return false;
  }
}

export interface SyncState {
  supported: boolean;
  connected: boolean;
  folderName: string | null;
  lastSyncAt: string | null;
  status: "idle" | "syncing" | "ok" | "error";
  error: string | null;
}

type SyncListener = (state: SyncState) => void;

const listeners = new Set<SyncListener>();

let directoryHandle: FileSystemDirectoryHandle | null = null;
let state: SyncState = {
  supported: typeof window !== "undefined" && "showDirectoryPicker" in window,
  connected: false,
  folderName: null,
  lastSyncAt: null,
  status: "idle",
  error: null,
};

function notify() {
  for (const fn of listeners) {
    fn(state);
  }
}

export function getSyncState(): SyncState {
  return state;
}

export function subscribeSyncState(listener: SyncListener): () => void {
  listeners.add(listener);
  listener(state);
  return () => {
    listeners.delete(listener);
  };
}

export async function connectLocalFolder(
  initialData?: { json: string; csv: string }
): Promise<boolean> {
  if (typeof window === "undefined" || !("showDirectoryPicker" in window)) {
    state = {
      ...state,
      supported: false,
      status: "error",
      error: "Tarayıcınız yerel klasör erişimini desteklemiyor (Chrome veya Edge kullanın).",
    };
    notify();
    return false;
  }

  try {
    const picker = (
      window as unknown as {
        showDirectoryPicker: (opts?: { mode?: "read" | "readwrite" }) => Promise<FileSystemDirectoryHandle>;
      }
    ).showDirectoryPicker;
    const handle = await picker({ mode: "readwrite" });
    directoryHandle = handle;
    state = {
      ...state,
      supported: true,
      connected: true,
      folderName: handle.name,
      status: "ok",
      error: null,
    };
    notify();

    if (initialData) {
      await syncToLocalFolder(initialData.json, initialData.csv);
    }
    return true;
  } catch (err) {
    if ((err as Error).name === "AbortError") {
      return false;
    }
    state = {
      ...state,
      status: "error",
      error: (err as Error).message || "Klasör bağlanamadı.",
    };
    notify();
    return false;
  }
}

async function writeTextFile(
  dir: FileSystemDirectoryHandle,
  filename: string,
  content: string
): Promise<void> {
  const fileHandle = await dir.getFileHandle(filename, { create: true });
  const writable = await fileHandle.createWritable();
  await writable.write(content);
  await writable.close();
}

export async function syncToLocalFolder(jsonContent: string, csvContent: string): Promise<void> {
  if (!directoryHandle) return;

  state = { ...state, status: "syncing", error: null };
  notify();

  try {
    const today = new Date().toISOString().slice(0, 10);
    const datedDir = await directoryHandle.getDirectoryHandle(today, { create: true });

    await writeTextFile(datedDir, "ysr-depo-yedek.json", jsonContent);
    await writeTextFile(datedDir, `hareketler-${today}.csv`, csvContent);
    await writeTextFile(directoryHandle, "son-yedek.json", jsonContent);

    const timeStr = new Date().toLocaleTimeString("tr-TR", {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    });
    state = {
      ...state,
      connected: true,
      lastSyncAt: `${today} ${timeStr}`,
      status: "ok",
      error: null,
    };
    notify();
  } catch (err) {
    state = {
      ...state,
      status: "error",
      error: (err as Error).message || "Klasöre yazılamadı.",
    };
    notify();
  }
}

// Minimal client-side draft persistence for /builder — no library.
// Form state → localStorage (JSON). Uploaded File/Blob objects → IndexedDB
// (localStorage can't hold binary data, and has a ~5MB ceiling anyway).

import type { PortfolioConfig } from "@/types/portfolio";

const CONFIG_KEY = "portfolio-builder:draft-config";
const SAVED_AT_KEY = "portfolio-builder:draft-saved-at";

const DB_NAME = "portfolio-builder-drafts";
const DB_VERSION = 1;
const STORE_NAME = "images";

interface StoredImage {
  name: string;
  type: string;
  blob: Blob;
}

// ---------------------------------------------------------------------------
// localStorage — form state
// ---------------------------------------------------------------------------

export function saveDraftConfig(config: PortfolioConfig): void {
  try {
    localStorage.setItem(CONFIG_KEY, JSON.stringify(config));
    localStorage.setItem(SAVED_AT_KEY, String(Date.now()));
  } catch {
    // Storage full or unavailable (private browsing) — draft just won't persist.
  }
}

export function loadDraftConfig(): PortfolioConfig | null {
  try {
    const raw = localStorage.getItem(CONFIG_KEY);
    return raw ? (JSON.parse(raw) as PortfolioConfig) : null;
  } catch {
    return null;
  }
}

export function clearDraftConfig(): void {
  try {
    localStorage.removeItem(CONFIG_KEY);
    localStorage.removeItem(SAVED_AT_KEY);
  } catch {
    // Ignore — nothing to clean up if storage is unavailable.
  }
}

export function hasDraft(): boolean {
  try {
    return localStorage.getItem(CONFIG_KEY) !== null;
  } catch {
    return false;
  }
}

export function getDraftSavedAt(): number | null {
  try {
    const raw = localStorage.getItem(SAVED_AT_KEY);
    return raw ? Number(raw) : null;
  } catch {
    return null;
  }
}

// ---------------------------------------------------------------------------
// IndexedDB — uploaded image Files, keyed by their target path
// ---------------------------------------------------------------------------

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains(STORE_NAME)) {
        req.result.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function saveDraftImage(path: string, file: File): Promise<void> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, "readwrite");
    const stored: StoredImage = { name: file.name, type: file.type, blob: file };
    tx.objectStore(STORE_NAME).put(stored, path);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error);
  });
}

export async function deleteDraftImage(path: string): Promise<void> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, "readwrite");
    tx.objectStore(STORE_NAME).delete(path);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error);
  });
}

export async function clearDraftImages(): Promise<void> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, "readwrite");
    tx.objectStore(STORE_NAME).clear();
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error);
  });
}

export async function loadDraftImages(): Promise<Map<string, File>> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, "readonly");
    const store = tx.objectStore(STORE_NAME);
    const result = new Map<string, File>();
    const cursorReq = store.openCursor();
    cursorReq.onsuccess = () => {
      const cursor = cursorReq.result;
      if (cursor) {
        const stored = cursor.value as StoredImage;
        result.set(String(cursor.key), new File([stored.blob], stored.name, { type: stored.type }));
        cursor.continue();
      }
    };
    cursorReq.onerror = () => reject(cursorReq.error);
    tx.oncomplete = () => resolve(result);
    tx.onerror = () => reject(tx.error);
  });
}

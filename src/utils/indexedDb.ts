import { BRAND } from "@/config/brand";
import type { LocalMediaMeta } from "@/types";

const DB_NAME = `${BRAND.storagePrefix}-media-db`;
const DB_VERSION = 1;
const STORE_NAME = "wallpapers";

export interface StoredMediaRecord extends LocalMediaMeta {
  blob: Blob;
}

let dbPromise: Promise<IDBDatabase> | null = null;

function openDb(): Promise<IDBDatabase> {
  if (typeof indexedDB === "undefined") {
    return Promise.reject(new Error("IndexedDB is unavailable in this environment"));
  }
  if (!dbPromise) {
    dbPromise = new Promise((resolve, reject) => {
      const request = indexedDB.open(DB_NAME, DB_VERSION);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME, { keyPath: "id" });
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => {
        dbPromise = null;
        reject(request.error || new Error("Failed to open IndexedDB"));
      };
    });
  }
  return dbPromise;
}

export async function saveMediaBlob(id: string, file: File | Blob, name?: string): Promise<LocalMediaMeta> {
  const db = await openDb();
  const mimeType = file.type || "application/octet-stream";
  const record: StoredMediaRecord = {
    id,
    name: name || (file instanceof File ? file.name : id),
    mimeType,
    size: file.size,
    isVideo: mimeType.startsWith("video/"),
    createdAt: Date.now(),
    blob: file,
  };

  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, "readwrite");
    tx.objectStore(STORE_NAME).put(record);
    tx.oncomplete = () => {
      const { blob: _blob, ...meta } = record;
      resolve(meta);
    };
    tx.onerror = () => reject(tx.error || new Error("Failed to save media blob"));
  });
}

export async function getMediaRecord(id: string): Promise<StoredMediaRecord | null> {
  try {
    const db = await openDb();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readonly");
      const req = tx.objectStore(STORE_NAME).get(id);
      req.onsuccess = () => resolve((req.result as StoredMediaRecord) || null);
      req.onerror = () => reject(req.error);
    });
  } catch {
    return null;
  }
}

export async function deleteMediaBlob(id: string): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readwrite");
      tx.objectStore(STORE_NAME).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // ignore cleanup error
  }
}

export async function clearAllMediaBlobs(): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readwrite");
      tx.objectStore(STORE_NAME).clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // ignore cleanup error
  }
}

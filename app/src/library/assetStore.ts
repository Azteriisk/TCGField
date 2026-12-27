/**
 * Persistent Local Media Asset Store (IndexedDB)
 * Stores uploaded .glb/.gltf 3D models and custom audio clips (.mp3/.wav/.ogg)
 * across page reloads using `idb-asset://<id>` URIs with an object-URL cache.
 */

const DB_NAME = 'tcgfield-assets-v1';
const DB_VERSION = 1;
const STORE_NAME = 'blobs';
export const ASSET_URI_PREFIX = 'idb-asset://';

interface StoredAssetRecord {
  id: string;
  name: string;
  mime: string;
  kind: 'model3d' | 'audio';
  blob: Blob;
  createdAt: number;
}

const memoryBlobs = new Map<string, StoredAssetRecord>();
const objectUrlCache = new Map<string, string>();
let dbPromise: Promise<IDBDatabase | null> | null = null;

function openDb(): Promise<IDBDatabase | null> {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve) => {
    if (typeof indexedDB === 'undefined') {
      resolve(null);
      return;
    }
    try {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME, { keyPath: 'id' });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
      req.onblocked = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
  return dbPromise;
}

export function isStoredAssetUrl(url?: string): boolean {
  return Boolean(url && url.startsWith(ASSET_URI_PREFIX));
}

function extractId(uri: string): string {
  return uri.slice(ASSET_URI_PREFIX.length);
}

export async function saveLocalAsset(
  file: File,
  kind: 'model3d' | 'audio',
): Promise<string> {
  const id = `${kind}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
  const record: StoredAssetRecord = {
    id,
    name: file.name,
    mime: file.type || (kind === 'model3d' ? 'model/gltf-binary' : 'audio/mpeg'),
    kind,
    blob: file,
    createdAt: Date.now(),
  };

  memoryBlobs.set(id, record);
  const objUrl = URL.createObjectURL(file);
  objectUrlCache.set(id, objUrl);

  const db = await openDb();
  if (db) {
    await new Promise<void>((resolve) => {
      try {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        tx.objectStore(STORE_NAME).put(record);
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
        tx.onabort = () => resolve();
      } catch {
        resolve();
      }
    });
  }

  return `${ASSET_URI_PREFIX}${id}`;
}

export async function resolveAssetUrl(url?: string): Promise<string | null> {
  const trimmed = url?.trim();
  if (!trimmed) return null;
  if (!isStoredAssetUrl(trimmed)) return trimmed;

  const id = extractId(trimmed);
  const cached = objectUrlCache.get(id);
  if (cached) return cached;

  const mem = memoryBlobs.get(id);
  if (mem) {
    const objUrl = URL.createObjectURL(mem.blob);
    objectUrlCache.set(id, objUrl);
    return objUrl;
  }

  const db = await openDb();
  if (!db) return null;

  return new Promise<string | null>((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get(id);
      req.onsuccess = () => {
        const rec = req.result as StoredAssetRecord | undefined;
        if (!rec?.blob) {
          resolve(null);
          return;
        }
        memoryBlobs.set(id, rec);
        const objUrl = URL.createObjectURL(rec.blob);
        objectUrlCache.set(id, objUrl);
        resolve(objUrl);
      };
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function deleteLocalAsset(url: string): Promise<void> {
  if (!isStoredAssetUrl(url)) return;
  const id = extractId(url);
  memoryBlobs.delete(id);
  const cached = objectUrlCache.get(id);
  if (cached) {
    URL.revokeObjectURL(cached);
    objectUrlCache.delete(id);
  }
  const db = await openDb();
  if (!db) return;
  return new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

import type { ByokSettings, SavedProjectSnapshot } from '../types/studio';

const DB_NAME = 'kinetix-local-db';
const DB_VERSION = 2;
const STORE_PROJECTS = 'projects';
const SETTINGS_KEY = 'kinetix_local_settings_v1';
const LEGACY_SETTINGS_KEY = 'clipstudio_byok_settings_v1';

export const DEFAULT_BYOK_SETTINGS: ByokSettings = {
  geminiApiKey: '',
  groqApiKey: '',
  openaiApiKey: '',
  preferredEngine: 'local-webgpu',
  localModelId: 'Xenova/whisper-base',
  language: 'en',
  autoCaptionOnLoad: true,
};

export function loadByokSettings(): ByokSettings {
  try {
    const raw =
      localStorage.getItem(SETTINGS_KEY) || localStorage.getItem(LEGACY_SETTINGS_KEY);
    if (!raw) return { ...DEFAULT_BYOK_SETTINGS };
    const parsed = JSON.parse(raw) as Partial<ByokSettings>;
    return {
      ...DEFAULT_BYOK_SETTINGS,
      ...parsed,
    };
  } catch {
    return { ...DEFAULT_BYOK_SETTINGS };
  }
}

export function saveByokSettings(settings: ByokSettings): void {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage quota errors cleanly
  }
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_PROJECTS)) {
        db.createObjectStore(STORE_PROJECTS, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function putProjectRecord(db: IDBDatabase, snapshot: SavedProjectSnapshot): Promise<void> {
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_PROJECTS, 'readwrite');
    tx.objectStore(STORE_PROJECTS).put(snapshot);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error ?? new Error('IndexedDB transaction aborted'));
  });
}

export async function saveProjectSnapshot(
  snapshot: SavedProjectSnapshot
): Promise<{ savedWithVideo: boolean }> {
  try {
    const db = await openDb();
    try {
      const record: SavedProjectSnapshot = {
        ...snapshot,
        hasEmbeddedVideo: Boolean(snapshot.videoBlob),
        videoSizeBytes: snapshot.videoBlob?.size ?? snapshot.videoSizeBytes ?? 0,
        videoMimeType: snapshot.videoBlob?.type || snapshot.videoMimeType,
      };
      await putProjectRecord(db, record);
      db.close();
      return { savedWithVideo: Boolean(record.videoBlob) };
    } catch {
      // Fallback gracefully if large source video exceeds IndexedDB quota
      const metadataOnly: SavedProjectSnapshot = {
        ...snapshot,
        videoBlob: undefined,
        hasEmbeddedVideo: false,
      };
      await putProjectRecord(db, metadataOnly);
      db.close();
      return { savedWithVideo: false };
    }
  } catch {
    return { savedWithVideo: false };
  }
}

export async function listProjectSnapshots(): Promise<SavedProjectSnapshot[]> {
  try {
    const db = await openDb();
    const items = await new Promise<SavedProjectSnapshot[]>((resolve, reject) => {
      const tx = db.transaction(STORE_PROJECTS, 'readonly');
      const req = tx.objectStore(STORE_PROJECTS).getAll();
      req.onsuccess = () => resolve((req.result as SavedProjectSnapshot[]) || []);
      req.onerror = () => reject(req.error);
    });
    db.close();
    return items.sort((a, b) => b.updatedAt - a.updatedAt);
  } catch {
    return [];
  }
}

export async function loadProjectSnapshot(id: string): Promise<SavedProjectSnapshot | null> {
  try {
    const db = await openDb();
    const item = await new Promise<SavedProjectSnapshot | null>((resolve, reject) => {
      const tx = db.transaction(STORE_PROJECTS, 'readonly');
      const req = tx.objectStore(STORE_PROJECTS).get(id);
      req.onsuccess = () => resolve((req.result as SavedProjectSnapshot | undefined) ?? null);
      req.onerror = () => reject(req.error);
    });
    db.close();
    return item;
  } catch {
    return null;
  }
}

export async function deleteProjectSnapshot(id: string): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_PROJECTS, 'readwrite');
      tx.objectStore(STORE_PROJECTS).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    // No-op
  }
}

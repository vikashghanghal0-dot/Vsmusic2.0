import type { OfflineRecord, Track } from '../types';

const DB_NAME = 'vsMusicOfflineDB';
const STORE_NAME = 'tracks';
const DB_VERSION = 1;

function openOfflineDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function getAllOfflineTracks(): Promise<OfflineRecord[]> {
  try {
    const db = await openOfflineDB();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.getAll();
      req.onsuccess = () => {
        const records = (req.result || []) as OfflineRecord[];
        resolve(records.sort((a, b) => (b.addedAt || 0) - (a.addedAt || 0)));
      };
      req.onerror = () => reject(req.error);
    });
  } catch {
    return [];
  }
}

export async function saveOfflineRecord(record: OfflineRecord): Promise<void> {
  const db = await openOfflineDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).put(record);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function deleteOfflineRecord(id: string): Promise<void> {
  const db = await openOfflineDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function downloadTrackToOffline(track: Track): Promise<OfflineRecord> {
  const response = await fetch(track.streamUrl);
  if (!response.ok) {
    throw new Error('Could not download audio stream');
  }
  const blob = await response.blob();
  const record: OfflineRecord = {
    ...track,
    isOffline: true,
    mediaType: track.mediaType || 'audio',
    mimeType: blob.type || 'audio/mp4',
    blob,
    sizeBytes: blob.size,
    addedAt: Date.now(),
  };
  await saveOfflineRecord(record);
  return record;
}

export async function saveLocalFileToOffline(
  file: File,
  mediaType: 'audio' | 'video',
  fallbackArtwork: string
): Promise<OfflineRecord> {
  const cleanTitle = file.name.replace(/\.[^/.]+$/, '').replace(/[_-]+/g, ' ').trim();
  const record: OfflineRecord = {
    id: `local-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    title: cleanTitle || 'Local File',
    artist: mediaType === 'video' ? 'Local Video' : 'Local Audio',
    duration: 0,
    artwork: fallbackArtwork,
    streamUrl: '',
    source: 'local',
    isOffline: true,
    mediaType,
    mimeType: file.type || (mediaType === 'video' ? 'video/mp4' : 'audio/mpeg'),
    blob: file,
    sizeBytes: file.size,
    addedAt: Date.now(),
  };
  await saveOfflineRecord(record);
  return record;
}

export function formatBytes(bytes: number): string {
  if (!bytes || bytes <= 0) return '0 MB';
  const mb = bytes / (1024 * 1024);
  if (mb < 1) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${mb.toFixed(mb >= 100 ? 0 : 1)} MB`;
}

export function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1200);
}

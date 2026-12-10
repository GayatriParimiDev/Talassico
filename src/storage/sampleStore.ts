import type { SavedSample } from '../types/research';

/**
 * Storage adapter interface structured so Firebase Firestore or another remote
 * backend can be swapped in later without changing UI components.
 */
export interface SampleRepository {
  listSamples(): Promise<SavedSample[]>;
  saveSample(sample: SavedSample): Promise<SavedSample>;
  deleteSample(id: string): Promise<void>;
  bulkUpsert(samples: SavedSample[]): Promise<void>;
}

const DB_NAME = 'aquainsights_workspace_v1';
const DB_VERSION = 1;
const STORE_NAME = 'samples';

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB is unavailable in this browser context.'));
      return;
    }

    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        const store = db.createObjectStore(STORE_NAME, { keyPath: 'id' });
        store.createIndex('updatedAt', 'updatedAt', { unique: false });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('Failed to open IndexedDB.'));
  });
}

class IndexedDbSampleRepository implements SampleRepository {
  async listSamples(): Promise<SavedSample[]> {
    const db = await openDatabase();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.getAll();
      req.onsuccess = () => {
        const items = (req.result as SavedSample[]) ?? [];
        items.sort((a, b) => (b.updatedAt || b.date).localeCompare(a.updatedAt || a.date));
        resolve(items);
      };
      req.onerror = () => reject(req.error ?? new Error('Failed to read samples.'));
    });
  }

  async saveSample(sample: SavedSample): Promise<SavedSample> {
    const db = await openDatabase();
    const record: SavedSample = {
      ...sample,
      updatedAt: new Date().toISOString(),
    };
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const req = store.put(record);
      req.onsuccess = () => resolve(record);
      req.onerror = () => reject(req.error ?? new Error('Failed to save sample.'));
    });
  }

  async deleteSample(id: string): Promise<void> {
    const db = await openDatabase();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const req = store.delete(id);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error ?? new Error('Failed to delete sample.'));
    });
  }

  async bulkUpsert(samples: SavedSample[]): Promise<void> {
    const db = await openDatabase();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      for (const sample of samples) {
        store.put({
          ...sample,
          updatedAt: sample.updatedAt || new Date().toISOString(),
        });
      }
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error('Failed to import samples.'));
    });
  }
}

export const sampleRepository: SampleRepository = new IndexedDbSampleRepository();

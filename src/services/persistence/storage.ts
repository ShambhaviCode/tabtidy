// Minimal key-value storage abstraction over chrome.storage.local, with an
// in-memory implementation for tests and the demo.

export type StorageChange = Record<string, { oldValue?: unknown; newValue?: unknown }>;

export interface KeyValueStore {
  get<T = unknown>(key: string): Promise<T | undefined>;
  getMany(keys: string[]): Promise<Record<string, unknown>>;
  set(items: Record<string, unknown>): Promise<void>;
  remove(keys: string[]): Promise<void>;
  subscribe(listener: (changes: StorageChange) => void): () => void;
}

export function createChromeStore(area: 'local' | 'session' = 'local'): KeyValueStore {
  const storage = chrome.storage[area];
  return {
    async get<T>(key: string) {
      const r = await storage.get(key);
      return r[key] as T | undefined;
    },
    async getMany(keys) {
      return storage.get(keys);
    },
    async set(items) {
      await storage.set(items);
    },
    async remove(keys) {
      await storage.remove(keys);
    },
    subscribe(listener) {
      const fn = (changes: Record<string, chrome.storage.StorageChange>, areaName: string) => {
        if (areaName === area) listener(changes);
      };
      chrome.storage.onChanged.addListener(fn);
      return () => chrome.storage.onChanged.removeListener(fn);
    },
  };
}

export function createMemoryStore(initial: Record<string, unknown> = {}): KeyValueStore & { dump(): Record<string, unknown>; failNextSet(err?: Error): void } {
  const data = new Map<string, unknown>(Object.entries(structuredClone(initial)));
  const listeners = new Set<(c: StorageChange) => void>();
  let pendingFailure: Error | null = null;
  return {
    async get<T>(key: string) {
      const v = data.get(key);
      return v === undefined ? undefined : (structuredClone(v) as T);
    },
    async getMany(keys) {
      const out: Record<string, unknown> = {};
      for (const k of keys) if (data.has(k)) out[k] = structuredClone(data.get(k));
      return out;
    },
    async set(items) {
      if (pendingFailure) {
        const e = pendingFailure;
        pendingFailure = null;
        throw e;
      }
      const changes: StorageChange = {};
      for (const [k, v] of Object.entries(items)) {
        changes[k] = { oldValue: data.get(k), newValue: structuredClone(v) };
        data.set(k, structuredClone(v));
      }
      for (const l of listeners) l(changes);
    },
    async remove(keys) {
      const changes: StorageChange = {};
      for (const k of keys) {
        if (!data.has(k)) continue;
        changes[k] = { oldValue: data.get(k) };
        data.delete(k);
      }
      for (const l of listeners) l(changes);
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    dump() {
      return Object.fromEntries(data);
    },
    failNextSet(err = new Error('QUOTA_BYTES quota exceeded')) {
      pendingFailure = err;
    },
  };
}

import type { KeyValueStore } from './storage';

/**
 * Schema migrations for chrome.storage.local.
 *
 * Version 0 means "nothing stored yet" or the pre-release prototype layout,
 * which kept everything under a single `tabtidy` key with workspaces lacking
 * `order`/`accent` and sessions stored as flat tab lists. Each migration is
 * idempotent and only moves data forward.
 */
export const CURRENT_SCHEMA_VERSION = 2;

type Migration = { to: number; run: (store: KeyValueStore) => Promise<void> };

interface LegacyBlob {
  workspaces?: { id?: string; name?: string; tabs?: { url: string; title?: string; pinned?: boolean }[]; createdAt?: number }[];
  sessions?: { id?: string; name?: string; tabs?: { url: string; title?: string; pinned?: boolean }[]; createdAt?: number }[];
  settings?: Record<string, unknown>;
}

const ACCENTS = ['coral', 'cobalt', 'lavender', 'mint', 'butter', 'ink'] as const;

const migrations: Migration[] = [
  {
    // 0 -> 1: split the legacy single blob into per-feature keys.
    to: 1,
    async run(store) {
      const legacy = await store.get<LegacyBlob>('tabtidy');
      if (!legacy) return;
      const now = Date.now();
      const workspaces = (legacy.workspaces ?? []).map((w, i) => ({
        id: w.id ?? `ws_${now}_${i}`,
        name: (w.name ?? 'Workspace').slice(0, 80),
        tabs: (w.tabs ?? []).map((t) => ({ url: t.url, title: t.title ?? t.url, pinned: !!t.pinned })),
        createdAt: w.createdAt ?? now,
        updatedAt: w.createdAt ?? now,
      }));
      const sessions = (legacy.sessions ?? []).map((s, i) => ({
        id: s.id ?? `ses_${now}_${i}`,
        name: (s.name ?? 'Session').slice(0, 80),
        source: 'manual',
        windows: [{ tabs: (s.tabs ?? []).map((t) => ({ url: t.url, title: t.title ?? t.url, pinned: !!t.pinned })), groups: [] }],
        createdAt: s.createdAt ?? now,
        updatedAt: s.createdAt ?? now,
      }));
      await store.set({ 'tt.workspaces': workspaces, 'tt.sessions': sessions, ...(legacy.settings ? { 'tt.settings': legacy.settings } : {}) });
      await store.remove(['tabtidy']);
    },
  },
  {
    // 1 -> 2: workspaces gain order, accent and groups.
    to: 2,
    async run(store) {
      const list = await store.get<Record<string, unknown>[]>('tt.workspaces');
      if (!list) return;
      const next = list.map((w, i) => ({
        ...w,
        order: typeof w.order === 'number' ? w.order : i,
        accent: typeof w.accent === 'string' ? w.accent : ACCENTS[i % ACCENTS.length],
        groups: Array.isArray(w.groups) ? w.groups : [],
      }));
      await store.set({ 'tt.workspaces': next });
    },
  },
];

export async function runMigrations(store: KeyValueStore): Promise<{ from: number; to: number }> {
  const from = (await store.get<number>('tt.schemaVersion')) ?? 0;
  if (from > CURRENT_SCHEMA_VERSION) {
    // Data from a newer build: never downgrade or rewrite it.
    return { from, to: from };
  }
  let version = from;
  for (const m of migrations) {
    if (m.to <= version) continue;
    await m.run(store);
    version = m.to;
    // Persist after each step so an interrupted migration resumes where it stopped.
    await store.set({ 'tt.schemaVersion': version });
  }
  return { from, to: version };
}

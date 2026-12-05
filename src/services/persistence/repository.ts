import type { Favorite, Session, Settings, UndoRecord, UserRule, Workspace } from '@/types';
import { DEFAULT_SETTINGS } from '@/types';
import type { KeyValueStore } from './storage';
import { CURRENT_SCHEMA_VERSION, runMigrations } from './migrations';

/** Storage keys. Prefixed so we never collide with anything else in the area. */
export const KEYS = {
  schema: 'tt.schemaVersion',
  workspaces: 'tt.workspaces',
  sessions: 'tt.sessions',
  rules: 'tt.rules',
  settings: 'tt.settings',
  favorites: 'tt.favorites',
  undo: 'tt.undo',
  journal: 'tt.journal',
  autosnapshot: 'tt.autosnapshot',
  ownedGroups: 'tt.ownedGroups',
  openWorkspaces: 'tt.openWorkspaces',
} as const;

export const LIMITS = {
  /** Rolling automatic snapshots kept for crash/restart recovery. */
  autoSessions: 10,
  /** Hard ceiling on stored sessions to stay well inside storage quota. */
  sessions: 200,
  undoRecords: 5,
  tabsPerSnapshot: 2000,
} as const;

export interface RestoreJournal {
  opId: string;
  kind: 'session' | 'workspace';
  sourceId: string;
  startedAt: number;
  status: 'running' | 'done' | 'failed';
  /** Windows created by this restore, by saved-window index. */
  windowMap: Record<number, number>;
  /** Normalized keys already opened, per saved-window index. */
  opened: Record<number, string[]>;
  options: { newWindow: boolean; targetWindowId?: number; skipAlreadyOpen: boolean };
}

export class Repository {
  constructor(private store: KeyValueStore) {}

  get kv(): KeyValueStore {
    return this.store;
  }

  /** Run migrations once at startup. Safe to call repeatedly. */
  async init(): Promise<{ from: number; to: number }> {
    return runMigrations(this.store);
  }

  async schemaVersion(): Promise<number> {
    return (await this.store.get<number>(KEYS.schema)) ?? 0;
  }

  // ---- workspaces ----
  async workspaces(): Promise<Workspace[]> {
    const list = (await this.store.get<Workspace[]>(KEYS.workspaces)) ?? [];
    return [...list].sort((a, b) => a.order - b.order);
  }
  async saveWorkspaces(list: Workspace[]): Promise<void> {
    await this.store.set({ [KEYS.workspaces]: list.map((w, i) => ({ ...w, order: i })) });
  }
  async upsertWorkspace(ws: Workspace): Promise<void> {
    const list = await this.workspaces();
    const i = list.findIndex((w) => w.id === ws.id);
    if (i >= 0) list[i] = ws;
    else list.push({ ...ws, order: list.length });
    await this.saveWorkspaces(list);
  }
  async deleteWorkspace(id: string): Promise<Workspace | undefined> {
    const list = await this.workspaces();
    const removed = list.find((w) => w.id === id);
    await this.saveWorkspaces(list.filter((w) => w.id !== id));
    return removed;
  }

  // ---- sessions ----
  async sessions(): Promise<Session[]> {
    const list = (await this.store.get<Session[]>(KEYS.sessions)) ?? [];
    return [...list].sort((a, b) => b.createdAt - a.createdAt);
  }
  async addSession(s: Session): Promise<void> {
    const list = await this.sessions();
    list.unshift(s);
    // Trim automatic snapshots first; manual saves are only trimmed at the hard ceiling.
    const autos = list.filter((x) => x.source !== 'manual');
    const dropAuto = new Set(autos.slice(LIMITS.autoSessions).map((x) => x.id));
    const kept = list.filter((x) => !dropAuto.has(x.id)).slice(0, LIMITS.sessions);
    await this.store.set({ [KEYS.sessions]: kept });
  }
  async updateSession(id: string, patch: Partial<Pick<Session, 'name'>>): Promise<void> {
    const list = await this.sessions();
    await this.store.set({ [KEYS.sessions]: list.map((s) => (s.id === id ? { ...s, ...patch, updatedAt: Date.now() } : s)) });
  }
  async deleteSession(id: string): Promise<Session | undefined> {
    const list = await this.sessions();
    const removed = list.find((s) => s.id === id);
    await this.store.set({ [KEYS.sessions]: list.filter((s) => s.id !== id) });
    return removed;
  }

  // ---- rules ----
  async rules(): Promise<UserRule[]> {
    return (await this.store.get<UserRule[]>(KEYS.rules)) ?? [];
  }
  async saveRules(rules: UserRule[]): Promise<void> {
    await this.store.set({ [KEYS.rules]: rules });
  }

  // ---- settings ----
  async settings(): Promise<Settings> {
    const s = await this.store.get<Partial<Settings>>(KEYS.settings);
    return { ...DEFAULT_SETTINGS, ...(s ?? {}) };
  }
  async updateSettings(patch: Partial<Settings>): Promise<Settings> {
    const next = { ...(await this.settings()), ...patch };
    await this.store.set({ [KEYS.settings]: next });
    return next;
  }

  // ---- favorites ----
  async favorites(): Promise<Favorite[]> {
    return (await this.store.get<Favorite[]>(KEYS.favorites)) ?? [];
  }
  async saveFavorites(list: Favorite[]): Promise<void> {
    await this.store.set({ [KEYS.favorites]: list });
  }

  // ---- undo ----
  async undoRecords(): Promise<UndoRecord[]> {
    return (await this.store.get<UndoRecord[]>(KEYS.undo)) ?? [];
  }
  async pushUndo(r: UndoRecord): Promise<void> {
    const list = await this.undoRecords();
    await this.store.set({ [KEYS.undo]: [r, ...list].slice(0, LIMITS.undoRecords) });
  }
  async takeUndo(id: string): Promise<UndoRecord | undefined> {
    const list = await this.undoRecords();
    const r = list.find((x) => x.id === id);
    await this.store.set({ [KEYS.undo]: list.filter((x) => x.id !== id) });
    return r;
  }

  // ---- restore journal (crash-safe restores) ----
  async journal(): Promise<RestoreJournal | undefined> {
    return this.store.get<RestoreJournal>(KEYS.journal);
  }
  async writeJournal(j: RestoreJournal | null): Promise<void> {
    if (j) await this.store.set({ [KEYS.journal]: j });
    else await this.store.remove([KEYS.journal]);
  }

  // ---- owned groups (so re-tidying reuses groups we created) ----
  async ownedGroups(): Promise<number[]> {
    return (await this.store.get<number[]>(KEYS.ownedGroups)) ?? [];
  }
  async addOwnedGroups(ids: number[]): Promise<void> {
    const cur = new Set(await this.ownedGroups());
    for (const id of ids) cur.add(id);
    await this.store.set({ [KEYS.ownedGroups]: [...cur].slice(-500) });
  }
  async clearOwnedGroups(): Promise<void> {
    await this.store.remove([KEYS.ownedGroups]);
  }

  // ---- which workspace is open in which window ----
  async openWorkspaces(): Promise<Record<string, number>> {
    return (await this.store.get<Record<string, number>>(KEYS.openWorkspaces)) ?? {};
  }
  async setOpenWorkspace(workspaceId: string, windowId: number | null): Promise<void> {
    const cur = await this.openWorkspaces();
    if (windowId === null) delete cur[workspaceId];
    else cur[workspaceId] = windowId;
    await this.store.set({ [KEYS.openWorkspaces]: cur });
  }

  // ---- export / import ----
  async exportAll(): Promise<Record<string, unknown>> {
    const data = await this.store.getMany([KEYS.schema, KEYS.workspaces, KEYS.sessions, KEYS.rules, KEYS.settings, KEYS.favorites]);
    return { app: 'TabTidy', exportedAt: new Date().toISOString(), schemaVersion: CURRENT_SCHEMA_VERSION, data };
  }

  async clearAll(): Promise<void> {
    await this.store.remove(Object.values(KEYS));
    await this.init();
  }
}

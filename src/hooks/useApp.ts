import { useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { getEnv } from '@/app/env';
import type { Classification, Favorite, Session, Settings, TabInfo, UndoRecord, UserRule, Workspace } from '@/types';
import { DEFAULT_SETTINGS, NO_GROUP } from '@/types';
import { KEYS } from '@/services/persistence/repository';
import { classify } from '@/features/classification/engine';
import { findDuplicates } from '@/features/duplicates/duplicates';
import { normalizeUrl } from '@/utils/url';
import { dominantCategory } from '@/services/ops/operations';
import type { TabSnapshot } from '@/features/tabs/tabStore';

// ---------------------------------------------------------------------------
// Persisted data store: loads once, reloads individual keys on storage change.
// ---------------------------------------------------------------------------

export interface PersistedData {
  loaded: boolean;
  settings: Settings;
  rules: UserRule[];
  workspaces: Workspace[];
  sessions: Session[];
  favorites: Favorite[];
  undo: UndoRecord[];
  openWorkspaces: Record<string, number>;
}

const initial: PersistedData = { loaded: false, settings: DEFAULT_SETTINGS, rules: [], workspaces: [], sessions: [], favorites: [], undo: [], openWorkspaces: {} };

class DataStore {
  data = initial;
  private listeners = new Set<() => void>();
  private started = false;

  subscribe = (cb: () => void) => {
    this.listeners.add(cb);
    this.start();
    return () => this.listeners.delete(cb);
  };
  getSnapshot = () => this.data;

  private start() {
    if (this.started) return;
    this.started = true;
    const env = getEnv();
    void env.ready.then(() => this.reloadAll());
    env.repo.kv.subscribe((changes) => {
      const keys = Object.keys(changes);
      if (keys.some((k) => k.startsWith('tt.'))) void this.reload(keys);
    });
  }

  async reloadAll() {
    await this.reload(Object.values(KEYS));
  }

  private async reload(keys: string[]) {
    const repo = getEnv().repo;
    const next = { ...this.data, loaded: true };
    const has = (k: string) => keys.includes(k);
    const jobs: Promise<void>[] = [];
    if (has(KEYS.settings)) jobs.push(repo.settings().then((v) => void (next.settings = v)));
    if (has(KEYS.rules)) jobs.push(repo.rules().then((v) => void (next.rules = v)));
    if (has(KEYS.workspaces)) jobs.push(repo.workspaces().then((v) => void (next.workspaces = v)));
    if (has(KEYS.sessions)) jobs.push(repo.sessions().then((v) => void (next.sessions = v)));
    if (has(KEYS.favorites)) jobs.push(repo.favorites().then((v) => void (next.favorites = v)));
    if (has(KEYS.undo)) jobs.push(repo.undoRecords().then((v) => void (next.undo = v)));
    if (has(KEYS.openWorkspaces)) jobs.push(repo.openWorkspaces().then((v) => void (next.openWorkspaces = v)));
    await Promise.all(jobs);
    this.data = next;
    for (const l of this.listeners) l();
  }
}

const dataStore = new DataStore();

export function useData(): PersistedData {
  return useSyncExternalStore(dataStore.subscribe, dataStore.getSnapshot);
}

export function useTabs(): TabSnapshot {
  const { tabs } = getEnv();
  return useSyncExternalStore(tabs.subscribe, tabs.getSnapshot);
}

// ---------------------------------------------------------------------------
// Derived data, memoized on snapshot version + inputs.
// ---------------------------------------------------------------------------

/** Classification for every open tab. Cached per (url, title, group, rules). */
const classifyCache = new Map<string, Classification>();
let cacheRulesSig = '';

export function useClassifications(snapshot: TabSnapshot, rules: UserRule[], workspaces: Workspace[]): Map<number, Classification> {
  return useMemo(() => {
    const sig = JSON.stringify(rules) + '|' + workspaces.map((w) => w.updatedAt).join(',');
    if (sig !== cacheRulesSig) {
      classifyCache.clear();
      cacheRulesSig = sig;
    }
    const groupTitle = new Map(snapshot.groups.map((g) => [g.id, g.title]));
    const wsCat = new Map<string, Classification['category']>();
    for (const ws of workspaces) {
      const cat = dominantCategory(ws.tabs, rules);
      for (const t of ws.tabs) wsCat.set(normalizeUrl(t.url).key, cat);
    }
    const out = new Map<number, Classification>();
    for (const t of snapshot.tabs) {
      const gt = t.groupId !== NO_GROUP ? groupTitle.get(t.groupId) : undefined;
      const key = `${t.url}\u0000${t.title}\u0000${gt ?? ''}`;
      let c = classifyCache.get(key);
      if (!c) {
        c = classify({ url: t.url, title: t.title, browserGroupTitle: gt, workspaceCategory: wsCat.get(normalizeUrl(t.url).key) }, rules);
        classifyCache.set(key, c);
        if (classifyCache.size > 5000) classifyCache.clear();
      }
      out.set(t.id, c);
    }
    return out;
  }, [snapshot.version, rules, workspaces]); // eslint-disable-line react-hooks/exhaustive-deps
}

export function useDuplicates(tabs: TabInfo[]) {
  return useMemo(() => findDuplicates(tabs), [tabs]);
}

export function windowTabs(snapshot: TabSnapshot, windowId: number | null): TabInfo[] {
  if (windowId === null) return snapshot.tabs;
  return snapshot.tabs.filter((t) => t.windowId === windowId);
}

// ---------------------------------------------------------------------------
// Theme + motion preferences applied to <html>.
// ---------------------------------------------------------------------------

export function useApplyPreferences(settings: Settings) {
  useEffect(() => {
    const root = document.documentElement;
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const apply = () => {
      const dark = settings.theme === 'dark' || (settings.theme === 'system' && media.matches);
      root.dataset.theme = dark ? 'dark' : 'light';
    };
    apply();
    root.dataset.motion = settings.motion === 'reduce' ? 'reduce' : 'system';
    media.addEventListener('change', apply);
    return () => media.removeEventListener('change', apply);
  }, [settings.theme, settings.motion]);
}

export function prefersReducedMotion(): boolean {
  if (document.documentElement.dataset.motion === 'reduce') return true;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/** Relative time like "4 min ago". */
export function timeAgo(ts: number | undefined, now = Date.now()): string {
  if (!ts) return 'never';
  const s = Math.max(0, Math.round((now - ts) / 1000));
  if (s < 45) return 'just now';
  const m = Math.round(s / 60);
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} hr ago`;
  const d = Math.round(h / 24);
  if (d < 7) return d === 1 ? 'yesterday' : `${d} days ago`;
  return new Date(ts).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

export function useNow(intervalMs = 30_000): number {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), intervalMs);
    return () => window.clearInterval(id);
  }, [intervalMs]);
  return now;
}

export function plural(n: number, one: string, many = one + 's'): string {
  return `${n} ${n === 1 ? one : many}`;
}

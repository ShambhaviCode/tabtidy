import type { ChromeGroupColor, GroupInfo, TabInfo, WindowInfo } from '@/types';
import { NO_GROUP } from '@/types';
import type { BrowserApi, BrowserEvent, CreateTabOptions, RecentlyClosedItem } from './types';

/**
 * In-memory browser used by automated tests and the demo experience.
 * It models the parts of Chrome's behaviour TabTidy relies on: window tab
 * order, contiguous tab groups, pinned tabs, events, recently closed items and
 * injectable failures. It is intentionally strict: unknown ids reject.
 */

export interface FakeTabSeed {
  url: string;
  title?: string;
  pinned?: boolean;
  active?: boolean;
  group?: string; // group title
  lastAccessed?: number;
  incognito?: boolean;
}

export interface FakeWindowSeed {
  tabs: FakeTabSeed[];
  focused?: boolean;
  groups?: { title: string; color: ChromeGroupColor; collapsed?: boolean }[];
}

interface FakeWindow {
  id: number;
  focused: boolean;
  incognito: boolean;
  order: number[]; // tab ids in strip order
}

export interface FakeBrowser extends BrowserApi {
  /** Inject a failure for createTab: return a reason string to reject. */
  setCreateFailure(fn: ((url: string) => string | null) | null): void;
  /** Throw (simulate a crash/interrupt) after N more successful createTab calls. */
  interruptAfterCreates(n: number | null): void;
  /** Mutate a tab directly as if the user did it (emits events). */
  userUpdateTab(tabId: number, patch: Partial<Pick<TabInfo, 'url' | 'title' | 'pinned'>>): void;
  userCloseTab(tabId: number): void;
  userCloseWindow(windowId: number): void;
  setClock(fn: () => number): void;
  snapshot(): { tabs: TabInfo[]; groups: GroupInfo[]; windows: WindowInfo[] };
  /** Number of events emitted so far, for tests. */
  eventCount(): number;
}

export class InterruptedError extends Error {
  readonly fatal = true;
  constructor() {
    super('Simulated interruption');
    this.name = 'InterruptedError';
  }
}

export function createFakeBrowser(seed: FakeWindowSeed[] = [], opts: { emitEvents?: boolean } = {}): FakeBrowser {
  let nextTabId = 100;
  let nextWindowId = 1;
  let nextGroupId = 500;
  let clock = () => Date.now();
  const tabs = new Map<number, TabInfo>();
  const groups = new Map<number, GroupInfo>();
  const windows = new Map<number, FakeWindow>();
  const listeners = new Set<(e: BrowserEvent) => void>();
  const closed: RecentlyClosedItem[] = [];
  const closedPayload = new Map<string, { url: string; title: string; windowId: number }>();
  let createFailure: ((url: string) => string | null) | null = null;
  let interruptCountdown: number | null = null;
  let events = 0;
  const emitEvents = opts.emitEvents ?? true;

  const emit = (e: BrowserEvent) => {
    events++;
    if (!emitEvents) return;
    for (const l of [...listeners]) l(e);
  };

  const reindex = (w: FakeWindow) => {
    w.order.forEach((id, i) => {
      const t = tabs.get(id);
      if (t) t.index = i;
    });
  };

  const getTab = (id: number): TabInfo => {
    const t = tabs.get(id);
    if (!t) throw new Error(`No tab with id: ${id}.`);
    return t;
  };
  const getWin = (id: number): FakeWindow => {
    const w = windows.get(id);
    if (!w) throw new Error(`No window with id: ${id}.`);
    return w;
  };

  const moveInternal = (tabId: number, toIndex: number) => {
    const t = getTab(tabId);
    const w = getWin(t.windowId);
    const from = w.order.indexOf(tabId);
    const target = Math.max(0, Math.min(toIndex < 0 ? w.order.length - 1 : toIndex, w.order.length - 1));
    if (from === target) return;
    w.order.splice(from, 1);
    w.order.splice(target, 0, tabId);
    reindex(w);
    emit({ type: 'tab-moved', tabId, windowId: w.id, fromIndex: from, toIndex: target });
  };

  const removeEmptyGroups = () => {
    for (const g of [...groups.values()]) {
      const has = [...tabs.values()].some((t) => t.groupId === g.id);
      if (!has) {
        groups.delete(g.id);
        emit({ type: 'group-removed', groupId: g.id });
      }
    }
  };

  const addWindow = (focused: boolean, incognito = false): FakeWindow => {
    const w: FakeWindow = { id: nextWindowId++, focused, incognito, order: [] };
    if (focused) for (const other of windows.values()) other.focused = false;
    windows.set(w.id, w);
    emit({ type: 'window-created', window: { id: w.id, focused, type: 'normal', incognito } });
    return w;
  };

  const addTab = (w: FakeWindow, s: FakeTabSeed, index?: number): TabInfo => {
    const id = nextTabId++;
    const t: TabInfo = {
      id,
      windowId: w.id,
      index: 0,
      groupId: NO_GROUP,
      url: s.url,
      title: s.title ?? s.url,
      pinned: !!s.pinned,
      active: !!s.active,
      lastAccessed: s.lastAccessed ?? clock(),
      status: 'complete',
      incognito: w.incognito,
    };
    tabs.set(id, t);
    const pinnedCount = w.order.filter((tid) => tabs.get(tid)?.pinned).length;
    let at = index === undefined || index < 0 || index > w.order.length ? w.order.length : index;
    if (t.pinned) at = Math.min(at, pinnedCount);
    else at = Math.max(at, pinnedCount);
    w.order.splice(at, 0, id);
    reindex(w);
    if (t.active) for (const tid of w.order) if (tid !== id) getTab(tid).active = false;
    emit({ type: 'tab-created', tab: { ...t } });
    return t;
  };

  const removeTab = (tabId: number, windowClosing = false) => {
    const t = getTab(tabId);
    const w = getWin(t.windowId);
    w.order = w.order.filter((id) => id !== tabId);
    tabs.delete(tabId);
    reindex(w);
    const sessionId = `s${clock()}-${tabId}`;
    closed.unshift({ sessionId, kind: 'tab', closedAt: clock(), title: t.title, url: t.url });
    closedPayload.set(sessionId, { url: t.url, title: t.title, windowId: w.id });
    emit({ type: 'tab-removed', tabId, windowId: w.id, windowClosing });
    if (t.active && w.order.length) {
      const next = getTab(w.order[Math.min(t.index, w.order.length - 1)]!);
      next.active = true;
      emit({ type: 'tab-activated', tabId: next.id, windowId: w.id });
    }
    removeEmptyGroups();
    if (!w.order.length && !windowClosing) {
      windows.delete(w.id);
      emit({ type: 'window-removed', windowId: w.id });
    }
  };

  // ---- seed ----
  for (const ws of seed) {
    const w = addWindow(!!ws.focused, ws.tabs.some((t) => t.incognito));
    const groupIds = new Map<string, number>();
    for (const s of ws.tabs) {
      const t = addTab(w, s);
      if (s.group) {
        let gid = groupIds.get(s.group);
        if (gid === undefined) {
          gid = nextGroupId++;
          const def = ws.groups?.find((g) => g.title === s.group);
          const g: GroupInfo = { id: gid, windowId: w.id, title: s.group, color: def?.color ?? 'grey', collapsed: def?.collapsed ?? false };
          groups.set(gid, g);
          groupIds.set(s.group, gid);
        }
        t.groupId = gid;
      }
    }
    if (!ws.tabs.some((t) => t.active) && w.order.length) getTab(w.order[w.order.length - 1]!).active = true;
  }
  if (windows.size && ![...windows.values()].some((w) => w.focused)) [...windows.values()][0]!.focused = true;
  events = 0;

  const copyTab = (t: TabInfo): TabInfo => ({ ...t });

  const api: FakeBrowser = {
    kind: 'fake',
    async queryTabs() {
      const out: TabInfo[] = [];
      for (const w of windows.values()) for (const id of w.order) out.push(copyTab(getTab(id)));
      return out;
    },
    async queryGroups() {
      return [...groups.values()].map((g) => ({ ...g }));
    },
    async queryWindows() {
      return [...windows.values()].map((w) => ({ id: w.id, focused: w.focused, type: 'normal', incognito: w.incognito }));
    },
    async getCurrentWindowId() {
      const f = [...windows.values()].find((w) => w.focused) ?? [...windows.values()][0];
      return f?.id ?? -1;
    },
    async activateTab(tabId) {
      const t = getTab(tabId);
      const w = getWin(t.windowId);
      for (const id of w.order) getTab(id).active = id === tabId;
      t.lastAccessed = clock();
      emit({ type: 'tab-activated', tabId, windowId: w.id });
      await api.focusWindow(w.id);
    },
    async closeTabs(tabIds) {
      for (const id of tabIds) getTab(id); // validate first, like Chrome
      for (const id of tabIds) removeTab(id);
    },
    async createTab(o: CreateTabOptions) {
      const reason = createFailure?.(o.url);
      if (reason) throw new Error(reason);
      if (interruptCountdown !== null) {
        if (interruptCountdown <= 0) throw new InterruptedError();
        interruptCountdown--;
      }
      const winId = o.windowId ?? (await api.getCurrentWindowId());
      const w = getWin(winId);
      const t = addTab(w, { url: o.url, title: o.url, pinned: o.pinned, active: o.active }, o.index);
      return copyTab(t);
    },
    async createWindow(o) {
      if (o.url) {
        const reason = createFailure?.(o.url);
        if (reason) throw new Error(reason);
      }
      const w = addWindow(o.focused ?? true);
      const first = addTab(w, { url: o.url ?? 'chrome://newtab/', title: o.url ?? 'New Tab', active: true });
      return { windowId: w.id, firstTabId: first.id };
    },
    async focusWindow(windowId) {
      getWin(windowId);
      for (const w of windows.values()) w.focused = w.id === windowId;
      emit({ type: 'window-focused', windowId });
    },
    async updateTab(tabId, props) {
      const t = getTab(tabId);
      if (props.pinned !== undefined && props.pinned !== t.pinned) {
        t.pinned = props.pinned;
        if (t.pinned) t.groupId = NO_GROUP;
        const w = getWin(t.windowId);
        const pinnedCount = w.order.filter((id) => id !== tabId && getTab(id).pinned).length;
        moveInternal(tabId, t.pinned ? pinnedCount : Math.max(t.index, pinnedCount));
        emit({ type: 'tab-updated', tab: copyTab(t) });
        removeEmptyGroups();
      }
    },
    async moveTab(tabId, o) {
      const t = getTab(tabId);
      if (o.windowId !== undefined && o.windowId !== t.windowId) {
        const from = getWin(t.windowId);
        const to = getWin(o.windowId);
        const oldIndex = from.order.indexOf(tabId);
        from.order.splice(oldIndex, 1);
        reindex(from);
        emit({ type: 'tab-detached', tabId, windowId: from.id, index: oldIndex });
        t.windowId = to.id;
        t.groupId = NO_GROUP;
        const at = o.index < 0 ? to.order.length : Math.min(o.index, to.order.length);
        to.order.splice(at, 0, tabId);
        reindex(to);
        emit({ type: 'tab-attached', tabId, windowId: to.id, index: at });
        removeEmptyGroups();
        return;
      }
      moveInternal(tabId, o.index);
    },
    async groupTabs(tabIds, o) {
      if (!tabIds.length) throw new Error('No tabs');
      const list = tabIds.map(getTab);
      let group: GroupInfo;
      let created = false;
      if (o.groupId !== undefined) {
        const g = groups.get(o.groupId);
        if (!g) throw new Error(`No group with id: ${o.groupId}.`);
        group = g;
      } else {
        const windowId = o.windowId ?? list[0]!.windowId;
        group = { id: nextGroupId++, windowId, title: '', color: 'grey', collapsed: false };
        groups.set(group.id, group);
        created = true;
      }
      const w = getWin(group.windowId);
      // Move tabs from other windows first.
      for (const t of list) if (t.windowId !== w.id) await api.moveTab(t.id, { index: -1, windowId: w.id });
      for (const t of list) {
        if (t.pinned) {
          t.pinned = false; // Chrome unpins tabs that join a group
          emit({ type: 'tab-updated', tab: copyTab(t) });
        }
      }
      // Anchor: after the group's last existing member, or at the first selected tab.
      const members = w.order.filter((id) => getTab(id).groupId === group.id && !tabIds.includes(id));
      const anchorIndex = members.length ? Math.max(...members.map((id) => getTab(id).index)) + 1 : Math.min(...list.map((t) => getTab(t.id).index));
      let insertAt = anchorIndex;
      const sorted = [...list].sort((a, b) => a.index - b.index);
      for (const t of sorted) {
        const from = w.order.indexOf(t.id);
        const to = from < insertAt ? insertAt - 1 : insertAt;
        moveInternal(t.id, to);
        insertAt = getTab(t.id).index + 1;
      }
      for (const t of list) {
        t.groupId = group.id;
        emit({ type: 'tab-updated', tab: copyTab(t) });
      }
      if (created) emit({ type: 'group-created', group: { ...group } });
      removeEmptyGroups();
      return group.id;
    },
    async ungroupTabs(tabIds) {
      for (const id of tabIds) {
        const t = getTab(id);
        if (t.groupId === NO_GROUP) continue;
        const w = getWin(t.windowId);
        const gid = t.groupId;
        t.groupId = NO_GROUP;
        const remaining = w.order.filter((x) => getTab(x).groupId === gid);
        if (remaining.length) {
          const last = Math.max(...remaining.map((x) => getTab(x).index));
          if (t.index < last) moveInternal(t.id, last);
        }
        emit({ type: 'tab-updated', tab: copyTab(t) });
      }
      removeEmptyGroups();
    },
    async updateGroup(groupId, props) {
      const g = groups.get(groupId);
      if (!g) throw new Error(`No group with id: ${groupId}.`);
      Object.assign(g, props);
      emit({ type: 'group-updated', group: { ...g } });
    },
    async getRecentlyClosed(max = 25) {
      return closed.slice(0, max).map((c) => ({ ...c }));
    },
    async restoreClosed(sessionId) {
      const p = closedPayload.get(sessionId);
      if (!p) throw new Error('Nothing to restore');
      const winId = windows.has(p.windowId) ? p.windowId : await api.getCurrentWindowId();
      addTab(getWin(winId), { url: p.url, title: p.title, active: true });
      closedPayload.delete(sessionId);
      const i = closed.findIndex((c) => c.sessionId === sessionId);
      if (i >= 0) closed.splice(i, 1);
    },
    faviconUrl() {
      return undefined;
    },
    async openWorkspacePage(hash) {
      // Demo only: the mini browser shows the workspace page in place; a standalone page navigates.
      if (typeof window === 'undefined') return;
      const w = window as unknown as { __tabtidyDemoShell?: boolean };
      if (w.__tabtidyDemoShell) window.dispatchEvent(new CustomEvent('tabtidy:open-workspace', { detail: hash ?? '' }));
      else window.location.href = `workspace.html${hash ? '#' + hash : ''}`;
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },

    setCreateFailure(fn) {
      createFailure = fn;
    },
    interruptAfterCreates(n) {
      interruptCountdown = n;
    },
    userUpdateTab(tabId, patch) {
      const t = getTab(tabId);
      Object.assign(t, patch);
      emit({ type: 'tab-updated', tab: copyTab(t) });
    },
    userCloseTab(tabId) {
      removeTab(tabId);
    },
    userCloseWindow(windowId) {
      const w = getWin(windowId);
      for (const id of [...w.order]) removeTab(id, true);
      windows.delete(windowId);
      emit({ type: 'window-removed', windowId });
    },
    setClock(fn) {
      clock = fn;
    },
    snapshot() {
      const t: TabInfo[] = [];
      for (const w of windows.values()) for (const id of w.order) t.push(copyTab(getTab(id)));
      return { tabs: t, groups: [...groups.values()].map((g) => ({ ...g })), windows: [...windows.values()].map((w) => ({ id: w.id, focused: w.focused, type: 'normal', incognito: w.incognito })) };
    },
    eventCount() {
      return events;
    },
  };
  return api;
}

import type { GroupInfo, TabInfo, WindowInfo } from '@/types';
import type { BrowserEvent } from '@/services/browser/types';

/**
 * Normalized tab state. `order` is the source of truth for tab positions; a
 * tab's `index` is re-derived from it so out-of-order events can't corrupt
 * ordering.
 */
export interface TabState {
  tabs: Map<number, TabInfo>;
  order: Map<number, number[]>; // windowId -> tab ids
  groups: Map<number, GroupInfo>;
  windows: Map<number, WindowInfo>;
  focusedWindowId: number | null;
}

export function emptyState(): TabState {
  return { tabs: new Map(), order: new Map(), groups: new Map(), windows: new Map(), focusedWindowId: null };
}

export function stateFrom(tabs: TabInfo[], groups: GroupInfo[], windows: WindowInfo[]): TabState {
  const s = emptyState();
  for (const w of windows) {
    s.windows.set(w.id, w);
    if (w.focused) s.focusedWindowId = w.id;
  }
  const sorted = [...tabs].sort((a, b) => a.windowId - b.windowId || a.index - b.index);
  for (const t of sorted) {
    s.tabs.set(t.id, t);
    const list = s.order.get(t.windowId) ?? [];
    list.push(t.id);
    s.order.set(t.windowId, list);
  }
  for (const g of groups) s.groups.set(g.id, g);
  return s;
}

export interface ReduceResult {
  state: TabState;
  /** True when an event referenced something we didn't know about. */
  needsReconcile: boolean;
  changed: boolean;
}

/**
 * Apply a batch of events, copying the containers once per batch rather than
 * once per event. Unknown references don't throw; they request a reconcile.
 */
export function reduceEvents(prev: TabState, events: BrowserEvent[]): ReduceResult {
  if (!events.length) return { state: prev, needsReconcile: false, changed: false };
  const s: TabState = {
    tabs: new Map(prev.tabs),
    order: new Map([...prev.order].map(([k, v]) => [k, [...v]])),
    groups: new Map(prev.groups),
    windows: new Map(prev.windows),
    focusedWindowId: prev.focusedWindowId,
  };
  let needsReconcile = false;
  const touchedWindows = new Set<number>();

  const removeFromOrder = (tabId: number, windowId: number) => {
    const list = s.order.get(windowId);
    if (!list) return;
    const i = list.indexOf(tabId);
    if (i >= 0) list.splice(i, 1);
    touchedWindows.add(windowId);
  };
  const insertIntoOrder = (tabId: number, windowId: number, index: number) => {
    const list = s.order.get(windowId) ?? [];
    const existing = list.indexOf(tabId);
    if (existing >= 0) list.splice(existing, 1);
    list.splice(Math.max(0, Math.min(index, list.length)), 0, tabId);
    s.order.set(windowId, list);
    touchedWindows.add(windowId);
  };

  for (const e of events) {
    switch (e.type) {
      case 'tab-created': {
        if (!s.windows.has(e.tab.windowId)) needsReconcile = true;
        s.tabs.set(e.tab.id, { ...e.tab });
        insertIntoOrder(e.tab.id, e.tab.windowId, e.tab.index);
        if (e.tab.active) deactivateOthers(s, e.tab.windowId, e.tab.id);
        break;
      }
      case 'tab-updated': {
        const prevTab = s.tabs.get(e.tab.id);
        if (!prevTab) {
          needsReconcile = true;
          s.tabs.set(e.tab.id, { ...e.tab });
          insertIntoOrder(e.tab.id, e.tab.windowId, e.tab.index);
          break;
        }
        // Keep our derived index; everything else comes from the event.
        s.tabs.set(e.tab.id, { ...e.tab, index: prevTab.index, windowId: prevTab.windowId });
        if (prevTab.windowId !== e.tab.windowId) needsReconcile = true;
        if (e.tab.active && !prevTab.active) deactivateOthers(s, prevTab.windowId, e.tab.id);
        break;
      }
      case 'tab-removed': {
        const t = s.tabs.get(e.tabId);
        s.tabs.delete(e.tabId);
        removeFromOrder(e.tabId, t?.windowId ?? e.windowId);
        break;
      }
      case 'tab-moved': {
        const t = s.tabs.get(e.tabId);
        if (!t) {
          needsReconcile = true;
          break;
        }
        insertIntoOrder(e.tabId, e.windowId, e.toIndex);
        break;
      }
      case 'tab-activated': {
        const t = s.tabs.get(e.tabId);
        if (!t) {
          needsReconcile = true;
          break;
        }
        s.tabs.set(e.tabId, { ...t, active: true, lastAccessed: Date.now() });
        deactivateOthers(s, e.windowId, e.tabId);
        break;
      }
      case 'tab-detached': {
        const t = s.tabs.get(e.tabId);
        removeFromOrder(e.tabId, e.windowId);
        if (t) s.tabs.set(e.tabId, { ...t, groupId: -1 });
        break;
      }
      case 'tab-attached': {
        const t = s.tabs.get(e.tabId);
        if (!t) {
          needsReconcile = true;
          break;
        }
        s.tabs.set(e.tabId, { ...t, windowId: e.windowId });
        insertIntoOrder(e.tabId, e.windowId, e.index);
        break;
      }
      case 'tab-replaced': {
        // Prerender/instant swaps: the new tab takes the old one's place.
        const old = s.tabs.get(e.removedTabId);
        s.tabs.delete(e.removedTabId);
        if (old) {
          const list = s.order.get(old.windowId);
          const i = list?.indexOf(e.removedTabId) ?? -1;
          if (list && i >= 0) list[i] = e.addedTabId;
          s.tabs.set(e.addedTabId, { ...old, id: e.addedTabId });
          touchedWindows.add(old.windowId);
        }
        needsReconcile = true; // refresh title/url of the replacement
        break;
      }
      case 'group-created':
      case 'group-updated':
        s.groups.set(e.group.id, { ...e.group });
        break;
      case 'group-removed':
        s.groups.delete(e.groupId);
        break;
      case 'window-created':
        s.windows.set(e.window.id, e.window);
        if (!s.order.has(e.window.id)) s.order.set(e.window.id, []);
        break;
      case 'window-removed': {
        s.windows.delete(e.windowId);
        const ids = s.order.get(e.windowId) ?? [];
        for (const id of ids) {
          if (s.tabs.get(id)?.windowId === e.windowId) s.tabs.delete(id);
        }
        s.order.delete(e.windowId);
        for (const [gid, g] of s.groups) if (g.windowId === e.windowId) s.groups.delete(gid);
        if (s.focusedWindowId === e.windowId) s.focusedWindowId = null;
        break;
      }
      case 'window-focused':
        // -1 (WINDOW_ID_NONE) means focus left the browser; keep the last real window.
        if (e.windowId >= 0) s.focusedWindowId = e.windowId;
        break;
    }
  }

  for (const wid of touchedWindows) {
    const list = s.order.get(wid);
    if (!list) continue;
    list.forEach((id, index) => {
      const t = s.tabs.get(id);
      if (t && (t.index !== index || t.windowId !== wid)) s.tabs.set(id, { ...t, index, windowId: wid });
    });
  }
  return { state: s, needsReconcile, changed: true };
}

function deactivateOthers(s: TabState, windowId: number, activeId: number) {
  for (const id of s.order.get(windowId) ?? []) {
    if (id === activeId) continue;
    const t = s.tabs.get(id);
    if (t?.active) s.tabs.set(id, { ...t, active: false });
  }
}

/** Count meaningful differences between our state and the browser's truth. */
export function diffStates(a: TabState, b: TabState): number {
  let diffs = 0;
  const ids = new Set([...a.tabs.keys(), ...b.tabs.keys()]);
  for (const id of ids) {
    const x = a.tabs.get(id);
    const y = b.tabs.get(id);
    if (!x || !y) {
      diffs++;
      continue;
    }
    if (x.windowId !== y.windowId || x.index !== y.index || x.groupId !== y.groupId || x.url !== y.url || x.title !== y.title || x.pinned !== y.pinned || x.active !== y.active) diffs++;
  }
  const gids = new Set([...a.groups.keys(), ...b.groups.keys()]);
  for (const id of gids) {
    const x = a.groups.get(id);
    const y = b.groups.get(id);
    if (!x || !y || x.title !== y.title || x.color !== y.color || x.collapsed !== y.collapsed) diffs++;
  }
  return diffs;
}

export function orderedTabs(s: TabState): TabInfo[] {
  const out: TabInfo[] = [];
  const windowIds = [...s.order.keys()].sort((a, b) => a - b);
  for (const wid of windowIds) for (const id of s.order.get(wid) ?? []) {
    const t = s.tabs.get(id);
    if (t) out.push(t);
  }
  return out;
}

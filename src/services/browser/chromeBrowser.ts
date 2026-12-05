import type { ChromeGroupColor, GroupInfo, TabInfo, WindowInfo } from '@/types';
import type { BrowserApi, BrowserEvent, CreateTabOptions, RecentlyClosedItem } from './types';

export function toTabInfo(t: chrome.tabs.Tab): TabInfo {
  return {
    id: t.id ?? -1,
    windowId: t.windowId,
    index: t.index,
    groupId: t.groupId ?? -1,
    // A tab that is still loading has an empty url and the target in pendingUrl.
    url: t.url || t.pendingUrl || '',
    title: t.title || t.url || t.pendingUrl || 'Untitled',
    favIconUrl: t.favIconUrl,
    pinned: t.pinned,
    active: t.active,
    audible: t.audible,
    discarded: t.discarded,
    lastAccessed: (t as chrome.tabs.Tab & { lastAccessed?: number }).lastAccessed,
    status: t.status,
    incognito: t.incognito,
  };
}

export function toGroupInfo(g: chrome.tabGroups.TabGroup): GroupInfo {
  return { id: g.id, windowId: g.windowId, title: g.title ?? '', color: g.color as ChromeGroupColor, collapsed: g.collapsed };
}

function toWindowInfo(w: chrome.windows.Window): WindowInfo {
  return { id: w.id ?? -1, focused: w.focused, type: w.type ?? 'normal', incognito: w.incognito };
}

// Listener type of a chrome event, so handler params stay in sync with @types/chrome.
type Listener<E> = E extends chrome.events.Event<infer F> ? F : never;

const WORKSPACE_PATH = 'workspace.html';

export function createChromeBrowser(): BrowserApi {
  const api: BrowserApi = {
    kind: 'chrome',

    async queryTabs() {
      // Only normal browser windows: popups, devtools and app windows aren't workspaces.
      const tabs = await chrome.tabs.query({ windowType: 'normal' });
      return tabs.filter((t) => t.id !== undefined && t.id !== chrome.tabs.TAB_ID_NONE).map(toTabInfo);
    },
    async queryGroups() {
      const groups = await chrome.tabGroups.query({});
      return groups.map(toGroupInfo);
    },
    async queryWindows() {
      const wins = await chrome.windows.getAll({ windowTypes: ['normal'] });
      return wins.map(toWindowInfo);
    },
    async getCurrentWindowId() {
      // In the toolbar popup, getCurrent() is the browser window the popup belongs to;
      // in the workspace page it's the page's own window.
      try {
        const cur = await chrome.windows.getCurrent();
        if (cur.id !== undefined && cur.type === 'normal') return cur.id;
      } catch {
        /* fall through (e.g. service worker) */
      }
      const w = await chrome.windows.getLastFocused({ windowTypes: ['normal'] });
      return w.id ?? -1;
    },

    async activateTab(tabId) {
      const tab = await chrome.tabs.update(tabId, { active: true });
      if (tab?.windowId !== undefined) await chrome.windows.update(tab.windowId, { focused: true });
    },
    async closeTabs(tabIds) {
      if (tabIds.length) await chrome.tabs.remove(tabIds);
    },
    async createTab(opts: CreateTabOptions) {
      const t = await chrome.tabs.create({ url: opts.url, windowId: opts.windowId, pinned: opts.pinned, active: opts.active ?? false, index: opts.index });
      return toTabInfo(t);
    },
    async createWindow(opts) {
      const w = await chrome.windows.create({ url: opts.url, focused: opts.focused ?? true, type: 'normal' });
      return { windowId: w?.id ?? -1, firstTabId: w?.tabs?.[0]?.id };
    },
    async focusWindow(windowId) {
      await chrome.windows.update(windowId, { focused: true });
    },
    async updateTab(tabId, props) {
      await chrome.tabs.update(tabId, props);
    },
    async moveTab(tabId, opts) {
      await chrome.tabs.move(tabId, { index: opts.index, windowId: opts.windowId });
    },

    async groupTabs(tabIds, opts) {
      const ids = tabIds as [number, ...number[]];
      if (opts.groupId !== undefined) return chrome.tabs.group({ tabIds: ids, groupId: opts.groupId });
      return chrome.tabs.group({ tabIds: ids, createProperties: opts.windowId !== undefined ? { windowId: opts.windowId } : undefined });
    },
    async ungroupTabs(tabIds) {
      if (tabIds.length) await chrome.tabs.ungroup(tabIds as [number, ...number[]]);
    },
    async updateGroup(groupId, props) {
      await chrome.tabGroups.update(groupId, props as chrome.tabGroups.UpdateProperties);
    },

    async getRecentlyClosed(max = 25) {
      if (!chrome.sessions) return [];
      const items = await chrome.sessions.getRecentlyClosed({ maxResults: Math.min(max, chrome.sessions.MAX_SESSION_RESULTS) });
      const out: RecentlyClosedItem[] = [];
      for (const s of items) {
        const closedAt = (s.lastModified ?? 0) * 1000;
        if (s.tab?.sessionId) {
          out.push({ sessionId: s.tab.sessionId, kind: 'tab', closedAt, title: s.tab.title || s.tab.url || 'Untitled', url: s.tab.url, favIconUrl: s.tab.favIconUrl });
        } else if (s.window?.sessionId) {
          const tabs = s.window.tabs ?? [];
          out.push({ sessionId: s.window.sessionId, kind: 'window', closedAt, title: tabs[0]?.title ? `${tabs[0].title}` : 'Window', tabCount: tabs.length });
        }
      }
      return out;
    },
    async restoreClosed(sessionId) {
      await chrome.sessions.restore(sessionId);
    },

    faviconUrl(pageUrl, size = 32) {
      if (!pageUrl || !/^https?:/i.test(pageUrl)) return undefined;
      const u = new URL(chrome.runtime.getURL('/_favicon/'));
      u.searchParams.set('pageUrl', pageUrl);
      u.searchParams.set('size', String(size));
      return u.toString();
    },

    async openWorkspacePage(hash = '') {
      const base = chrome.runtime.getURL(WORKSPACE_PATH);
      // chrome-extension:// isn't a valid match pattern for tabs.query({url}), so filter ourselves.
      const target = (await chrome.tabs.query({})).find((t) => (t.url ?? t.pendingUrl ?? '').startsWith(base));
      if (target?.id !== undefined) {
        await chrome.tabs.update(target.id, { active: true, url: hash ? `${base}#${hash}` : undefined });
        await chrome.windows.update(target.windowId, { focused: true });
        return;
      }
      await chrome.tabs.create({ url: hash ? `${base}#${hash}` : base, active: true });
    },

    subscribe(listener) {
      const emit = (e: BrowserEvent) => {
        try {
          listener(e);
        } catch (err) {
          console.error('[TabTidy] listener failed', err);
        }
      };
      const onCreated: Listener<typeof chrome.tabs.onCreated> = (t) => t.id !== undefined && emit({ type: 'tab-created', tab: toTabInfo(t) });
      const onUpdated: Listener<typeof chrome.tabs.onUpdated> = (_id, _c, t) => emit({ type: 'tab-updated', tab: toTabInfo(t) });
      const onRemoved: Listener<typeof chrome.tabs.onRemoved> = (tabId, info) => emit({ type: 'tab-removed', tabId, windowId: info.windowId, windowClosing: info.isWindowClosing });
      const onMoved: Listener<typeof chrome.tabs.onMoved> = (tabId, info) => emit({ type: 'tab-moved', tabId, windowId: info.windowId, fromIndex: info.fromIndex, toIndex: info.toIndex });
      const onActivated: Listener<typeof chrome.tabs.onActivated> = (info) => emit({ type: 'tab-activated', tabId: info.tabId, windowId: info.windowId });
      const onAttached: Listener<typeof chrome.tabs.onAttached> = (tabId, info) => emit({ type: 'tab-attached', tabId, windowId: info.newWindowId, index: info.newPosition });
      const onDetached: Listener<typeof chrome.tabs.onDetached> = (tabId, info) => emit({ type: 'tab-detached', tabId, windowId: info.oldWindowId, index: info.oldPosition });
      const onReplaced: Listener<typeof chrome.tabs.onReplaced> = (addedTabId, removedTabId) => emit({ type: 'tab-replaced', addedTabId, removedTabId });
      const onGroupCreated = (g: chrome.tabGroups.TabGroup) => emit({ type: 'group-created', group: toGroupInfo(g) });
      const onGroupUpdated = (g: chrome.tabGroups.TabGroup) => emit({ type: 'group-updated', group: toGroupInfo(g) });
      const onGroupRemoved = (g: chrome.tabGroups.TabGroup) => emit({ type: 'group-removed', groupId: g.id });
      const onWinCreated = (w: chrome.windows.Window) => emit({ type: 'window-created', window: toWindowInfo(w) });
      const onWinRemoved = (windowId: number) => emit({ type: 'window-removed', windowId });
      const onWinFocus = (windowId: number) => emit({ type: 'window-focused', windowId });

      chrome.tabs.onCreated.addListener(onCreated);
      chrome.tabs.onUpdated.addListener(onUpdated);
      chrome.tabs.onRemoved.addListener(onRemoved);
      chrome.tabs.onMoved.addListener(onMoved);
      chrome.tabs.onActivated.addListener(onActivated);
      chrome.tabs.onAttached.addListener(onAttached);
      chrome.tabs.onDetached.addListener(onDetached);
      chrome.tabs.onReplaced.addListener(onReplaced);
      chrome.tabGroups.onCreated.addListener(onGroupCreated);
      chrome.tabGroups.onUpdated.addListener(onGroupUpdated);
      chrome.tabGroups.onRemoved.addListener(onGroupRemoved);
      chrome.windows.onCreated.addListener(onWinCreated);
      chrome.windows.onRemoved.addListener(onWinRemoved);
      chrome.windows.onFocusChanged.addListener(onWinFocus);
      return () => {
        chrome.tabs.onCreated.removeListener(onCreated);
        chrome.tabs.onUpdated.removeListener(onUpdated);
        chrome.tabs.onRemoved.removeListener(onRemoved);
        chrome.tabs.onMoved.removeListener(onMoved);
        chrome.tabs.onActivated.removeListener(onActivated);
        chrome.tabs.onAttached.removeListener(onAttached);
        chrome.tabs.onDetached.removeListener(onDetached);
        chrome.tabs.onReplaced.removeListener(onReplaced);
        chrome.tabGroups.onCreated.removeListener(onGroupCreated);
        chrome.tabGroups.onUpdated.removeListener(onGroupUpdated);
        chrome.tabGroups.onRemoved.removeListener(onGroupRemoved);
        chrome.windows.onCreated.removeListener(onWinCreated);
        chrome.windows.onRemoved.removeListener(onWinRemoved);
        chrome.windows.onFocusChanged.removeListener(onWinFocus);
      };
    },
  };
  return api;
}

export function isExtensionContext(): boolean {
  return typeof chrome !== 'undefined' && !!chrome.runtime?.id && !!chrome.tabs;
}

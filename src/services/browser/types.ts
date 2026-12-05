import type { ChromeGroupColor, GroupInfo, TabInfo, WindowInfo } from '@/types';

/** Normalized browser events the tab-state manager understands. */
export type BrowserEvent =
  | { type: 'tab-created'; tab: TabInfo }
  | { type: 'tab-updated'; tab: TabInfo }
  | { type: 'tab-removed'; tabId: number; windowId: number; windowClosing: boolean }
  | { type: 'tab-moved'; tabId: number; windowId: number; fromIndex: number; toIndex: number }
  | { type: 'tab-activated'; tabId: number; windowId: number }
  | { type: 'tab-attached'; tabId: number; windowId: number; index: number }
  | { type: 'tab-detached'; tabId: number; windowId: number; index: number }
  | { type: 'tab-replaced'; addedTabId: number; removedTabId: number }
  | { type: 'group-created'; group: GroupInfo }
  | { type: 'group-updated'; group: GroupInfo }
  | { type: 'group-removed'; groupId: number }
  | { type: 'window-created'; window: WindowInfo }
  | { type: 'window-removed'; windowId: number }
  | { type: 'window-focused'; windowId: number };

export interface RecentlyClosedItem {
  sessionId: string;
  kind: 'tab' | 'window';
  closedAt: number; // ms
  title: string;
  url?: string;
  favIconUrl?: string;
  tabCount?: number;
}

export interface CreateTabOptions {
  url: string;
  windowId?: number;
  pinned?: boolean;
  active?: boolean;
  index?: number;
}

/**
 * The only surface through which TabTidy touches the browser. A Chrome
 * implementation backs the real extension; an in-memory fake backs tests and
 * the demo experience. UI components never import `chrome.*` directly.
 */
export interface BrowserApi {
  readonly kind: 'chrome' | 'fake';
  queryTabs(): Promise<TabInfo[]>;
  queryGroups(): Promise<GroupInfo[]>;
  queryWindows(): Promise<WindowInfo[]>;
  getCurrentWindowId(): Promise<number>;

  activateTab(tabId: number): Promise<void>;
  closeTabs(tabIds: number[]): Promise<void>;
  createTab(opts: CreateTabOptions): Promise<TabInfo>;
  /** Creates a window, optionally with a first URL. Returns the window and its first tab. */
  createWindow(opts: { url?: string; focused?: boolean }): Promise<{ windowId: number; firstTabId?: number }>;
  focusWindow(windowId: number): Promise<void>;
  updateTab(tabId: number, props: { pinned?: boolean }): Promise<void>;
  moveTab(tabId: number, opts: { index: number; windowId?: number }): Promise<void>;

  groupTabs(tabIds: number[], opts: { groupId?: number; windowId?: number }): Promise<number>;
  ungroupTabs(tabIds: number[]): Promise<void>;
  updateGroup(groupId: number, props: Partial<{ title: string; color: ChromeGroupColor; collapsed: boolean }>): Promise<void>;

  getRecentlyClosed(max?: number): Promise<RecentlyClosedItem[]>;
  restoreClosed(sessionId: string): Promise<void>;

  /** Favicon for a page, served locally by the browser (no network). */
  faviconUrl(pageUrl: string, size?: number): string | undefined;
  /** Open TabTidy's full-page workspace (focusing it if already open). */
  openWorkspacePage(hash?: string): Promise<void>;

  subscribe(listener: (e: BrowserEvent) => void): () => void;
}

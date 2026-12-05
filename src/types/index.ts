// Domain types shared across services, features and UI.
// Browser-shaped types are deliberately narrower than chrome.tabs.Tab so the
// rest of the app never depends on the Chrome API surface directly.

export type ChromeGroupColor =
  | 'grey'
  | 'blue'
  | 'red'
  | 'yellow'
  | 'green'
  | 'pink'
  | 'purple'
  | 'cyan'
  | 'orange';

export const NO_GROUP = -1;

export interface TabInfo {
  id: number;
  windowId: number;
  index: number;
  groupId: number;
  url: string;
  title: string;
  favIconUrl?: string;
  pinned: boolean;
  active: boolean;
  audible?: boolean;
  discarded?: boolean;
  lastAccessed?: number;
  status?: 'loading' | 'complete' | 'unloaded' | string;
  incognito: boolean;
}

export interface GroupInfo {
  id: number;
  windowId: number;
  title: string;
  color: ChromeGroupColor;
  collapsed: boolean;
}

export interface WindowInfo {
  id: number;
  focused: boolean;
  type: string;
  incognito: boolean;
}

// ---------- Classification ----------

export type CategoryId =
  | 'development'
  | 'design'
  | 'work'
  | 'research'
  | 'learning'
  | 'reading'
  | 'news'
  | 'shopping'
  | 'entertainment'
  | 'social'
  | 'personal'
  | 'other';

export type SignalSource =
  | 'user-rule'
  | 'browser-group'
  | 'hostname'
  | 'url-pattern'
  | 'title'
  | 'workspace'
  | 'fallback';

export interface Signal {
  source: SignalSource;
  category: CategoryId;
  weight: number;
  detail: string;
}

export interface Classification {
  category: CategoryId;
  confidence: number; // 0..1
  explanation: string;
  signals: Signal[];
}

export type RuleField = 'hostname' | 'url' | 'title';
export type RuleMatch = 'contains' | 'equals' | 'startsWith' | 'endsWith';

export interface UserRule {
  id: string;
  field: RuleField;
  match: RuleMatch;
  value: string;
  category: CategoryId;
  enabled: boolean;
  createdAt: number;
}

// ---------- Persistence ----------

export interface SavedTab {
  url: string;
  title: string;
  pinned: boolean;
  /** Key into the owning window's `groups` list, if the tab was grouped. */
  groupKey?: string;
  favIconUrl?: string;
}

export interface SavedGroup {
  key: string;
  title: string;
  color: ChromeGroupColor;
  collapsed: boolean;
}

export interface SavedWindow {
  tabs: SavedTab[];
  groups: SavedGroup[];
}

export type AccentId = 'coral' | 'cobalt' | 'lavender' | 'mint' | 'butter' | 'ink';

export interface Workspace {
  id: string;
  name: string;
  accent: AccentId;
  order: number;
  tabs: SavedTab[];
  groups: SavedGroup[];
  createdAt: number;
  updatedAt: number;
  lastOpenedAt?: number;
}

export type SessionSource = 'manual' | 'auto' | 'before-restart' | 'before-organize';

export interface Session {
  id: string;
  name: string;
  source: SessionSource;
  windows: SavedWindow[];
  createdAt: number;
  updatedAt: number;
}

export interface Favorite {
  id: string;
  url: string;
  title: string;
  createdAt: number;
}

export type ThemePreference = 'system' | 'light' | 'dark';
export type MotionPreference = 'system' | 'reduce';
export type OrganizeScope = 'current-window' | 'all-windows';

export interface Settings {
  theme: ThemePreference;
  motion: MotionPreference;
  organizeScope: OrganizeScope;
  minGroupSize: number;
  collapseAfterTidy: boolean;
  respectExistingGroups: boolean;
  groupUnknownBySite: boolean;
  autoSnapshots: boolean;
  skipAlreadyOpenOnRestore: boolean;
}

export const DEFAULT_SETTINGS: Settings = {
  theme: 'system',
  motion: 'system',
  organizeScope: 'current-window',
  minGroupSize: 3,
  collapseAfterTidy: false,
  respectExistingGroups: true,
  groupUnknownBySite: true,
  autoSnapshots: true,
  skipAlreadyOpenOnRestore: true,
};

// ---------- Operations ----------

export interface UndoTabState {
  tabId: number;
  windowId: number;
  index: number;
  groupId: number;
}

export interface UndoRecord {
  id: string;
  kind: 'organize';
  createdAt: number;
  summary: string;
  tabs: UndoTabState[];
  priorGroups: GroupInfo[];
  createdGroupIds: number[];
}

export interface RestoreFailure {
  url: string;
  title: string;
  reason: string;
}

export interface RestoreReport {
  opened: number;
  skippedAlreadyOpen: number;
  failed: RestoreFailure[];
  windowIds: number[];
  resumed: boolean;
}

export interface OrganizeReport {
  groupsCreated: number;
  groupsReused: number;
  tabsMoved: number;
  failed: { tabId: number; reason: string }[];
  undoId: string | null;
}

export interface UndoReport {
  restoredTabs: number;
  missingTabs: number;
  failed: number;
}

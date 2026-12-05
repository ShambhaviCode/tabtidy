import type { CategoryId, ChromeGroupColor, Classification, GroupInfo, TabInfo } from '@/types';
import { NO_GROUP } from '@/types';
import { CATEGORIES, CATEGORY_ORDER, categoryFromLabel } from '@/features/classification/categories';
import { hostnameOf, isNewTabUrl, registrableDomain, siteName } from '@/utils/url';

export interface PlanOptions {
  /** Only tabs in these windows are organized. */
  windowIds: number[];
  minGroupSize: number;
  /** Leave tabs in groups the user made themselves (titles that aren't ours). */
  respectExistingGroups: boolean;
  /** Collect 3+ unknown tabs from the same site into a site-named group. */
  groupUnknownBySite: boolean;
  /** Chrome group ids TabTidy created earlier in this browser session. */
  ownedGroupIds?: Set<number>;
}

export interface PlannedTab {
  tabId: number;
  classification: Classification;
}

export interface PlannedGroup {
  /** Stable key for UI selection: window + category or site. */
  key: string;
  windowId: number;
  title: string;
  category: CategoryId;
  color: ChromeGroupColor;
  tabs: PlannedTab[];
  /** An existing Chrome group with the same title in this window to reuse. */
  reuseGroupId?: number;
  /** True when every tab is already in the target group: nothing to do. */
  alreadyTidy: boolean;
}

export type LeaveReason = 'pinned' | 'own-group' | 'new-tab' | 'alone' | 'incognito';

export interface LeftTab {
  tabId: number;
  reason: LeaveReason;
  classification?: Classification;
}

export interface OrganizationPlan {
  groups: PlannedGroup[];
  left: LeftTab[];
  stats: { considered: number; toMove: number; groups: number };
}

const LEAVE_REASON_TEXT: Record<LeaveReason, string> = {
  pinned: 'Pinned tabs stay pinned',
  'own-group': 'Already in a group you made',
  'new-tab': 'Empty new tab',
  alone: 'Too few of its kind to group',
  incognito: 'Private window',
};

export function leaveReasonText(r: LeaveReason): string {
  return LEAVE_REASON_TEXT[r];
}

/** Titles TabTidy produces, so re-running Tidy reuses instead of nesting. */
function isOurTitle(title: string): boolean {
  return categoryFromLabel(title) !== null && Object.values(CATEGORIES).some((c) => c.label === title.trim());
}

/**
 * Build an organization plan. Pure: takes a snapshot of tabs, groups and
 * classifications, returns what *would* happen. Nothing is changed until the
 * user approves and the plan is applied.
 */
export function buildPlan(
  tabs: TabInfo[],
  groups: GroupInfo[],
  classify: (tab: TabInfo) => Classification,
  options: PlanOptions,
): OrganizationPlan {
  const groupById = new Map(groups.map((g) => [g.id, g]));
  const windows = new Set(options.windowIds);
  const left: LeftTab[] = [];

  // bucket key -> entries
  type Entry = { tab: TabInfo; c: Classification };
  const byWindow = new Map<number, Entry[]>();

  let considered = 0;
  for (const tab of tabs) {
    if (!windows.has(tab.windowId)) continue;
    considered++;
    if (tab.incognito) {
      left.push({ tabId: tab.id, reason: 'incognito' });
      continue;
    }
    if (tab.pinned) {
      left.push({ tabId: tab.id, reason: 'pinned' });
      continue;
    }
    if (isNewTabUrl(tab.url)) {
      left.push({ tabId: tab.id, reason: 'new-tab' });
      continue;
    }
    const current = tab.groupId !== NO_GROUP ? groupById.get(tab.groupId) : undefined;
    if (options.respectExistingGroups && current && !isOurTitle(current.title) && !options.ownedGroupIds?.has(current.id)) {
      left.push({ tabId: tab.id, reason: 'own-group' });
      continue;
    }
    const c = classify(tab);
    const list = byWindow.get(tab.windowId) ?? [];
    list.push({ tab, c });
    byWindow.set(tab.windowId, list);
  }

  const planned: PlannedGroup[] = [];
  for (const [windowId, entries] of byWindow) {
    const buckets = new Map<string, { title: string; category: CategoryId; entries: Entry[] }>();
    const unknown: Entry[] = [];
    for (const e of entries) {
      if (e.c.category === 'other') {
        unknown.push(e);
        continue;
      }
      const meta = CATEGORIES[e.c.category];
      const b = buckets.get(meta.id) ?? { title: meta.label, category: meta.id, entries: [] };
      b.entries.push(e);
      buckets.set(meta.id, b);
    }

    // Unknown sites: cluster by registrable domain when there are enough of them.
    const leftovers: Entry[] = [];
    if (options.groupUnknownBySite) {
      const bySite = new Map<string, Entry[]>();
      for (const e of unknown) {
        const d = registrableDomain(hostnameOf(e.tab.url)) || 'other';
        const l = bySite.get(d) ?? [];
        l.push(e);
        bySite.set(d, l);
      }
      for (const [domain, list] of bySite) {
        if (list.length >= Math.max(3, options.minGroupSize) && domain !== 'other') {
          buckets.set(`site:${domain}`, { title: siteName(domain), category: 'other', entries: list });
        } else leftovers.push(...list);
      }
    } else leftovers.push(...unknown);
    if (leftovers.length) buckets.set('other', { title: CATEGORIES.other.label, category: 'other', entries: leftovers });

    for (const [bucketKey, b] of buckets) {
      if (b.entries.length < options.minGroupSize) {
        for (const e of b.entries) left.push({ tabId: e.tab.id, reason: 'alone', classification: e.c });
        continue;
      }
      const reuse = groups.find((g) => g.windowId === windowId && g.title.trim() === b.title);
      const alreadyTidy = !!reuse && b.entries.every((e) => e.tab.groupId === reuse.id);
      planned.push({
        key: `${windowId}:${bucketKey}`,
        windowId,
        title: b.title,
        category: b.category,
        color: b.category === 'other' && bucketKey.startsWith('site:') ? siteColor(bucketKey) : CATEGORIES[b.category].chromeColor,
        tabs: b.entries.sort((x, y) => x.tab.index - y.tab.index).map((e) => ({ tabId: e.tab.id, classification: e.c })),
        reuseGroupId: reuse?.id,
        alreadyTidy,
      });
    }
  }

  const rank = (g: PlannedGroup) => {
    const i = CATEGORY_ORDER.indexOf(g.category);
    return g.title === CATEGORIES.other.label ? 999 : i === -1 ? 500 : i;
  };
  planned.sort((a, b) => a.windowId - b.windowId || rank(a) - rank(b) || b.tabs.length - a.tabs.length || a.title.localeCompare(b.title));

  const toMove = planned.filter((g) => !g.alreadyTidy).reduce((n, g) => n + g.tabs.length, 0);
  return { groups: planned, left, stats: { considered, toMove, groups: planned.length } };
}

const SITE_COLORS: ChromeGroupColor[] = ['cyan', 'purple', 'yellow', 'green', 'pink', 'orange', 'blue'];
function siteColor(key: string): ChromeGroupColor {
  let h = 0;
  for (let i = 0; i < key.length; i++) h = (h * 31 + key.charCodeAt(i)) >>> 0;
  return SITE_COLORS[h % SITE_COLORS.length]!;
}

/** Apply user edits from the preview: drop unchecked groups and excluded tabs. */
export function approvePlan(plan: OrganizationPlan, excludedGroups: Set<string>, excludedTabs: Set<number>): PlannedGroup[] {
  return plan.groups
    .filter((g) => !excludedGroups.has(g.key))
    .map((g) => ({ ...g, tabs: g.tabs.filter((t) => !excludedTabs.has(t.tabId)) }))
    .filter((g) => g.tabs.length >= 2 && !g.alreadyTidy);
}

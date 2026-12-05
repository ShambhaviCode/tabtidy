import type { TabInfo } from '@/types';
import { isNewTabUrl, normalizeUrl } from '@/utils/url';

export interface DuplicateCluster {
  key: string;
  /** The tab we suggest keeping. */
  keep: TabInfo;
  /** The other copies, suggested for closing (user reviews before anything closes). */
  others: TabInfo[];
}

/**
 * Pick the copy worth keeping: the one the user is looking at, then pinned,
 * then grouped, then most recently used, then leftmost.
 */
export function rankForKeeping(a: TabInfo, b: TabInfo): number {
  if (a.active !== b.active) return a.active ? -1 : 1;
  if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
  const ag = a.groupId !== -1;
  const bg = b.groupId !== -1;
  if (ag !== bg) return ag ? -1 : 1;
  const la = a.lastAccessed ?? 0;
  const lb = b.lastAccessed ?? 0;
  if (la !== lb) return lb - la;
  if (a.windowId !== b.windowId) return a.windowId - b.windowId;
  return a.index - b.index;
}

/**
 * Group tabs by normalized URL. New-tab pages are ignored (having several open
 * isn't a duplicate the user cares about). Incognito tabs are never compared
 * with regular ones.
 */
export function findDuplicates(tabs: TabInfo[]): DuplicateCluster[] {
  const buckets = new Map<string, TabInfo[]>();
  for (const tab of tabs) {
    if (isNewTabUrl(tab.url)) continue;
    const { key } = normalizeUrl(tab.url);
    if (!key) continue;
    const bucketKey = `${tab.incognito ? 'i' : 'n'}|${key}`;
    const list = buckets.get(bucketKey);
    if (list) list.push(tab);
    else buckets.set(bucketKey, [tab]);
  }
  const clusters: DuplicateCluster[] = [];
  for (const [bucketKey, list] of buckets) {
    if (list.length < 2) continue;
    const sorted = [...list].sort(rankForKeeping);
    clusters.push({ key: bucketKey.slice(2), keep: sorted[0]!, others: sorted.slice(1) });
  }
  // Biggest clusters first, then stable by key.
  return clusters.sort((a, b) => b.others.length - a.others.length || a.key.localeCompare(b.key));
}

export function duplicateCount(clusters: DuplicateCluster[]): number {
  return clusters.reduce((n, c) => n + c.others.length, 0);
}

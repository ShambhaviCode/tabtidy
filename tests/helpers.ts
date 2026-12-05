import type { TabInfo } from '@/types';

let id = 1;
export function tab(url: string, extra: Partial<TabInfo> = {}): TabInfo {
  const n = id++;
  return { id: n, windowId: 1, index: n, groupId: -1, url, title: url, pinned: false, active: false, incognito: false, lastAccessed: n, ...extra };
}

export function manyTabs(n: number, windowId = 1): TabInfo[] {
  const hosts = ['github.com', 'stackoverflow.com', 'www.youtube.com', 'docs.google.com', 'www.amazon.in', 'arxiv.org', 'medium.com', 'example.org', 'news.ycombinator.com', 'www.figma.com', 'unknown-a.dev', 'unknown-b.io'];
  const titles = ['Pull request review', 'How to fix TypeError', 'Lecture 3 tutorial', 'Quarterly roadmap', 'Laptop price deal', 'Paper abstract', 'An essay on tools', 'Home', 'Show HN', 'Design system', 'Dashboard', 'Settings'];
  return Array.from({ length: n }, (_, i) => {
    const h = hosts[i % hosts.length]!;
    return tab(`https://${h}/page/${i % 37}/${i}`, { id: 10_000 + i, index: i, windowId, title: `${titles[i % titles.length]} ${i}` });
  });
}

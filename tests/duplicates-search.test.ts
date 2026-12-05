import { describe, expect, it } from 'vitest';
import { duplicateCount, findDuplicates } from '@/features/duplicates/duplicates';
import { SearchIndex, segments, type SearchDoc } from '@/features/search/search';
import { manyTabs, tab } from './helpers';

describe('duplicate detection', () => {
  it('finds nothing in zero or one tab', () => {
    expect(findDuplicates([])).toEqual([]);
    expect(findDuplicates([tab('https://a.com')])).toEqual([]);
  });

  it('clusters normalized duplicates and keeps the best copy', () => {
    const a = tab('https://example.com/post?utm_source=tw', { lastAccessed: 1 });
    const b = tab('https://example.com/post/', { lastAccessed: 5 });
    const c = tab('https://example.com/post#comments', { active: true, lastAccessed: 2 });
    const d = tab('https://example.com/other');
    const clusters = findDuplicates([a, b, c, d]);
    expect(clusters).toHaveLength(1);
    expect(clusters[0]!.keep.id).toBe(c.id); // active wins
    expect(clusters[0]!.others.map((t) => t.id).sort()).toEqual([a.id, b.id].sort());
    expect(duplicateCount(clusters)).toBe(2);
  });

  it('does not merge distinct pages', () => {
    const clusters = findDuplicates([
      tab('https://www.youtube.com/watch?v=A'),
      tab('https://www.youtube.com/watch?v=B'),
      tab('https://example.com/list?page=1'),
      tab('https://example.com/list?page=2'),
    ]);
    expect(clusters).toHaveLength(0);
  });

  it('ignores new tab pages and keeps incognito separate', () => {
    expect(findDuplicates([tab('chrome://newtab/'), tab('chrome://newtab/')])).toHaveLength(0);
    expect(findDuplicates([tab('https://a.com/x'), tab('https://a.com/x', { incognito: true })])).toHaveLength(0);
  });

  it('prefers pinned, then grouped, then most recent', () => {
    const p = tab('https://a.com/1', { pinned: true, lastAccessed: 1 });
    const g = tab('https://a.com/1', { groupId: 5, lastAccessed: 2 });
    const r = tab('https://a.com/1', { lastAccessed: 9 });
    expect(findDuplicates([r, g, p])[0]!.keep.id).toBe(p.id);
    expect(findDuplicates([r, g])[0]!.keep.id).toBe(g.id);
  });

  it('scales to large collections', () => {
    const tabs = manyTabs(2000);
    const t0 = performance.now();
    findDuplicates(tabs);
    expect(performance.now() - t0).toBeLessThan(500);
  });
});

describe('search', () => {
  const docs: SearchDoc[] = [
    { id: '1', kind: 'tab', title: 'IndexedDB API - Web APIs | MDN', url: 'https://developer.mozilla.org/en-US/docs/Web/API/IndexedDB_API', host: 'developer.mozilla.org', ref: { tabId: 1 } },
    { id: '2', kind: 'tab', title: 'Pull Request #42 · capstone', url: 'https://github.com/me/capstone/pull/42', host: 'github.com', ref: { tabId: 2 } },
    { id: '3', kind: 'workspace', title: 'Capstone project', ref: { workspaceId: 'w' } },
    { id: '4', kind: 'session', title: 'Exam prep — networks', ref: { sessionId: 's' } },
    { id: '5', kind: 'tab', title: 'Home', url: 'https://news.ycombinator.com/', host: 'news.ycombinator.com', ref: { tabId: 5 } },
  ];
  const index = new SearchIndex();
  index.sync(docs);

  it('returns nothing for an empty query', () => {
    expect(index.search('   ')).toEqual([]);
  });

  it('matches titles, hosts, URLs, workspace and session names', () => {
    expect(index.search('indexeddb')[0]!.doc.id).toBe('1');
    expect(index.search('github')[0]!.doc.id).toBe('2');
    expect(index.search('ycombinator')[0]!.doc.id).toBe('5');
    expect(index.search('exam')[0]!.doc.id).toBe('4');
  });

  it('ranks word-start matches and workspaces above scattered matches', () => {
    const r = index.search('capstone');
    expect(r[0]!.doc.kind).toBe('workspace');
    expect(r.map((x) => x.doc.id)).toContain('2');
  });

  it('requires every term to match', () => {
    expect(index.search('pull 42').map((r) => r.doc.id)).toEqual(['2']);
    expect(index.search('pull zebra')).toEqual([]);
  });

  it('supports fuzzy in-order matching', () => {
    expect(index.search('idxdb').map((r) => r.doc.id)).toContain('1');
  });

  it('produces highlight ranges', () => {
    const r = index.search('mdn')[0]!;
    const hl = r.highlights.find((h) => h.field === 'title')!;
    const parts = segments(r.doc.title, hl.ranges);
    expect(parts.filter((p) => p.hit).map((p) => p.text.toLowerCase())).toEqual(['mdn']);
  });

  it('updates incrementally', () => {
    const idx = new SearchIndex();
    idx.sync(docs);
    idx.sync(docs.filter((d) => d.id !== '1'));
    expect(idx.size).toBe(4);
    expect(idx.search('indexeddb')).toEqual([]);
  });
});

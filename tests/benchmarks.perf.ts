// Performance benchmarks. Run with `npm run bench`.
// Numbers are wall-clock on the machine running them; see docs/PERFORMANCE.md.
import { describe, expect, it } from 'vitest';
import { writeFileSync } from 'node:fs';
import { SearchIndex, type SearchDoc } from '@/features/search/search';
import { classify } from '@/features/classification/engine';
import { buildPlan } from '@/features/organize/plan';
import { findDuplicates } from '@/features/duplicates/duplicates';
import { reduceEvents, stateFrom } from '@/features/tabs/tabState';
import type { TabInfo } from '@/types';
import { manyTabs } from './helpers';

function time(fn: () => void, runs = 20): { median: number; p95: number } {
  const xs: number[] = [];
  for (let i = 0; i < 3; i++) fn(); // warm-up
  for (let i = 0; i < runs; i++) {
    const t0 = performance.now();
    fn();
    xs.push(performance.now() - t0);
  }
  xs.sort((a, b) => a - b);
  return { median: +xs[Math.floor(xs.length / 2)]!.toFixed(2), p95: +xs[Math.floor(xs.length * 0.95)]!.toFixed(2) };
}

const results: Record<string, unknown> = {};

describe('benchmarks', () => {
  for (const n of [100, 1000, 5000]) {
    it(`search over ${n} documents`, () => {
      const docs: SearchDoc[] = manyTabs(n).map((t) => ({ id: String(t.id), kind: 'tab', title: t.title, url: t.url, host: new URL(t.url).hostname, recency: t.lastAccessed, ref: { tabId: t.id } }));
      const idx = new SearchIndex();
      const build = time(() => {
        const i = new SearchIndex();
        i.sync(docs);
      }, 5);
      idx.sync(docs);
      const queries = ['pull', 'lecture tut', 'stackoverflow', 'roadmap 12', 'dsgn', 'zzzz'];
      const q = time(() => queries.forEach((x) => idx.search(x)), 20);
      const perQuery = { median: +(q.median / queries.length).toFixed(3), p95: +(q.p95 / queries.length).toFixed(3) };
      results[`search_${n}`] = { buildMs: build, perQueryMs: perQuery };
      expect(perQuery.p95).toBeLessThan(100);
    });
  }

  it('classify 1000 tabs', () => {
    const tabs = manyTabs(1000);
    const r = time(() => tabs.forEach((t) => classify({ url: t.url, title: t.title })), 10);
    results.classify_1000 = r;
    expect(r.median).toBeLessThan(200);
  });

  it('plan 1000 tabs', () => {
    const tabs = manyTabs(1000);
    const r = time(() => buildPlan(tabs, [], (t) => classify({ url: t.url, title: t.title }), { windowIds: [1], minGroupSize: 3, respectExistingGroups: true, groupUnknownBySite: true }), 10);
    results.plan_1000 = r;
    expect(r.median).toBeLessThan(300);
  });

  it('find duplicates in 5000 tabs', () => {
    const tabs = manyTabs(5000);
    const r = time(() => findDuplicates(tabs), 10);
    results.duplicates_5000 = r;
    expect(r.median).toBeLessThan(300);
  });

  it('apply a 1-event batch to 1000-tab state', () => {
    const tabs = manyTabs(1000);
    const state = stateFrom(tabs, [], [{ id: 1, focused: true, type: 'normal', incognito: false }]);
    const ev = { type: 'tab-updated' as const, tab: { ...tabs[10]!, title: 'changed' } as TabInfo };
    const r = time(() => reduceEvents(state, [ev]), 50);
    results.reduce_1000 = r;
    expect(r.median).toBeLessThan(16);
  });

  it('report', () => {
    writeFileSync('docs/benchmark-results.json', JSON.stringify({ measuredAt: new Date().toISOString(), node: process.version, results }, null, 2));
  });
});

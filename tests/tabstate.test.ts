import { describe, expect, it } from 'vitest';
import { diffStates, orderedTabs, reduceEvents, stateFrom } from '@/features/tabs/tabState';
import { TabStore } from '@/features/tabs/tabStore';
import { createFakeBrowser } from '@/services/browser/fakeBrowser';
import type { BrowserEvent } from '@/services/browser/types';
import { tab } from './helpers';

const syncSchedule = (fn: () => void) => fn();

describe('tab state reducer', () => {
  const base = () =>
    stateFrom(
      [tab('https://a.com', { id: 1, index: 0 }), tab('https://b.com', { id: 2, index: 1 }), tab('https://c.com', { id: 3, index: 2, active: true })],
      [],
      [{ id: 1, focused: true, type: 'normal', incognito: false }],
    );

  it('creates, moves and removes tabs, re-deriving indexes', () => {
    let s = base();
    const evs: BrowserEvent[] = [
      { type: 'tab-created', tab: tab('https://d.com', { id: 4, index: 1 }) },
      { type: 'tab-moved', tabId: 3, windowId: 1, fromIndex: 3, toIndex: 0 },
      { type: 'tab-removed', tabId: 1, windowId: 1, windowClosing: false },
    ];
    const r = reduceEvents(s, evs);
    s = r.state;
    expect(orderedTabs(s).map((t) => [t.id, t.index])).toEqual([[3, 0], [4, 1], [2, 2]]);
    expect(r.needsReconcile).toBe(false);
  });

  it('does not mutate the previous state', () => {
    const s = base();
    reduceEvents(s, [{ type: 'tab-removed', tabId: 1, windowId: 1, windowClosing: false }]);
    expect(s.tabs.has(1)).toBe(true);
    expect(s.order.get(1)).toEqual([1, 2, 3]);
  });

  it('tracks activation and updates without losing derived index', () => {
    const s = reduceEvents(base(), [
      { type: 'tab-activated', tabId: 1, windowId: 1 },
      { type: 'tab-updated', tab: tab('https://a.com/new', { id: 1, index: 99, title: 'New', active: true }) },
    ]).state;
    const t1 = s.tabs.get(1)!;
    expect(t1.active).toBe(true);
    expect(t1.index).toBe(0);
    expect(t1.title).toBe('New');
    expect(s.tabs.get(3)!.active).toBe(false);
  });

  it('moves tabs across windows via detach/attach', () => {
    let s = reduceEvents(base(), [{ type: 'window-created', window: { id: 2, focused: false, type: 'normal', incognito: false } }]).state;
    s = reduceEvents(s, [
      { type: 'tab-detached', tabId: 2, windowId: 1, index: 1 },
      { type: 'tab-attached', tabId: 2, windowId: 2, index: 0 },
    ]).state;
    expect(s.order.get(1)).toEqual([1, 3]);
    expect(s.order.get(2)).toEqual([2]);
    expect(s.tabs.get(2)!.windowId).toBe(2);
  });

  it('requests reconciliation for unknown references', () => {
    const r = reduceEvents(base(), [{ type: 'tab-moved', tabId: 999, windowId: 1, fromIndex: 0, toIndex: 1 }]);
    expect(r.needsReconcile).toBe(true);
  });

  it('removes a closed window and its groups', () => {
    let s = reduceEvents(base(), [{ type: 'group-created', group: { id: 5, windowId: 1, title: 'X', color: 'blue', collapsed: false } }]).state;
    s = reduceEvents(s, [{ type: 'window-removed', windowId: 1 }]).state;
    expect(s.tabs.size).toBe(0);
    expect(s.groups.size).toBe(0);
  });

  it('diffStates counts real differences only', () => {
    const a = base();
    expect(diffStates(a, base())).toBe(0);
    const b = reduceEvents(a, [{ type: 'tab-removed', tabId: 2, windowId: 1, windowClosing: false }]).state;
    expect(diffStates(a, b)).toBeGreaterThan(0);
  });
});

describe('TabStore against a (fake) browser', () => {
  it('loads real state and follows events incrementally', async () => {
    const browser = createFakeBrowser([{ focused: true, tabs: [{ url: 'https://a.com' }, { url: 'https://b.com' }] }]);
    const store = new TabStore(browser, { schedule: syncSchedule, reconcileDelayMs: 1_000_000 });
    await store.start();
    expect(store.getSnapshot().tabs).toHaveLength(2);
    const v = store.getSnapshot().version;

    await browser.createTab({ url: 'https://c.com', windowId: 1 });
    const [first] = await browser.queryTabs();
    browser.userCloseTab(first!.id);
    const snap = store.getSnapshot();
    expect(snap.version).toBeGreaterThan(v);
    expect(snap.tabs.map((t) => t.url)).toEqual(['https://b.com', 'https://c.com']);
    expect(await store.reconcile()).toBe(0); // incremental state matches truth
    store.stop();
  });

  it('stays correct through grouping, which emits many moves', async () => {
    const browser = createFakeBrowser([{ focused: true, tabs: ['a', 'b', 'c', 'd', 'e'].map((x) => ({ url: `https://${x}.com` })) }]);
    const store = new TabStore(browser, { schedule: syncSchedule, reconcileDelayMs: 1_000_000 });
    await store.start();
    const tabs = await browser.queryTabs();
    await browser.groupTabs([tabs[4]!.id, tabs[0]!.id, tabs[2]!.id], {});
    expect(await store.reconcile()).toBe(0);
    store.stop();
  });

  it('reconciles drift when events were missed', async () => {
    const browser = createFakeBrowser([{ focused: true, tabs: [{ url: 'https://a.com' }] }], { emitEvents: false });
    const store = new TabStore(browser, { schedule: syncSchedule, reconcileDelayMs: 1_000_000 });
    await store.start();
    await browser.createTab({ url: 'https://b.com', windowId: 1 });
    expect(store.getSnapshot().tabs).toHaveLength(1);
    const diffs = await store.reconcile();
    expect(diffs).toBe(1);
    expect(store.getSnapshot().tabs).toHaveLength(2);
    store.stop();
  });

  it('handles 0 tabs and a 1000-tab browser', async () => {
    const empty = new TabStore(createFakeBrowser([]), { schedule: syncSchedule });
    await empty.start();
    expect(empty.getSnapshot().status).toBe('ready');
    expect(empty.getSnapshot().tabs).toEqual([]);
    empty.stop();

    const big = createFakeBrowser([0, 1, 2, 3].map(() => ({ tabs: Array.from({ length: 250 }, (_, i) => ({ url: `https://site${i % 40}.com/${i}` })) })));
    const store = new TabStore(big, { schedule: syncSchedule, reconcileDelayMs: 1_000_000 });
    await store.start();
    expect(store.getSnapshot().tabs).toHaveLength(1000);
    const t0 = performance.now();
    await big.createTab({ url: 'https://new.com', windowId: 2, index: 5 });
    expect(performance.now() - t0).toBeLessThan(100);
    expect(await store.reconcile()).toBe(0);
    store.stop();
  });

  it('reports a load error instead of hanging', async () => {
    const browser = createFakeBrowser([]);
    browser.queryTabs = async () => {
      throw new Error('Tabs API unavailable');
    };
    const store = new TabStore(browser, { schedule: syncSchedule });
    await store.start();
    expect(store.getSnapshot().status).toBe('error');
    expect(store.getSnapshot().error).toMatch(/unavailable/);
  });
});

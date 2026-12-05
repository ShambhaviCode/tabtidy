import { describe, expect, it } from 'vitest';
import { approvePlan, buildPlan, type PlanOptions } from '@/features/organize/plan';
import { classify } from '@/features/classification/engine';
import type { GroupInfo, TabInfo } from '@/types';
import { manyTabs, tab } from './helpers';

const opts = (o: Partial<PlanOptions> = {}): PlanOptions => ({ windowIds: [1], minGroupSize: 2, respectExistingGroups: true, groupUnknownBySite: true, ...o });
const cls = (t: TabInfo) => classify({ url: t.url, title: t.title });

describe('organization plan', () => {
  it('handles zero tabs', () => {
    const p = buildPlan([], [], cls, opts());
    expect(p.groups).toEqual([]);
    expect(p.stats.considered).toBe(0);
  });

  it('leaves a single tab alone', () => {
    const p = buildPlan([tab('https://github.com/a')], [], cls, opts());
    expect(p.groups).toHaveLength(0);
    expect(p.left[0]!.reason).toBe('alone');
  });

  it('groups ten mixed tabs by category', () => {
    const tabs = [
      tab('https://github.com/a'), tab('https://stackoverflow.com/q/1'), tab('https://developer.mozilla.org/x'),
      tab('https://www.amazon.in/dp/1'), tab('https://www.flipkart.com/p/itm1'),
      tab('https://docs.google.com/d/1'), tab('https://www.notion.so/x'),
      tab('https://www.netflix.com/browse'),
      tab('chrome://newtab/'),
      tab('https://mail.google.com/', { pinned: true }),
    ];
    const p = buildPlan(tabs, [], cls, opts());
    const titles = p.groups.map((g) => g.title);
    expect(titles).toEqual(['Work', 'Development', 'Shopping']);
    expect(p.groups.find((g) => g.title === 'Development')!.tabs).toHaveLength(3);
    const reasons = Object.fromEntries(p.left.map((l) => [l.tabId, l.reason]));
    expect(reasons[tabs[9]!.id]).toBe('pinned');
    expect(reasons[tabs[8]!.id]).toBe('new-tab');
    expect(reasons[tabs[7]!.id]).toBe('alone');
  });

  it('respects groups the user made, reuses groups TabTidy made', () => {
    const groups: GroupInfo[] = [
      { id: 7, windowId: 1, title: 'Wedding', color: 'pink', collapsed: false },
      { id: 8, windowId: 1, title: 'Development', color: 'blue', collapsed: false },
    ];
    const tabs = [
      tab('https://github.com/a', { groupId: 7 }),
      tab('https://github.com/b', { groupId: 8 }),
      tab('https://github.com/c'),
    ];
    const p = buildPlan(tabs, groups, cls, opts());
    expect(p.left.find((l) => l.tabId === tabs[0]!.id)?.reason).toBe('own-group');
    const dev = p.groups.find((g) => g.title === 'Development')!;
    expect(dev.reuseGroupId).toBe(8);
    expect(dev.alreadyTidy).toBe(false);
  });

  it('treats owned site-named groups as ours', () => {
    const groups: GroupInfo[] = [{ id: 9, windowId: 1, title: 'Acme', color: 'cyan', collapsed: false }];
    const t = tab('https://acme.example/x', { groupId: 9 });
    const p = buildPlan([t], groups, cls, opts({ ownedGroupIds: new Set([9]) }));
    expect(p.left.find((l) => l.tabId === t.id)?.reason).not.toBe('own-group');
  });

  it('collects unknown sites with 3+ tabs into a site group', () => {
    const tabs = [tab('https://acmecorp.io/a'), tab('https://acmecorp.io/b'), tab('https://acmecorp.io/c'), tab('https://zz-unknown.example/1'), tab('https://yy-unknown.example/2')];
    const p = buildPlan(tabs, [], cls, opts());
    expect(p.groups.map((g) => g.title)).toEqual(['Acmecorp', 'Other']);
  });

  it('only organizes the chosen windows', () => {
    const tabs = [tab('https://github.com/a', { windowId: 2 }), tab('https://github.com/b', { windowId: 2 })];
    expect(buildPlan(tabs, [], cls, opts()).groups).toHaveLength(0);
    expect(buildPlan(tabs, [], cls, opts({ windowIds: [1, 2] })).groups).toHaveLength(1);
  });

  it('never plans incognito tabs', () => {
    const tabs = [tab('https://github.com/a', { incognito: true }), tab('https://github.com/b', { incognito: true })];
    const p = buildPlan(tabs, [], cls, opts());
    expect(p.groups).toHaveLength(0);
  });

  it('approval drops unchecked groups and excluded tabs', () => {
    const tabs = [tab('https://github.com/a'), tab('https://github.com/b'), tab('https://github.com/c'), tab('https://www.amazon.in/dp/1'), tab('https://www.amazon.in/dp/2')];
    const p = buildPlan(tabs, [], cls, opts());
    const shopping = p.groups.find((g) => g.title === 'Shopping')!;
    const approved = approvePlan(p, new Set([shopping.key]), new Set([tabs[0]!.id]));
    expect(approved).toHaveLength(1);
    expect(approved[0]!.tabs.map((t) => t.tabId)).toEqual([tabs[1]!.id, tabs[2]!.id]);
    // excluding down to one tab drops the group
    expect(approvePlan(p, new Set([shopping.key]), new Set([tabs[0]!.id, tabs[1]!.id]))).toHaveLength(0);
  });

  it('plans 100 and 1000 tabs quickly', () => {
    for (const n of [100, 1000]) {
      const tabs = manyTabs(n);
      const t0 = performance.now();
      const p = buildPlan(tabs, [], cls, opts());
      const ms = performance.now() - t0;
      expect(p.stats.considered).toBe(n);
      expect(ms).toBeLessThan(1000);
    }
  });
});

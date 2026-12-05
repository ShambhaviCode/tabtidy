import { beforeEach, describe, expect, it } from 'vitest';
import { createFakeBrowser, type FakeBrowser, type FakeWindowSeed } from '@/services/browser/fakeBrowser';
import { createMemoryStore } from '@/services/persistence/storage';
import { Repository } from '@/services/persistence/repository';
import { Operations } from '@/services/ops/operations';
import { approvePlan } from '@/features/organize/plan';
import { normalizeUrl } from '@/utils/url';

async function setup(seed: FakeWindowSeed[]) {
  const browser = createFakeBrowser(seed);
  const store = createMemoryStore();
  const repo = new Repository(store);
  await repo.init();
  await repo.updateSettings({ minGroupSize: 2 });
  const ops = new Operations(browser, repo);
  return { browser, store, repo, ops };
}

const urls = async (b: FakeBrowser, windowId?: number) => (await b.queryTabs()).filter((t) => windowId === undefined || t.windowId === windowId).map((t) => t.url);

const MIXED: FakeWindowSeed[] = [
  {
    focused: true,
    tabs: [
      { url: 'https://mail.google.com/', pinned: true },
      { url: 'https://github.com/a/b/pull/1', title: 'PR' },
      { url: 'https://www.amazon.in/dp/1', title: 'Laptop' },
      { url: 'https://stackoverflow.com/q/1', title: 'Q' },
      { url: 'https://www.flipkart.com/p/itm2', title: 'Phone' },
      { url: 'https://docs.google.com/document/d/1', title: 'Doc' },
      { url: 'https://developer.mozilla.org/x', title: 'MDN' },
      { url: 'https://www.notion.so/x', title: 'Notes' },
      { url: 'https://wedding.example/a', title: 'Venue', group: 'Wedding' },
      { url: 'https://wedding.example/b', title: 'Caterer', group: 'Wedding' },
    ],
    groups: [{ title: 'Wedding', color: 'pink' }],
  },
];

describe('organize: apply and undo', () => {
  it('groups approved tabs, never closes anything, and can be undone', async () => {
    const { browser, ops, repo } = await setup(MIXED);
    const before = await browser.queryTabs();
    const beforeGroups = await browser.queryGroups();

    const plan = await ops.plan('current-window');
    expect(plan.groups.map((g) => g.title)).toEqual(['Work', 'Development', 'Shopping']);
    const report = await ops.applyPlan(approvePlan(plan, new Set(), new Set()));
    expect(report.groupsCreated).toBe(3);
    expect(report.tabsMoved).toBe(7);
    expect(report.failed).toEqual([]);

    const after = await browser.queryTabs();
    expect(after).toHaveLength(before.length); // nothing closed
    const groups = await browser.queryGroups();
    const dev = groups.find((g) => g.title === 'Development')!;
    expect(dev.color).toBe('blue');
    expect(after.filter((t) => t.groupId === dev.id).map((t) => t.url).sort()).toEqual(['https://developer.mozilla.org/x', 'https://github.com/a/b/pull/1', 'https://stackoverflow.com/q/1']);
    // user's own group untouched; pinned tab still pinned and ungrouped
    expect(groups.find((g) => g.title === 'Wedding')).toBeTruthy();
    expect(after.find((t) => t.url === 'https://mail.google.com/')).toMatchObject({ pinned: true, groupId: -1 });
    // groups are contiguous in the strip
    for (const g of groups) {
      const idx = after.filter((t) => t.groupId === g.id).map((t) => t.index);
      expect(Math.max(...idx) - Math.min(...idx) + 1).toBe(idx.length);
    }

    // Re-planning reuses our groups instead of nesting/duplicating.
    const again = await ops.plan('current-window');
    expect(again.groups.every((g) => g.alreadyTidy)).toBe(true);

    // Undo restores exact order and grouping.
    const undo = await ops.undo(report.undoId!);
    expect(undo.missingTabs).toBe(0);
    const restored = await browser.queryTabs();
    expect(restored.map((t) => t.url)).toEqual(before.map((t) => t.url));
    const restoredGroups = await browser.queryGroups();
    expect(restoredGroups.map((g) => g.title)).toEqual(beforeGroups.map((g) => g.title));
    const wedding = restoredGroups.find((g) => g.title === 'Wedding')!;
    expect(restored.filter((t) => t.groupId === wedding.id)).toHaveLength(2);
    expect(await repo.undoRecords()).toHaveLength(0);
    await expect(ops.undo(report.undoId!)).rejects.toThrow(/no longer/);
  });

  it('skips tabs closed between preview and apply and reports them', async () => {
    const { browser, ops } = await setup(MIXED);
    const plan = await ops.plan();
    const dev = plan.groups.find((g) => g.title === 'Development')!;
    browser.userCloseTab(dev.tabs[0]!.tabId);
    const report = await ops.applyPlan(approvePlan(plan, new Set(), new Set()));
    expect(report.failed).toEqual([{ tabId: dev.tabs[0]!.tabId, reason: 'Tab was closed' }]);
    expect(report.tabsMoved).toBe(6);
  });

  it('undo survives tabs closed afterwards', async () => {
    const { browser, ops } = await setup(MIXED);
    const report = await ops.applyPlan(approvePlan(await ops.plan(), new Set(), new Set()));
    const someTab = (await browser.queryTabs()).find((t) => t.url.includes('flipkart'))!;
    browser.userCloseTab(someTab.id);
    const r = await ops.undo(report.undoId!);
    expect(r.missingTabs).toBe(1);
    expect(r.restoredTabs).toBeGreaterThan(0);
  });

  it('organizes multiple windows when asked', async () => {
    const { browser, ops } = await setup([
      { focused: true, tabs: [{ url: 'https://github.com/1' }, { url: 'https://github.com/2' }] },
      { tabs: [{ url: 'https://www.amazon.in/dp/1' }, { url: 'https://www.amazon.in/dp/2' }] },
    ]);
    const report = await ops.applyPlan(approvePlan(await ops.plan('all-windows'), new Set(), new Set()));
    expect(report.groupsCreated).toBe(2);
    const groups = await browser.queryGroups();
    expect(new Set(groups.map((g) => g.windowId)).size).toBe(2);
  });
});

describe('sessions: save and idempotent restore', () => {
  let env: Awaited<ReturnType<typeof setup>>;
  beforeEach(async () => {
    env = await setup([
      {
        focused: true,
        tabs: [
          { url: 'https://mail.google.com/', pinned: true },
          { url: 'https://github.com/a', group: 'Dev' },
          { url: 'https://github.com/b', group: 'Dev' },
          { url: 'chrome://newtab/' },
          { url: 'https://example.com/read' },
        ],
        groups: [{ title: 'Dev', color: 'blue' }],
      },
      { tabs: [{ url: 'https://netflix.com/' }] },
    ]);
  });

  it('captures windows, groups and pins, skipping new-tab pages', async () => {
    const s = await env.ops.saveSession('My day', 'all-windows');
    expect(s.windows).toHaveLength(2);
    expect(s.windows[0]!.tabs).toHaveLength(4);
    expect(s.windows[0]!.tabs[0]).toMatchObject({ url: 'https://mail.google.com/', pinned: true });
    expect(s.windows[0]!.groups[0]).toMatchObject({ title: 'Dev', color: 'blue' });
    expect(s.name).toBe('My day');
  });

  it('restores into new windows with pins and groups, and twice does not duplicate', async () => {
    const s = await env.ops.saveSession('My day');
    // close everything but one tab
    const all = await env.browser.queryTabs();
    for (const t of all.slice(1)) env.browser.userCloseTab(t.id);
    // skipAlreadyOpen on (default): the open mail tab is skipped
    const r1 = await env.ops.restoreSession(s.id);
    expect(r1.failed).toEqual([]);
    expect(r1.skippedAlreadyOpen).toBe(1);
    expect(r1.opened).toBe(4);
    const r2 = await env.ops.restoreSession(s.id);
    expect(r2.opened).toBe(0); // idempotent: everything already open

    const tabs = await env.browser.queryTabs();
    const counts = new Map<string, number>();
    for (const t of tabs) counts.set(normalizeUrl(t.url).key, (counts.get(normalizeUrl(t.url).key) ?? 0) + 1);
    expect([...counts.values()].every((n) => n === 1)).toBe(true);
    const groups = await env.browser.queryGroups();
    const dev = groups.find((g) => g.title === 'Dev')!;
    expect(tabs.filter((t) => t.groupId === dev.id)).toHaveLength(2);
  });

  it('reports inaccessible URLs honestly while restoring the rest', async () => {
    const now = Date.now();
    await env.repo.addSession({
      id: 'x', name: 'Odd', source: 'manual', createdAt: now, updatedAt: now,
      windows: [{ groups: [], tabs: [
        { url: 'https://ok.example/1', title: 'ok', pinned: false },
        { url: 'javascript:alert(1)', title: 'bad', pinned: false },
        { url: 'file:///home/me/notes.txt', title: 'file', pinned: false },
        { url: 'https://blocked.example/', title: 'blocked', pinned: false },
        { url: 'https://ok.example/2', title: 'ok2', pinned: true },
      ] }],
    });
    env.browser.setCreateFailure((u) => (u.includes('blocked') ? 'Blocked by policy' : null));
    const r = await env.ops.restoreSession('x');
    expect(r.opened).toBe(2);
    expect(r.failed.map((f) => f.title).sort()).toEqual(['bad', 'blocked', 'file']);
    expect(r.failed.find((f) => f.title === 'blocked')!.reason).toBe('Blocked by policy');
    const created = (await env.browser.queryTabs()).filter((t) => t.windowId === r.windowIds[0]);
    expect(created.find((t) => t.url === 'https://ok.example/2')!.pinned).toBe(true);
  });

  it('resumes an interrupted restore without duplicating tabs', async () => {
    const now = Date.now();
    const many = Array.from({ length: 12 }, (_, i) => ({ url: `https://site.example/${i}`, title: `t${i}`, pinned: false }));
    await env.repo.addSession({ id: 'big', name: 'Big', source: 'manual', createdAt: now, updatedAt: now, windows: [{ groups: [], tabs: many }] });

    env.browser.interruptAfterCreates(4); // window + 4 tabs, then "the worker dies"
    await expect(env.ops.restoreSession('big')).rejects.toThrow(/interruption/);
    const journal = await env.repo.journal();
    expect(journal?.status).toBe('running');
    const midway = (await urls(env.browser)).filter((u) => u.includes('site.example'));
    expect(midway).toHaveLength(5);

    env.browser.interruptAfterCreates(null);
    const resumed = await env.ops.resumeInterruptedRestore();
    expect(resumed?.resumed).toBe(true);
    expect(resumed?.opened).toBe(7);
    const final = (await urls(env.browser)).filter((u) => u.includes('site.example'));
    expect(final.sort()).toEqual(many.map((m) => m.url).sort());
    expect(await env.repo.journal()).toBeUndefined();
  });

  it('ignores stale journals', async () => {
    await env.repo.writeJournal({ opId: 'o', kind: 'session', sourceId: 'gone', startedAt: 0, status: 'running', windowMap: {}, opened: {}, options: { newWindow: true, skipAlreadyOpen: true } });
    expect(await env.ops.resumeInterruptedRestore()).toBeNull();
    expect(await env.repo.journal()).toBeUndefined();
  });

  it('never saves private windows', async () => {
    const e = await setup([{ focused: true, tabs: [{ url: 'https://secret.example', incognito: true }] }, { tabs: [{ url: 'https://public.example' }] }]);
    const s = await e.ops.saveSession('x');
    expect(s.windows.flatMap((w) => w.tabs).map((t) => t.url)).toEqual(['https://public.example']);
  });

  it('refuses to save zero tabs', async () => {
    const e = await setup([{ focused: true, tabs: [{ url: 'chrome://newtab/' }] }]);
    await expect(e.ops.saveSession('x')).rejects.toThrow(/no tabs/);
  });

  it('preserves the last snapshot after a browser restart', async () => {
    await env.ops.writeAutoSnapshot();
    // still open (extension reload, or Chrome restored tabs): nothing to keep
    expect(await env.ops.preserveSnapshotAfterRestart()).toBeNull();
    // "restart": the windows are gone
    for (const w of await env.browser.queryWindows()) env.browser.userCloseWindow(w.id);
    const s = await env.ops.preserveSnapshotAfterRestart();
    expect(s?.source).toBe('before-restart');
    expect((await env.repo.sessions())[0]!.windows.flatMap((w) => w.tabs).length).toBe(5);
    // calling again (worker restarted) doesn't duplicate it
    expect(await env.ops.preserveSnapshotAfterRestart()).toBeNull();
  });

  it('keeps only the latest automatic snapshots', async () => {
    let clock = 1_000;
    const ops = new Operations(env.browser, env.repo, () => (clock += 1000));
    for (let i = 0; i < 15; i++) {
      await env.repo.kv.set({ 'tt.autosnapshot': { at: clock++, windows: [{ groups: [], tabs: [{ url: `https://gone.example/${i}`, title: 'x', pinned: false }] }] } });
      await ops.preserveSnapshotAfterRestart();
    }
    await env.ops.saveSession('manual one');
    const sessions = await env.repo.sessions();
    expect(sessions.filter((s) => s.source === 'before-restart')).toHaveLength(10);
    expect(sessions.filter((s) => s.source === 'manual')).toHaveLength(1);
  });
});

describe('workspaces', () => {
  it('creates from a window, switches by focusing, reopens when closed', async () => {
    const { browser, ops, repo } = await setup([
      { focused: true, tabs: [{ url: 'https://github.com/a' }, { url: 'https://linear.app/x' }] },
      { tabs: [{ url: 'https://netflix.com/' }] },
    ]);
    const ws = await ops.createWorkspaceFromWindow('  Capstone\u0007  project ');
    expect(ws.name).toBe('Capstone project');
    expect(ws.tabs).toHaveLength(2);

    // already open -> focus, no new tabs
    const r1 = await ops.openWorkspace(ws.id);
    expect(r1.focusedExisting).toBe(true);
    expect((await browser.queryTabs()).length).toBe(3);

    // close its window -> reopen in a new one
    browser.userCloseWindow(1);
    const r2 = await ops.openWorkspace(ws.id);
    expect(r2.focusedExisting).toBe(false);
    expect(r2.opened).toBe(2);
    expect((await repo.openWorkspaces())[ws.id]).toBe(r2.windowIds[0]);

    // add tabs dedupes
    const ws2 = await ops.addTabsToWorkspace(ws.id, [{ url: 'https://github.com/a/', title: 'dup', pinned: false }, { url: 'https://new.example', title: 'n', pinned: false }]);
    expect(ws2.tabs).toHaveLength(3);
  });

  it('reorders and deletes', async () => {
    const { ops, repo } = await setup([{ focused: true, tabs: [{ url: 'https://a.example' }] }]);
    const a = await ops.createEmptyWorkspace('A');
    const b = await ops.createEmptyWorkspace('B');
    const c = await ops.createEmptyWorkspace('C');
    await repo.saveWorkspaces([c, a, b]);
    expect((await repo.workspaces()).map((w) => w.name)).toEqual(['C', 'A', 'B']);
    await repo.deleteWorkspace(a.id);
    expect((await repo.workspaces()).map((w) => [w.name, w.order])).toEqual([['C', 0], ['B', 1]]);
  });

  it('refuses to open an empty workspace with a clear message', async () => {
    const { ops } = await setup([{ focused: true, tabs: [{ url: 'https://a.example' }] }]);
    const w = await ops.createEmptyWorkspace('Empty');
    await expect(ops.openWorkspace(w.id)).rejects.toThrow(/no tabs/);
  });
});

describe('closing duplicates', () => {
  it('only closes tabs that still exist', async () => {
    const { browser, ops } = await setup([{ focused: true, tabs: [{ url: 'https://a.example' }, { url: 'https://a.example/' }, { url: 'https://b.example' }] }]);
    const tabs = await browser.queryTabs();
    const r = await ops.closeTabs([tabs[1]!.id, 424242]);
    expect(r).toEqual({ closed: 1, failed: 1 });
    expect(await urls(browser)).toEqual(['https://a.example', 'https://b.example']);
    // closed tabs are recoverable from Recently closed
    const recent = await browser.getRecentlyClosed();
    expect(recent[0]!.url).toBe('https://a.example/');
  });
});

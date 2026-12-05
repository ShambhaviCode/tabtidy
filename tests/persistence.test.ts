import { describe, expect, it } from 'vitest';
import { createMemoryStore } from '@/services/persistence/storage';
import { Repository } from '@/services/persistence/repository';
import { CURRENT_SCHEMA_VERSION, runMigrations } from '@/services/persistence/migrations';
import { DEFAULT_SETTINGS } from '@/types';

describe('migrations', () => {
  it('initializes an empty store at the current version', async () => {
    const store = createMemoryStore();
    const r = await runMigrations(store);
    expect(r).toEqual({ from: 0, to: CURRENT_SCHEMA_VERSION });
    expect(await store.get('tt.schemaVersion')).toBe(CURRENT_SCHEMA_VERSION);
  });

  it('migrates the legacy single-blob layout', async () => {
    const store = createMemoryStore({
      tabtidy: {
        workspaces: [{ name: 'Old', tabs: [{ url: 'https://a.com' }] }, { id: 'keep', name: 'Second', tabs: [] }],
        sessions: [{ name: 'S', tabs: [{ url: 'https://b.com', pinned: true }] }],
        settings: { theme: 'dark' },
      },
    });
    const repo = new Repository(store);
    await repo.init();
    const ws = await repo.workspaces();
    expect(ws.map((w) => [w.name, w.order, w.accent])).toEqual([['Old', 0, 'coral'], ['Second', 1, 'cobalt']]);
    expect(ws[0]!.groups).toEqual([]);
    const sessions = await repo.sessions();
    expect(sessions[0]!.windows[0]!.tabs[0]).toMatchObject({ url: 'https://b.com', pinned: true });
    expect((await repo.settings()).theme).toBe('dark');
    expect(await store.get('tabtidy')).toBeUndefined();
  });

  it('is idempotent and resumable', async () => {
    const store = createMemoryStore({ 'tt.schemaVersion': 1, 'tt.workspaces': [{ id: 'a', name: 'A', tabs: [] }] });
    await runMigrations(store);
    await runMigrations(store);
    const list = (await store.get<{ order: number }[]>('tt.workspaces'))!;
    expect(list[0]!.order).toBe(0);
    expect(await store.get('tt.schemaVersion')).toBe(2);
  });

  it('never touches data from a newer version', async () => {
    const store = createMemoryStore({ 'tt.schemaVersion': 99, 'tt.workspaces': [{ id: 'x', future: true }] });
    const r = await runMigrations(store);
    expect(r).toEqual({ from: 99, to: 99 });
    expect(await store.get('tt.workspaces')).toEqual([{ id: 'x', future: true }]);
  });
});

describe('repository', () => {
  it('returns defaults and merges partial settings', async () => {
    const repo = new Repository(createMemoryStore({ 'tt.settings': { theme: 'dark' } }));
    const s = await repo.settings();
    expect(s).toEqual({ ...DEFAULT_SETTINGS, theme: 'dark' });
  });

  it('surfaces storage failures instead of hiding them', async () => {
    const store = createMemoryStore();
    const repo = new Repository(store);
    store.failNextSet();
    await expect(repo.updateSettings({ theme: 'light' })).rejects.toThrow(/quota/);
  });

  it('keeps the undo stack bounded', async () => {
    const repo = new Repository(createMemoryStore());
    for (let i = 0; i < 9; i++) await repo.pushUndo({ id: `u${i}`, kind: 'organize', createdAt: i, summary: '', tabs: [], priorGroups: [], createdGroupIds: [] });
    expect((await repo.undoRecords()).map((u) => u.id)).toEqual(['u8', 'u7', 'u6', 'u5', 'u4']);
  });

  it('exports without browsing state internals', async () => {
    const repo = new Repository(createMemoryStore());
    await repo.init();
    await repo.pushUndo({ id: 'u', kind: 'organize', createdAt: 0, summary: '', tabs: [], priorGroups: [], createdGroupIds: [] });
    const out = await repo.exportAll();
    expect(Object.keys(out.data as object)).not.toContain('tt.undo');
  });
});

import type {
  AccentId,
  CategoryId,
  Classification,
  GroupInfo,
  OrganizeReport,
  RestoreFailure,
  RestoreReport,
  SavedGroup,
  SavedTab,
  SavedWindow,
  Session,
  SessionSource,
  TabInfo,
  UndoRecord,
  UndoReport,
  UserRule,
  Workspace,
} from '@/types';
import { NO_GROUP } from '@/types';
import type { BrowserApi } from '@/services/browser/types';
import type { Repository, RestoreJournal } from '@/services/persistence/repository';
import { LIMITS } from '@/services/persistence/repository';
import { classify } from '@/features/classification/engine';
import { buildPlan, type OrganizationPlan, type PlannedGroup } from '@/features/organize/plan';
import { checkOpenable, isNewTabUrl, normalizeUrl } from '@/utils/url';
import { sanitizeName, uid } from '@/utils/id';
import { canCreateWorkspace } from '@/services/entitlements';

const ACCENTS: AccentId[] = ['coral', 'cobalt', 'lavender', 'mint', 'butter', 'ink'];

function isFatal(err: unknown): boolean {
  return !!err && typeof err === 'object' && (err as { fatal?: boolean }).fatal === true;
}

function message(err: unknown): string {
  if (err instanceof Error) return err.message;
  return String(err);
}

export type Classifier = (tab: TabInfo) => Classification;

/** Dominant category across a list of saved tabs (ignores "other"). */
export function dominantCategory(tabs: SavedTab[], rules: UserRule[] = []): CategoryId {
  const counts = new Map<CategoryId, number>();
  for (const t of tabs) {
    const c = classify({ url: t.url, title: t.title }, rules).category;
    if (c !== 'other') counts.set(c, (counts.get(c) ?? 0) + 1);
  }
  let best: CategoryId = 'other';
  let n = 0;
  for (const [c, k] of counts) if (k > n) [best, n] = [c, k];
  return best;
}

/**
 * All state-changing work lives here, independent of UI. The background
 * service worker runs these for the extension (so closing the popup can't
 * interrupt them); the demo runs them in-page against the fake browser.
 */
export class Operations {
  constructor(
    private browser: BrowserApi,
    private repo: Repository,
    private now: () => number = () => Date.now(),
  ) {}

  // ---------------- classification ----------------

  async makeClassifier(): Promise<Classifier> {
    const [rules, groups, workspaces] = await Promise.all([this.repo.rules(), this.browser.queryGroups(), this.repo.workspaces()]);
    const groupTitle = new Map(groups.map((g) => [g.id, g.title]));
    const wsCategory = new Map<string, CategoryId>();
    for (const ws of workspaces) {
      const cat = dominantCategory(ws.tabs, rules);
      for (const t of ws.tabs) wsCategory.set(normalizeUrl(t.url).key, cat);
    }
    return (tab) =>
      classify(
        {
          url: tab.url,
          title: tab.title,
          browserGroupTitle: tab.groupId !== NO_GROUP ? groupTitle.get(tab.groupId) : undefined,
          workspaceCategory: wsCategory.get(normalizeUrl(tab.url).key),
        },
        rules,
      );
  }

  // ---------------- organize ----------------

  async plan(scope: 'current-window' | 'all-windows' = 'current-window', windowId?: number): Promise<OrganizationPlan> {
    const [tabs, groups, settings, owned, windows] = await Promise.all([
      this.browser.queryTabs(),
      this.browser.queryGroups(),
      this.repo.settings(),
      this.repo.ownedGroups(),
      this.browser.queryWindows(),
    ]);
    const windowIds = scope === 'all-windows' ? windows.filter((w) => !w.incognito).map((w) => w.id) : [windowId ?? (await this.browser.getCurrentWindowId())];
    const classifier = await this.makeClassifier();
    return buildPlan(tabs, groups, classifier, {
      windowIds,
      minGroupSize: settings.minGroupSize,
      respectExistingGroups: settings.respectExistingGroups,
      groupUnknownBySite: settings.groupUnknownBySite,
      ownedGroupIds: new Set(owned),
    });
  }

  /**
   * Apply approved groups. Never closes tabs. Records an undo snapshot first,
   * then groups tab-by-group, verifying each tab still exists in the expected
   * window. Per-group failures are reported, not fatal.
   */
  async applyPlan(planned: PlannedGroup[], opts: { collapse?: boolean } = {}): Promise<OrganizeReport> {
    const report: OrganizeReport = { groupsCreated: 0, groupsReused: 0, tabsMoved: 0, failed: [], undoId: null };
    if (!planned.length) return report;

    const [tabs, groups] = await Promise.all([this.browser.queryTabs(), this.browser.queryGroups()]);
    const tabById = new Map(tabs.map((t) => [t.id, t]));
    const groupIds = new Set(groups.map((g) => g.id));
    const windowsTouched = new Set(planned.map((g) => g.windowId));

    const undo: UndoRecord = {
      id: uid('undo'),
      kind: 'organize',
      createdAt: this.now(),
      summary: '',
      tabs: tabs.filter((t) => windowsTouched.has(t.windowId)).map((t) => ({ tabId: t.id, windowId: t.windowId, index: t.index, groupId: t.groupId })),
      priorGroups: groups.filter((g) => windowsTouched.has(g.windowId)),
      createdGroupIds: [],
    };
    // Persist the undo point *before* changing anything.
    await this.repo.pushUndo(undo);

    for (const g of planned) {
      const valid: number[] = [];
      for (const pt of g.tabs) {
        const t = tabById.get(pt.tabId);
        if (!t) report.failed.push({ tabId: pt.tabId, reason: 'Tab was closed' });
        else if (t.windowId !== g.windowId) report.failed.push({ tabId: pt.tabId, reason: 'Tab moved to another window' });
        else if (t.pinned) report.failed.push({ tabId: pt.tabId, reason: 'Tab is pinned' });
        else valid.push(t.id);
      }
      if (valid.length < 2 && !(g.reuseGroupId !== undefined && groupIds.has(g.reuseGroupId) && valid.length)) continue;
      try {
        const reuse = g.reuseGroupId !== undefined && groupIds.has(g.reuseGroupId);
        const gid = await this.browser.groupTabs(valid, reuse ? { groupId: g.reuseGroupId } : { windowId: g.windowId });
        if (reuse) {
          report.groupsReused++;
          if (opts.collapse) await this.browser.updateGroup(gid, { collapsed: true });
        } else {
          report.groupsCreated++;
          undo.createdGroupIds.push(gid);
          await this.browser.updateGroup(gid, { title: g.title, color: g.color, collapsed: !!opts.collapse });
        }
        report.tabsMoved += valid.length;
      } catch (err) {
        for (const id of valid) report.failed.push({ tabId: id, reason: message(err) });
      }
    }

    undo.summary = `Grouped ${report.tabsMoved} tabs into ${report.groupsCreated + report.groupsReused} groups`;
    await this.repo.takeUndo(undo.id);
    if (report.tabsMoved > 0) {
      await this.repo.pushUndo(undo);
      await this.repo.addOwnedGroups(undo.createdGroupIds);
      report.undoId = undo.id;
    }
    return report;
  }

  /** Put tabs back where they were before an organize. Best effort, honest report. */
  async undo(undoId: string): Promise<UndoReport> {
    const record = await this.repo.takeUndo(undoId);
    if (!record) throw new Error('This change can no longer be undone');
    const tabs = await this.browser.queryTabs();
    const live = new Map(tabs.map((t) => [t.id, t]));
    const report: UndoReport = { restoredTabs: 0, missingTabs: 0, failed: 0 };

    const present = record.tabs.filter((s) => {
      const t = live.get(s.tabId);
      if (!t || t.windowId !== s.windowId) {
        report.missingTabs++;
        return false;
      }
      return true;
    });

    // 1. Release tabs that are now in a different group than before.
    const toRelease = present.filter((s) => {
      const g = live.get(s.tabId)!.groupId;
      return g !== NO_GROUP && g !== s.groupId;
    }).map((s) => s.tabId);
    try {
      await this.browser.ungroupTabs(toRelease);
    } catch {
      report.failed += toRelease.length;
    }

    // 2. Restore order, left to right per window.
    const ordered = [...present].sort((a, b) => a.windowId - b.windowId || a.index - b.index);
    for (const s of ordered) {
      try {
        await this.browser.moveTab(s.tabId, { index: s.index });
      } catch {
        report.failed++;
      }
    }

    // 3. Re-form the groups that existed before, for tabs not already back in them.
    const [nowTabs, nowGroups] = await Promise.all([this.browser.queryTabs(), this.browser.queryGroups()]);
    const nowGroupOf = new Map(nowTabs.map((t) => [t.id, t.groupId]));
    const liveGroups = new Set(nowGroups.map((g) => g.id));
    const byPrior = new Map<number, number[]>();
    for (const s of present) {
      if (s.groupId === NO_GROUP || nowGroupOf.get(s.tabId) === s.groupId) continue;
      const list = byPrior.get(s.groupId) ?? [];
      list.push(s.tabId);
      byPrior.set(s.groupId, list);
    }
    for (const [priorId, ids] of byPrior) {
      const prior = record.priorGroups.find((g) => g.id === priorId);
      try {
        if (liveGroups.has(priorId) && !record.createdGroupIds.includes(priorId)) {
          await this.browser.groupTabs(ids, { groupId: priorId });
        } else {
          const gid = await this.browser.groupTabs(ids, { windowId: prior?.windowId });
          if (prior) await this.browser.updateGroup(gid, { title: prior.title, color: prior.color, collapsed: prior.collapsed });
        }
      } catch {
        report.failed += ids.length;
      }
    }
    report.restoredTabs = present.length;
    return report;
  }

  // ---------------- capture ----------------

  async captureWindows(windowIds: number[] | 'all'): Promise<SavedWindow[]> {
    const [tabs, groups, windows] = await Promise.all([this.browser.queryTabs(), this.browser.queryGroups(), this.browser.queryWindows()]);
    const incognito = new Set(windows.filter((w) => w.incognito).map((w) => w.id));
    const ids = windowIds === 'all' ? windows.map((w) => w.id) : windowIds;
    const out: SavedWindow[] = [];
    for (const wid of ids) {
      if (incognito.has(wid)) continue; // never persist private browsing
      const wTabs = tabs.filter((t) => t.windowId === wid && !t.incognito).sort((a, b) => a.index - b.index);
      const saved = toSavedWindow(wTabs, groups);
      if (saved.tabs.length) out.push(saved);
    }
    return out;
  }

  async saveSession(name: string, scope: 'current-window' | 'all-windows' = 'all-windows', source: SessionSource = 'manual'): Promise<Session> {
    const windows = await this.captureWindows(scope === 'all-windows' ? 'all' : [await this.browser.getCurrentWindowId()]);
    const total = windows.reduce((n, w) => n + w.tabs.length, 0);
    if (!total) throw new Error('There are no tabs to save');
    const now = this.now();
    const session: Session = {
      id: uid('ses'),
      name: sanitizeName(name, defaultSessionName(now)),
      source,
      windows: capTabs(windows, LIMITS.tabsPerSnapshot),
      createdAt: now,
      updatedAt: now,
    };
    await this.repo.addSession(session);
    return session;
  }

  // ---------------- restore ----------------

  async restoreSession(sessionId: string, opts: { newWindow?: boolean } = {}): Promise<RestoreReport> {
    const session = (await this.repo.sessions()).find((s) => s.id === sessionId);
    if (!session) throw new Error('That session no longer exists');
    const settings = await this.repo.settings();
    const journal = await this.startJournal('session', sessionId, {
      newWindow: opts.newWindow ?? true,
      targetWindowId: opts.newWindow === false ? await this.browser.getCurrentWindowId() : undefined,
      skipAlreadyOpen: settings.skipAlreadyOpenOnRestore,
    });
    return this.runRestore(session.windows, journal);
  }

  /** Called by the background worker on startup: finish a restore that was cut off. */
  async resumeInterruptedRestore(maxAgeMs = 60 * 60 * 1000): Promise<RestoreReport | null> {
    const j = await this.repo.journal();
    if (!j || j.status !== 'running') return null;
    if (this.now() - j.startedAt > maxAgeMs) {
      await this.repo.writeJournal(null);
      return null;
    }
    let windows: SavedWindow[] | undefined;
    if (j.kind === 'session') windows = (await this.repo.sessions()).find((s) => s.id === j.sourceId)?.windows;
    else {
      const ws = (await this.repo.workspaces()).find((w) => w.id === j.sourceId);
      if (ws) windows = [{ tabs: ws.tabs, groups: ws.groups }];
    }
    if (!windows) {
      await this.repo.writeJournal(null);
      return null;
    }
    const report = await this.runRestore(windows, j, true);
    if (j.kind === 'workspace' && report.windowIds[0] !== undefined) await this.repo.setOpenWorkspace(j.sourceId, report.windowIds[0]);
    return report;
  }

  private async startJournal(kind: RestoreJournal['kind'], sourceId: string, options: RestoreJournal['options']): Promise<RestoreJournal> {
    const existing = await this.repo.journal();
    // Same source still running (e.g. user clicked twice): continue it instead of duplicating.
    if (existing && existing.status === 'running' && existing.sourceId === sourceId) return existing;
    const j: RestoreJournal = { opId: uid('op'), kind, sourceId, startedAt: this.now(), status: 'running', windowMap: {}, opened: {}, options };
    await this.repo.writeJournal(j);
    return j;
  }

  /**
   * Idempotent restore. The journal records which window each saved window
   * maps to; on every run (first or resumed) we reconcile against what is
   * *actually* open in that window and only create what's missing. Running it
   * twice never doubles tabs.
   */
  private async runRestore(saved: SavedWindow[], journal: RestoreJournal, resumed = false): Promise<RestoreReport> {
    const report: RestoreReport = { opened: 0, skippedAlreadyOpen: 0, failed: [], windowIds: [], resumed };
    const allTabs = await this.browser.queryTabs();
    const liveWindows = new Set((await this.browser.queryWindows()).map((w) => w.id));
    const openAnywhere = new Set(allTabs.map((t) => normalizeUrl(t.url).key));

    for (let wi = 0; wi < saved.length; wi++) {
      const sw = saved[wi]!;
      const candidates: { tab: SavedTab; key: string }[] = [];
      for (const tab of sw.tabs) {
        const check = checkOpenable(tab.url);
        if (!check.ok) {
          if (!resumed) report.failed.push({ url: tab.url, title: tab.title, reason: check.reason });
          continue;
        }
        candidates.push({ tab: { ...tab, url: check.url }, key: normalizeUrl(check.url).key });
      }
      if (!candidates.length) continue;

      // Resolve target window.
      let windowId = journal.windowMap[wi];
      let firstTabOfNewWindow: { tabId: number; key: string } | undefined;
            if (windowId === undefined || !liveWindows.has(windowId)) {
        if (journal.options.newWindow) {
          const firstNew = journal.options.skipAlreadyOpen ? candidates.find((c) => !openAnywhere.has(c.key)) : candidates[0];
          if (!firstNew) {
            report.skippedAlreadyOpen += candidates.length;
            continue;
          }
          try {
            const created = await this.browser.createWindow({ url: firstNew.tab.url, focused: true });
            windowId = created.windowId;
            if (created.firstTabId !== undefined) firstTabOfNewWindow = { tabId: created.firstTabId, key: firstNew.key };
            report.opened++;
            (journal.opened[wi] ??= []).push(firstNew.key);
            if (firstNew.tab.pinned && created.firstTabId !== undefined) {
              await this.browser.updateTab(created.firstTabId, { pinned: true }).catch(() => undefined);
            }
          } catch (err) {
            report.failed.push({ url: firstNew.tab.url, title: firstNew.tab.title, reason: message(err) });
            continue;
          }
        } else {
          windowId = journal.options.targetWindowId ?? (await this.browser.getCurrentWindowId());
        }
        journal.windowMap[wi] = windowId;
        await this.repo.writeJournal(journal);
      }
      report.windowIds.push(windowId);

      // Reconcile against what's really in the target window.
      const inWindow = (await this.browser.queryTabs()).filter((t) => t.windowId === windowId);
      const available = new Map<string, number[]>(); // key -> tab ids not yet claimed
      for (const t of inWindow) {
        // A just-created window's first tab may not report its address yet.
        const k = t.id === firstTabOfNewWindow?.tabId ? firstTabOfNewWindow.key : normalizeUrl(t.url).key;
        const l = available.get(k) ?? [];
        l.push(t.id);
        available.set(k, l);
      }
      const tabIdForSaved: (number | undefined)[] = [];
      let sinceWrite = 0;
      for (const c of candidates) {
        const pool = available.get(c.key);
        if (pool && pool.length) {
          // Present already: from an earlier (interrupted) run, or the new window's first tab.
          tabIdForSaved.push(pool.shift());
          continue;
        }
        if (journal.options.skipAlreadyOpen && openAnywhere.has(c.key)) {
          report.skippedAlreadyOpen++;
          tabIdForSaved.push(undefined);
          continue;
        }
        try {
          const t = await this.browser.createTab({ url: c.tab.url, windowId, pinned: c.tab.pinned, active: false });
          tabIdForSaved.push(t.id);
          report.opened++;
          (journal.opened[wi] ??= []).push(c.key);
          if (++sinceWrite >= 5) {
            sinceWrite = 0;
            await this.repo.writeJournal(journal);
          }
        } catch (err) {
          if (isFatal(err)) throw err;
          report.failed.push({ url: c.tab.url, title: c.tab.title, reason: message(err) || 'Could not open' });
          tabIdForSaved.push(undefined);
        }
      }

      // Recreate groups.
      for (const g of sw.groups) {
        const ids = candidates
          .map((c, i) => (c.tab.groupKey === g.key ? tabIdForSaved[i] : undefined))
          .filter((x): x is number => x !== undefined);
        if (!ids.length) continue;
        try {
          const current = await this.browser.queryTabs();
          const groupsNow = await this.browser.queryGroups();
          const existing = groupsNow.find((x) => x.windowId === windowId && x.title === g.title);
          const pending = ids.filter((id) => current.find((t) => t.id === id)?.groupId !== existing?.id);
          if (!pending.length) continue;
          const gid = await this.browser.groupTabs(pending, existing ? { groupId: existing.id } : { windowId });
          if (!existing) await this.browser.updateGroup(gid, { title: g.title, color: g.color, collapsed: g.collapsed });
        } catch (err) {
          if (isFatal(err)) throw err;
          /* grouping is cosmetic; tabs are open */
        }
      }
    }

    journal.status = 'done';
    await this.repo.writeJournal(null);
    return report;
  }

  // ---------------- workspaces ----------------

  async createWorkspaceFromWindow(name: string, windowId?: number, accent?: AccentId): Promise<Workspace> {
    const existing = await this.repo.workspaces();
    if (!canCreateWorkspace(existing.length)) throw new Error('Workspace limit reached');
    const wid = windowId ?? (await this.browser.getCurrentWindowId());
    const [saved] = await this.captureWindows([wid]);
    const now = this.now();
    const ws: Workspace = {
      id: uid('ws'),
      name: sanitizeName(name, 'Untitled workspace'),
      accent: accent ?? ACCENTS[existing.length % ACCENTS.length]!,
      order: existing.length,
      tabs: saved?.tabs ?? [],
      groups: saved?.groups ?? [],
      createdAt: now,
      updatedAt: now,
      lastOpenedAt: now,
    };
    await this.repo.upsertWorkspace(ws);
    await this.repo.setOpenWorkspace(ws.id, wid);
    return ws;
  }

  async createEmptyWorkspace(name: string, accent?: AccentId): Promise<Workspace> {
    const existing = await this.repo.workspaces();
    if (!canCreateWorkspace(existing.length)) throw new Error('Workspace limit reached');
    const now = this.now();
    const ws: Workspace = { id: uid('ws'), name: sanitizeName(name, 'Untitled workspace'), accent: accent ?? ACCENTS[existing.length % ACCENTS.length]!, order: existing.length, tabs: [], groups: [], createdAt: now, updatedAt: now };
    await this.repo.upsertWorkspace(ws);
    return ws;
  }

  /** Replace a workspace's tabs with what's open in its window now. */
  async syncWorkspaceFromWindow(workspaceId: string, windowId: number): Promise<Workspace> {
    const ws = (await this.repo.workspaces()).find((w) => w.id === workspaceId);
    if (!ws) throw new Error('That workspace no longer exists');
    const [saved] = await this.captureWindows([windowId]);
    const next = { ...ws, tabs: saved?.tabs ?? [], groups: saved?.groups ?? [], updatedAt: this.now() };
    await this.repo.upsertWorkspace(next);
    return next;
  }

  async addTabsToWorkspace(workspaceId: string, tabs: SavedTab[]): Promise<Workspace> {
    const ws = (await this.repo.workspaces()).find((w) => w.id === workspaceId);
    if (!ws) throw new Error('That workspace no longer exists');
    const keys = new Set(ws.tabs.map((t) => normalizeUrl(t.url).key));
    const fresh = tabs.filter((t) => !keys.has(normalizeUrl(t.url).key)).map((t) => ({ url: t.url, title: t.title, pinned: false }));
    const next = { ...ws, tabs: [...ws.tabs, ...fresh], updatedAt: this.now() };
    await this.repo.upsertWorkspace(next);
    return next;
  }

  /**
   * Switch to a workspace: focus its window if it's already open, otherwise
   * open it in a new window. Idempotent via the restore journal.
   */
  async openWorkspace(workspaceId: string): Promise<RestoreReport & { focusedExisting: boolean }> {
    const ws = (await this.repo.workspaces()).find((w) => w.id === workspaceId);
    if (!ws) throw new Error('That workspace no longer exists');
    const open = await this.repo.openWorkspaces();
    const windows = new Set((await this.browser.queryWindows()).map((w) => w.id));
    const known = open[workspaceId];
    await this.repo.upsertWorkspace({ ...ws, lastOpenedAt: this.now() });
    if (known !== undefined && windows.has(known)) {
      await this.browser.focusWindow(known);
      return { opened: 0, skippedAlreadyOpen: 0, failed: [], windowIds: [known], resumed: false, focusedExisting: true };
    }
    if (!ws.tabs.length) throw new Error('This workspace has no tabs yet');
    const journal = await this.startJournal('workspace', workspaceId, { newWindow: true, skipAlreadyOpen: false });
    const report = await this.runRestore([{ tabs: ws.tabs, groups: ws.groups }], journal);
    if (report.windowIds[0] !== undefined) await this.repo.setOpenWorkspace(workspaceId, report.windowIds[0]);
    return { ...report, focusedExisting: false };
  }

  // ---------------- tabs ----------------

  async closeTabs(tabIds: number[]): Promise<{ closed: number; failed: number }> {
    const live = new Set((await this.browser.queryTabs()).map((t) => t.id));
    const ids = tabIds.filter((id) => live.has(id));
    if (!ids.length) return { closed: 0, failed: tabIds.length };
    await this.browser.closeTabs(ids);
    return { closed: ids.length, failed: tabIds.length - ids.length };
  }

  // ---------------- auto snapshot / restart recovery ----------------

  async writeAutoSnapshot(): Promise<void> {
    const windows = await this.captureWindows('all');
    if (!windows.length) return;
    await this.repo.kv.set({ 'tt.autosnapshot': { at: this.now(), windows: capTabs(windows, LIMITS.tabsPerSnapshot) } });
  }

  /** On browser start, keep what was open last time as a recoverable session. */
  async preserveSnapshotAfterRestart(): Promise<Session | null> {
    const snap = await this.repo.kv.get<{ at: number; windows: SavedWindow[] }>('tt.autosnapshot');
    if (!snap || !snap.windows?.length) return null;
    // If (nearly) everything from the snapshot is still open, nothing was lost:
    // the extension was reloaded mid-session, or Chrome restored the tabs itself.
    const open = new Set((await this.browser.queryTabs()).map((t) => normalizeUrl(t.url).key));
    const saved = snap.windows.flatMap((w) => w.tabs);
    const stillOpen = saved.filter((t) => open.has(normalizeUrl(t.url).key)).length;
    if (saved.length && stillOpen / saved.length >= 0.8) return null;
    // Never save the same snapshot twice.
    if ((await this.repo.sessions()).some((s) => s.source === 'before-restart' && s.createdAt === snap.at)) return null;
    const now = this.now();
    const session: Session = {
      id: uid('ses'),
      name: `Before restart, ${new Date(snap.at).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })}`,
      source: 'before-restart',
      windows: snap.windows,
      createdAt: snap.at || now,
      updatedAt: now,
    };
    await this.repo.addSession(session);
    return session;
  }
}

export function toSavedWindow(tabs: TabInfo[], groups: GroupInfo[]): SavedWindow {
  const usedGroups = new Map<number, SavedGroup>();
  const saved: SavedTab[] = [];
  for (const t of tabs) {
    if (isNewTabUrl(t.url)) continue;
    let groupKey: string | undefined;
    if (t.groupId !== NO_GROUP) {
      const g = groups.find((x) => x.id === t.groupId);
      if (g) {
        groupKey = `g${g.id}`;
        if (!usedGroups.has(g.id)) usedGroups.set(g.id, { key: groupKey, title: g.title, color: g.color, collapsed: g.collapsed });
      }
    }
    saved.push({ url: t.url, title: (t.title || t.url).slice(0, 300), pinned: t.pinned, ...(groupKey ? { groupKey } : {}) });
  }
  return { tabs: saved, groups: [...usedGroups.values()] };
}

function capTabs(windows: SavedWindow[], max: number): SavedWindow[] {
  let left = max;
  return windows.map((w) => {
    const tabs = w.tabs.slice(0, Math.max(0, left));
    left -= tabs.length;
    return { ...w, tabs };
  });
}

export function defaultSessionName(at: number): string {
  return new Date(at).toLocaleString(undefined, { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
}

export type { RestoreFailure };

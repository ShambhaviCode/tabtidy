import { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowLeft, Copy, FolderOpen, History, LayoutGrid, RotateCcw, Save, Search, Settings, Sparkle } from 'lucide-react';
import { getEnv } from '@/app/env';
import type { TabInfo } from '@/types';
import { NO_GROUP } from '@/types';
import { useApplyPreferences, useClassifications, useData, useDuplicates, useTabs, windowTabs, plural, timeAgo } from '@/hooks/useApp';
import { duplicateCount } from '@/features/duplicates/duplicates';
import { approvedCount, useOrganize } from '@/features/organize/useOrganize';
import { isNewTabUrl } from '@/utils/url';
import { Button, IconButton, Kbd, Segmented, Spinner, inputClass } from '@/components/ui/primitives';
import { Logo } from '@/components/ui/brand';
import { GROUP_HEX, ACCENT_HEX } from '@/components/ui/tokens';
import { useDialogs, useToast } from '@/components/ui/overlays';
import { CollectionList, TabConfetti, suggestCollections, type Collection } from '@/components/TabBits';
import { OrganizePreview } from '@/components/OrganizePreview';
import { DuplicatesPanel } from '@/components/DuplicatesPanel';
import { CommandPalette } from '@/components/CommandPalette';
import { EmptyArt } from '@/components/Illustrations';
import { defaultSessionName } from '@/services/ops/operations';
import { CATEGORIES } from '@/features/classification/categories';

type View = 'home' | 'preview' | 'duplicates' | 'save' | 'restore' | 'search';

export function PopupApp() {
  const env = getEnv();
  const snapshot = useTabs();
  const data = useData();
  useApplyPreferences(data.settings);
  const toast = useToast();
  const [view, setView] = useState<View>('home');
  const org = useOrganize();
  const [tidyAnim, setTidyAnim] = useState(false);

  const scopeAll = data.settings.organizeScope === 'all-windows';
  const winTabs = useMemo(() => windowTabs(snapshot, scopeAll ? null : snapshot.currentWindowId), [snapshot, scopeAll]);
  const classifications = useClassifications(snapshot, data.rules, data.workspaces);
  const dupes = useDuplicates(snapshot.tabs);
  const dupeCount = duplicateCount(dupes);
  const tabsById = useMemo(() => new Map(snapshot.tabs.map((t) => [t.id, t])), [snapshot.tabs]);

  const loose = useMemo(() => winTabs.filter((t) => !t.pinned && !isNewTabUrl(t.url) && t.groupId === NO_GROUP), [winTabs]);
  const chips = useMemo(() => winTabs.filter((t) => !isNewTabUrl(t.url)).map((t) => ({ id: t.id, category: classifications.get(t.id)?.category ?? 'other' })), [winTabs, classifications]);

  const chromeGroups: Collection[] = useMemo(() => {
    const groups = snapshot.groups.filter((g) => scopeAll || g.windowId === snapshot.currentWindowId);
    return groups
      .map((g) => ({ key: `g${g.id}`, title: g.title || 'Untitled group', color: GROUP_HEX[g.color], tabs: winTabs.filter((t) => t.groupId === g.id) }))
      .filter((c) => c.tabs.length);
  }, [snapshot.groups, winTabs, scopeAll, snapshot.currentWindowId]);
  const suggestions = useMemo(() => suggestCollections(loose, classifications), [loose, classifications]);

  const back = useCallback(() => {
    setView('home');
    if (org.state.phase === 'preview' || org.state.phase === 'error') org.reset();
  }, [org]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const typing = (e.target as HTMLElement)?.closest('input, textarea, [contenteditable]');
      if (e.key === '/' && !typing && view === 'home') {
        e.preventDefault();
        setView('search');
      } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setView('search');
      } else if (e.key === 'Escape' && view !== 'home' && view !== 'search' && !document.querySelector('dialog[open]')) {
        e.preventDefault();
        back();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [view, back]);

  const openWorkspacePage = (hash?: string) => {
    void env.browser.openWorkspacePage(hash).then(() => {
      if (env.mode === 'extension') window.close();
    });
  };

  const tidy = async () => {
    setTidyAnim(true);
    const started = performance.now();
    const report = await org.tidyNow(data.settings.organizeScope, data.settings.collapseAfterTidy);
    // Let the chips finish landing before the success state replaces them.
    const wait = Math.max(0, 1500 - (performance.now() - started));
    await new Promise((r) => setTimeout(r, wait));
    setTidyAnim(false);
    if (!report) toast({ tone: 'error', message: 'Couldn’t group your tabs. Nothing was changed.' });
  };

  const undo = async () => {
    const id = org.state.report?.undoId;
    if (!id) return;
    try {
      const r = await env.ops.undo(id);
      org.reset();
      toast({ message: r.missingTabs ? `Put back ${plural(r.restoredTabs, 'tab')}. ${r.missingTabs} had been closed.` : `Put back ${plural(r.restoredTabs, 'tab')} where they were` });
    } catch (err) {
      toast({ tone: 'error', message: err instanceof Error ? err.message : String(err) });
    }
  };

  if (view === 'search') {
    return (
      <Shell>
        <div className="h-[560px]">
          <CommandPalette variant="popup" onClose={() => setView('home')} />
        </div>
      </Shell>
    );
  }

  return (
    <Shell>
      <header className="flex h-14 items-center gap-2 px-4">
        {view === 'home' ? (
          <Logo compact />
        ) : (
          <button type="button" onClick={back} className="-ml-1.5 flex items-center gap-1.5 rounded-[9px] px-1.5 py-1 text-[14px] font-semibold hover:bg-sunken">
            <ArrowLeft size={16} />
            {view === 'preview' ? 'Preview' : view === 'duplicates' ? 'Duplicates' : view === 'save' ? 'Save workspace' : 'Restore'}
          </button>
        )}
        <span className="ml-auto num rounded-full bg-sunken px-2.5 py-1 text-[12px] font-medium text-muted" title={scopeAll ? 'Open tabs in all windows' : 'Open tabs in this window'}>
          {snapshot.status === 'ready' ? plural(winTabs.length, 'tab') : '…'}
        </span>
        <IconButton label="Open workspace" onClick={() => openWorkspacePage()}>
          <LayoutGrid size={17} />
        </IconButton>
        <IconButton label="Settings" onClick={() => openWorkspacePage('settings')}>
          <Settings size={17} />
        </IconButton>
      </header>

      <main className="scroll-area max-h-[544px] px-4 pb-4">
        {snapshot.status === 'loading' && <LoadingState />}
        {snapshot.status === 'error' && <ErrorState message={snapshot.error} onRetry={() => void env.tabs.load().catch(() => undefined)} />}

        {snapshot.status === 'ready' && view === 'home' && (
          <>
            {org.state.phase === 'done' && org.state.report && !tidyAnim ? (
              <SuccessCard
                moved={org.state.report.tabsMoved}
                groups={org.state.report.groupsCreated + org.state.report.groupsReused}
                failed={org.state.report.failed.length}
                canUndo={!!org.state.report.undoId}
                onUndo={undo}
                onDone={() => org.reset()}
                onWorkspace={() => openWorkspacePage()}
              />
            ) : chips.length === 0 ? (
              <EmptyCard />
            ) : (
              <section className="ink-block relative overflow-hidden rounded-[22px] p-4 pt-3" aria-label="Tidy">
                <div className="flex items-end justify-between gap-3">
                  <span className="display-x num text-[92px]">{loose.length}</span>
                  <span className="kicker pb-2 text-right leading-snug text-[#a29ea8]">
                    {loose.length === 1 ? 'loose tab' : 'loose tabs'}
                    <br />
                    {scopeAll ? 'in all windows' : 'in this window'}
                  </span>
                </div>
                <div className="mt-3">
                  <TabConfetti chips={chips} tidy={tidyAnim} width={318} />
                </div>
                {loose.length >= 4 || tidyAnim ? (
                  <>
                    <h1 className="display mt-4 text-[34px] text-balance">Your tabs are having a party.</h1>
                    <p className="mt-2 text-[14px] text-[#cfcbd4]">Let’s make some sense of them.</p>
                  </>
                ) : (
                  <>
                    <h1 className="display mt-4 text-[34px] text-balance">Pretty tidy already.</h1>
                    <p className="mt-2 text-[14px] text-[#cfcbd4]">{loose.length ? `${plural(loose.length, 'loose tab')} left. Group them anyway, or save this window.` : 'Every tab is in a group. Save this window to come back to it later.'}</p>
                  </>
                )}
                <div className="mt-4 flex gap-2">
                  <Button variant="primary" size="lg" className="flex-1" onClick={tidy} busy={org.state.phase === 'planning' || org.state.phase === 'applying'} icon={<Sparkle size={16} />} disabled={!loose.length && !chromeGroups.length}>
                    Tidy my tabs
                  </Button>
                  <Button
                    size="lg"
                    className="!border-white/25 !bg-transparent !text-[#faf8f3] !shadow-none hover:!bg-white/10"
                    onClick={async () => {
                      setView('preview');
                      await org.buildPreview(data.settings.organizeScope);
                    }}
                  >
                    Preview
                  </Button>
                </div>
                {org.state.phase === 'error' && <p className="mt-3 text-[13px] text-coral" role="alert">{org.state.error}. Nothing was changed.</p>}
              </section>
            )}

            <nav aria-label="Quick actions" className="mt-3 space-y-2">
              <button type="button" onClick={() => setView('search')} className="flex h-10 w-full items-center gap-2.5 rounded-[12px] border border-line bg-surface px-3 text-left text-[14px] text-muted shadow-card hover:border-line-strong">
                <Search size={16} />
                <span className="flex-1">Search tabs</span>
                <Kbd>/</Kbd>
              </button>
              <div className="grid grid-cols-3 gap-2 pt-2">
                <QuickTile tone="#f5ddaa" icon={<Copy size={16} />} label="Duplicates" badge={dupeCount || undefined} onClick={() => setView('duplicates')} />
                <QuickTile tone="#cde9d5" icon={<Save size={16} />} label="Save" onClick={() => setView('save')} />
                <QuickTile tone="#dcd5ff" icon={<FolderOpen size={16} />} label="Restore" badge={data.workspaces.length + data.sessions.length || undefined} quietBadge onClick={() => setView('restore')} />
              </div>
            </nav>

            {chromeGroups.length > 0 && (
              <section className="mt-5">
                <SectionTitle>Your groups</SectionTitle>
                <CollectionList
                  collections={chromeGroups}
                  classifications={classifications}
                  onActivateTab={(t) => void env.browser.activateTab(t.id)}
                  onActivateCollection={(c) => {
                    const gid = c.tabs[0]?.groupId;
                    if (gid !== undefined && gid !== NO_GROUP) void env.browser.updateGroup(gid, { collapsed: false }).catch(() => undefined);
                    if (c.tabs[0]) void env.browser.activateTab(c.tabs[0].id);
                  }}
                />
              </section>
            )}
            {suggestions.length > 0 && (
              <section className="mt-5">
                <SectionTitle>{chromeGroups.length ? 'Loose tabs, by kind' : 'Suggested collections'}</SectionTitle>
                <CollectionList collections={suggestions} classifications={classifications} onActivateTab={(t) => void env.browser.activateTab(t.id)} />
              </section>
            )}
          </>
        )}

        {snapshot.status === 'ready' && view === 'preview' && (
          <PreviewView
            org={org}
            tabsById={tabsById}
            onApplied={() => setView('home')}
            onCancel={back}
            collapse={data.settings.collapseAfterTidy}
          />
        )}
        {snapshot.status === 'ready' && view === 'duplicates' && <DuplicatesPanel clusters={dupes} compact />}
        {snapshot.status === 'ready' && view === 'save' && <SaveView tabs={winTabs} onSaved={back} />}
        {snapshot.status === 'ready' && view === 'restore' && <RestoreView onOpenWorkspacePage={openWorkspacePage} onDone={back} />}
      </main>
    </Shell>
  );
}

function Shell({ children }: { children: React.ReactNode }) {
  return <div className="w-[380px] max-w-full bg-bg text-fg">{children}</div>;
}

function SectionTitle({ children }: { children: React.ReactNode }) {
  return <h2 className="display mb-2.5 px-0.5 text-[20px]">{children}</h2>;
}

function QuickTile({ icon, label, onClick, badge, quietBadge, tone }: { icon: React.ReactNode; label: string; onClick: () => void; badge?: number; quietBadge?: boolean; tone: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="tab-tile relative flex h-[68px] flex-col items-start justify-between rounded-[12px] p-2.5 pt-3 text-left text-ink transition-transform duration-150 hover:-translate-y-0.5"
      style={{ background: tone }}
    >
      <span className="opacity-70">{icon}</span>
      <span className="display text-[16px]">{label}</span>
      {badge !== undefined && (
        <span className={`num absolute top-2 right-2 rounded-full px-1.5 text-[11px] font-semibold ${quietBadge ? 'bg-white/60 text-ink' : 'bg-coral text-white'}`}>{badge}</span>
      )}
    </button>
  );
}

function LoadingState() {
  return (
    <div aria-busy="true" aria-live="polite">
      <div className="rounded-[22px] border border-line bg-surface p-4">
        <div className="skeleton h-[84px] w-full" />
        <div className="skeleton mt-4 h-7 w-4/5" />
        <div className="skeleton mt-2 h-4 w-1/2" />
        <div className="mt-4 flex gap-2">
          <div className="skeleton h-11 flex-1" />
          <div className="skeleton h-11 w-24" />
        </div>
      </div>
      <p className="mt-3 flex items-center gap-2 px-1 text-[13px] text-muted">
        <Spinner /> Reading your open tabs…
      </p>
      {[0, 1, 2].map((i) => (
        <div key={i} className="mt-2 flex items-center gap-3 rounded-[14px] border border-line bg-surface p-3">
          <div className="skeleton h-3 w-5" />
          <div className="skeleton h-3.5 flex-1" />
          <div className="skeleton h-3.5 w-10" />
        </div>
      ))}
    </div>
  );
}

function ErrorState({ message, onRetry }: { message?: string; onRetry: () => void }) {
  return (
    <section className="flex flex-col items-center rounded-[22px] border border-line bg-surface px-6 py-8 text-center" role="alert">
      <EmptyArt variant="error" />
      <h1 className="display mt-3 text-[22px]">Couldn’t read your tabs</h1>
      <p className="mt-1.5 text-[13px] text-muted">Chrome didn’t return your tab list{message ? ` (${message})` : ''}. Your tabs and saved workspaces are untouched.</p>
      <Button className="mt-4" onClick={onRetry} icon={<RotateCcw size={15} />}>
        Try again
      </Button>
      <p className="mt-3 text-[12px] text-faint">Still stuck? Reload TabTidy from chrome://extensions.</p>
    </section>
  );
}

function EmptyCard() {
  return (
    <section className="flex flex-col items-center rounded-[22px] border border-line bg-surface px-6 py-7 text-center">
      <EmptyArt variant="empty" />
      <h1 className="display mt-3 text-[24px]">Nothing to tidy yet</h1>
      <p className="mt-1.5 max-w-[280px] text-[13px] leading-relaxed text-muted">Open a few pages and come back. TabTidy sorts them into collections like Work, Research and Shopping, and you see every change before it happens.</p>
      <ol className="mt-4 w-full space-y-1.5 text-left text-[13px]">
        {['Click Tidy my tabs to group them in Chrome', 'Press / here to search everything you have open', 'Save a window as a workspace to pick it up later'].map((s, i) => (
          <li key={i} className="flex gap-2.5 rounded-[10px] bg-sunken px-3 py-2">
            <span className="num font-semibold text-coral-ink">{i + 1}</span>
            {s}
          </li>
        ))}
      </ol>
    </section>
  );
}

function SuccessCard({ moved, groups, failed, canUndo, onUndo, onDone, onWorkspace }: { moved: number; groups: number; failed: number; canUndo: boolean; onUndo: () => void; onDone: () => void; onWorkspace: () => void }) {
  const nothing = moved === 0;
  return (
    <section className="relative overflow-hidden rounded-[22px] bg-mint p-5 text-ink" aria-live="polite">
      <div className="absolute top-4 right-4 animate-stamp">
        <span className="display inline-block rotate-[-6deg] rounded-[10px] border-[2.5px] border-coral bg-white/50 px-2.5 py-1 text-[18px] text-[#c8402c]">{nothing ? 'Already tidy' : 'Tidied'}</span>
      </div>
      <p className="display-x num text-[104px]">{moved}</p>
      <h1 className="display mt-2 text-[22px]">{nothing ? 'No tabs needed moving' : `${moved === 1 ? 'tab' : 'tabs'} now live in ${plural(groups, 'group')}`}</h1>
      <p className="mt-1.5 text-[13px] text-ink/70">
        {nothing ? 'Everything is already in the right group.' : 'Look at your tab strip. Nothing was closed.'}
        {failed > 0 && ` ${plural(failed, 'tab')} couldn’t be moved (closed or moved while tidying).`}
      </p>
      <div className="mt-4 flex flex-wrap gap-2">
        {canUndo && (
          <Button size="sm" onClick={onUndo} icon={<RotateCcw size={14} />}>
            Undo
          </Button>
        )}
        <Button size="sm" variant="ghost" className="!text-ink hover:!bg-white/40" onClick={onWorkspace}>
          Open workspace
        </Button>
        <Button size="sm" variant="ghost" className="ml-auto !text-ink hover:!bg-white/40" onClick={onDone}>
          Done
        </Button>
      </div>
    </section>
  );
}

function PreviewView({ org, tabsById, onApplied, onCancel, collapse }: { org: ReturnType<typeof useOrganize>; tabsById: Map<number, TabInfo>; onApplied: () => void; onCancel: () => void; collapse: boolean }) {
  const { state } = org;
  if (state.phase === 'planning' || (!state.plan && state.phase !== 'error')) {
    return (
      <div className="space-y-2 pt-1" aria-busy="true">
        <p className="flex items-center gap-2 px-1 pb-1 text-[13px] text-muted">
          <Spinner /> Reading titles and addresses…
        </p>
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="skeleton h-12 w-full rounded-[16px]" />
        ))}
      </div>
    );
  }
  if (state.phase === 'error') return <ErrorState message={state.error ?? undefined} onRetry={onCancel} />;
  const plan = state.plan!;
  const counts = approvedCount(state);
  if (!plan.groups.length) {
    return (
      <div className="flex flex-col items-center py-8 text-center">
        <EmptyArt variant="clean" />
        <h2 className="display mt-3 text-[20px]">Nothing to group</h2>
        <p className="mt-1 max-w-[280px] text-[13px] text-muted">Each kind of tab here has only one member, or they’re pinned or in groups you made.</p>
        <Button className="mt-4" onClick={onCancel}>
          Back
        </Button>
      </div>
    );
  }
  return (
    <div>
      <p className="px-1 pb-3 text-[13px] text-muted">
        Untick anything you’d rather leave alone. Grouping never closes a tab, and you can undo it.
      </p>
      <OrganizePreview plan={plan} tabsById={tabsById} excludedGroups={state.excludedGroups} excludedTabs={state.excludedTabs} onToggleGroup={org.toggleGroup} onToggleTab={org.toggleTab} compact />
      <div className="sticky -bottom-4 -mx-4 mt-3 flex items-center gap-2 border-t border-line bg-bg px-4 py-3">
        <span className="num text-[12px] text-muted">{plural(counts.groups, 'group')}</span>
        <Button variant="ghost" className="ml-auto" onClick={onCancel}>
          Cancel
        </Button>
        <Button
          variant="primary"
          disabled={!counts.tabs}
          busy={state.phase === 'applying'}
          onClick={async () => {
            await org.apply(undefined, collapse);
            onApplied();
          }}
        >
          Group {plural(counts.tabs, 'tab')}
        </Button>
      </div>
    </div>
  );
}

function SaveView({ tabs, onSaved }: { tabs: TabInfo[]; onSaved: () => void }) {
  const env = getEnv();
  const toast = useToast();
  const data = useData();
  const classifications = useClassifications(useTabs(), data.rules, data.workspaces);
  const suggested = useMemo(() => {
    const counts = new Map<string, number>();
    for (const t of tabs) {
      const c = classifications.get(t.id)?.category;
      if (c && c !== 'other') counts.set(c, (counts.get(c) ?? 0) + 1);
    }
    const top = [...counts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0];
    const day = new Date().toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
    return top ? `${CATEGORIES[top as keyof typeof CATEGORIES].label}, ${day}` : `Window, ${day}`;
  }, [tabs, classifications]);
  const [name, setName] = useState(suggested);
  const [kind, setKind] = useState<'workspace' | 'session'>('workspace');
  const [busy, setBusy] = useState(false);
  const real = tabs.filter((t) => !isNewTabUrl(t.url) && !t.incognito);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      if (kind === 'workspace') {
        const ws = await env.ops.local.createWorkspaceFromWindow(name, env.tabs.getSnapshot().currentWindowId ?? undefined);
        toast({ message: `Saved “${ws.name}” with ${plural(ws.tabs.length, 'tab')}` });
      } else {
        const s = await env.ops.local.saveSession(name || defaultSessionName(Date.now()), 'all-windows');
        toast({ message: `Saved snapshot “${s.name}”` });
      }
      onSaved();
    } catch (err) {
      toast({ tone: 'error', message: `Couldn’t save: ${err instanceof Error ? err.message : err}` });
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={save} className="space-y-4 pt-1">
      <Segmented
        label="What to save"
        value={kind}
        onChange={setKind}
        options={[
          { value: 'workspace', label: 'This window as a workspace' },
          { value: 'session', label: 'All windows' },
        ]}
      />
      <p className="text-[13px] text-muted">
        {kind === 'workspace'
          ? `A workspace keeps these ${plural(real.length, 'tab')} together so you can switch back to them in one click.`
          : 'A snapshot of every open window you can restore later. Private windows are never saved.'}
      </p>
      <label className="block">
        <span className="mb-1.5 block text-[13px] font-medium text-muted">Name</span>
        <input className={inputClass} value={name} onChange={(e) => setName(e.target.value)} maxLength={60} autoFocus onFocus={(e) => e.currentTarget.select()} />
      </label>
      <Button type="submit" variant="primary" size="lg" className="w-full" busy={busy} disabled={!real.length}>
        {kind === 'workspace' ? 'Save workspace' : 'Save snapshot'}
      </Button>
      {!real.length && <p className="text-[13px] text-muted">There’s nothing to save in this window yet.</p>}
    </form>
  );
}

function RestoreView({ onOpenWorkspacePage, onDone }: { onOpenWorkspacePage: (hash?: string) => void; onDone: () => void }) {
  const env = getEnv();
  const data = useData();
  const toast = useToast();
  const { confirm } = useDialogs();
  const [busy, setBusy] = useState<string | null>(null);

  const openWs = async (id: string, name: string) => {
    setBusy(id);
    try {
      const r = await env.ops.openWorkspace(id);
      toast({ message: r.focusedExisting ? `Switched to ${name}` : `Opened ${name}: ${plural(r.opened, 'tab')}${r.failed.length ? `, ${r.failed.length} couldn’t open` : ''}` });
      onDone();
    } catch (err) {
      toast({ tone: 'error', message: err instanceof Error ? err.message : String(err) });
    } finally {
      setBusy(null);
    }
  };
  const restore = async (id: string, name: string, count: number) => {
    if (count > 25 && !(await confirm({ title: `Open ${count} tabs?`, description: `“${name}” will open in a new window. Tabs that are already open are skipped.`, confirmLabel: `Open ${count} tabs`, tone: 'primary' }))) return;
    setBusy(id);
    try {
      const r = await env.ops.restoreSession(id);
      toast({ message: `Restored ${plural(r.opened, 'tab')}${r.skippedAlreadyOpen ? `, skipped ${r.skippedAlreadyOpen} already open` : ''}${r.failed.length ? `, ${r.failed.length} couldn’t open` : ''}` });
      onDone();
    } catch (err) {
      toast({ tone: 'error', message: err instanceof Error ? err.message : String(err) });
    } finally {
      setBusy(null);
    }
  };

  if (!data.workspaces.length && !data.sessions.length) {
    return (
      <div className="flex flex-col items-center py-8 text-center">
        <EmptyArt variant="sessions" />
        <h2 className="display mt-3 text-[20px]">Nothing saved yet</h2>
        <p className="mt-1 max-w-[280px] text-[13px] text-muted">Save a window as a workspace and it will wait here. TabTidy also keeps what was open before your browser last restarted.</p>
      </div>
    );
  }

  return (
    <div className="space-y-5 pt-1">
      {data.workspaces.length > 0 && (
        <section>
          <SectionTitle>Workspaces</SectionTitle>
          <ul className="space-y-1.5">
            {data.workspaces.map((w) => {
              const isOpen = data.openWorkspaces[w.id] !== undefined;
              return (
                <li key={w.id}>
                  <button type="button" onClick={() => openWs(w.id, w.name)} disabled={!!busy} className="flex w-full items-center gap-3 rounded-[14px] border border-line bg-surface p-3 text-left shadow-card hover:border-line-strong disabled:opacity-60">
                    <span className="tab-shape h-4 w-7 shrink-0" style={{ background: ACCENT_HEX[w.accent].fill }} aria-hidden />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[14px] font-semibold">{w.name}</span>
                      <span className="num block text-[12px] text-muted">
                        {plural(w.tabs.length, 'tab')}, opened {timeAgo(w.lastOpenedAt)}
                      </span>
                    </span>
                    {busy === w.id ? <Spinner /> : <span className="text-[12px] font-medium text-muted">{isOpen ? 'Switch' : 'Open'}</span>}
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      )}
      {data.sessions.length > 0 && (
        <section>
          <SectionTitle>Saved sessions</SectionTitle>
          <ul className="space-y-1.5">
            {data.sessions.slice(0, 6).map((s) => {
              const n = s.windows.reduce((k, w) => k + w.tabs.length, 0);
              return (
                <li key={s.id}>
                  <button type="button" onClick={() => restore(s.id, s.name, n)} disabled={!!busy} className="flex w-full items-center gap-3 rounded-[14px] border border-line bg-surface p-3 text-left shadow-card hover:border-line-strong disabled:opacity-60">
                    <History size={16} className="shrink-0 text-muted" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[14px] font-medium">{s.name}</span>
                      <span className="num block text-[12px] text-muted">
                        {plural(n, 'tab')}, {plural(s.windows.length, 'window')}, {timeAgo(s.createdAt)}
                      </span>
                    </span>
                    {busy === s.id ? <Spinner /> : <span className="text-[12px] font-medium text-muted">Restore</span>}
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      )}
      <Button variant="ghost" className="w-full" onClick={() => onOpenWorkspacePage('sessions')}>
        See all sessions and recently closed
      </Button>
    </div>
  );
}

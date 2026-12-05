import { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronRight, Copy, ExternalLink, FolderPlus, LayoutGrid, Link2, MoreHorizontal, Save, Star, X } from 'lucide-react';
import { getEnv } from '@/app/env';
import type { GroupInfo, TabInfo } from '@/types';
import { NO_GROUP } from '@/types';
import { useClassifications, useData, useTabs, plural } from '@/hooks/useApp';
import type { DuplicateCluster } from '@/features/duplicates/duplicates';
import { approvedCount, useOrganize } from '@/features/organize/useOrganize';
import { Button, IconButton, Spinner } from '@/components/ui/primitives';
import { Dialog, useDialogs, useMenu, useToast, type MenuItem } from '@/components/ui/overlays';
import { GROUP_HEX, tint } from '@/components/ui/tokens';
import { CategoryBadge, TabRow } from '@/components/TabBits';
import { OrganizePreview } from '@/components/OrganizePreview';
import { DuplicatesPanel } from '@/components/DuplicatesPanel';
import { EmptyArt } from '@/components/Illustrations';
import { uid } from '@/utils/id';
import { normalizeUrl } from '@/utils/url';

export function AllTabsView({ header, tidyRequest, duplicates, duplicateCount }: { header: React.ReactNode; tidyRequest: number; duplicates: DuplicateCluster[]; duplicateCount: number }) {
  const env = getEnv();
  const snapshot = useTabs();
  const data = useData();
  const toast = useToast();
  const { prompt } = useDialogs();
  const classifications = useClassifications(snapshot, data.rules, data.workspaces);
  const org = useOrganize();
  const [tidyOpen, setTidyOpen] = useState(false);
  const [dupesOpen, setDupesOpen] = useState(false);
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set());
  const menu = useMenu();
  const tabsById = useMemo(() => new Map(snapshot.tabs.map((t) => [t.id, t])), [snapshot.tabs]);
  const favoriteKeys = useMemo(() => new Set(data.favorites.map((f) => normalizeUrl(f.url).key)), [data.favorites]);
  const firstRequest = useRef(tidyRequest);

  useEffect(() => {
    if (tidyRequest === firstRequest.current) return;
    setTidyOpen(true);
    void org.buildPreview(data.settings.organizeScope);
  }, [tidyRequest]); // eslint-disable-line react-hooks/exhaustive-deps

  const windows = useMemo(() => {
    const byWin = new Map<number, TabInfo[]>();
    for (const t of snapshot.tabs) {
      const l = byWin.get(t.windowId) ?? [];
      l.push(t);
      byWin.set(t.windowId, l);
    }
    const ids = [...byWin.keys()].sort((a, b) => (a === snapshot.currentWindowId ? -1 : b === snapshot.currentWindowId ? 1 : a - b));
    return ids.map((id) => ({ id, tabs: byWin.get(id)! }));
  }, [snapshot.tabs, snapshot.currentWindowId]);

  const toggleFavorite = async (t: TabInfo) => {
    const key = normalizeUrl(t.url).key;
    const list = await env.repo.favorites();
    if (list.some((f) => normalizeUrl(f.url).key === key)) {
      await env.repo.saveFavorites(list.filter((f) => normalizeUrl(f.url).key !== key));
      toast({ message: 'Removed from favorites' });
    } else {
      await env.repo.saveFavorites([{ id: uid('fav'), url: t.url, title: t.title, createdAt: Date.now() }, ...list]);
      toast({ message: 'Added to favorites' });
    }
  };

  const addToWorkspace = async (t: TabInfo, workspaceId: string, name: string) => {
    await env.ops.local.addTabsToWorkspace(workspaceId, [{ url: t.url, title: t.title, pinned: false }]);
    toast({ message: `Added to ${name}` });
  };

  const tabMenu = (t: TabInfo): MenuItem[] => [
    { label: 'Switch to tab', icon: <ExternalLink size={14} />, onSelect: () => void env.browser.activateTab(t.id) },
    { label: 'Copy address', icon: <Link2 size={14} />, onSelect: () => void navigator.clipboard?.writeText(t.url).then(() => toast({ message: 'Address copied' })) },
    { label: favoriteKeys.has(normalizeUrl(t.url).key) ? 'Remove from favorites' : 'Add to favorites', icon: <Star size={14} />, onSelect: () => void toggleFavorite(t) },
    ...data.workspaces.slice(0, 6).map((w, i) => ({ label: `Add to ${w.name}`, icon: <FolderPlus size={14} />, onSelect: () => void addToWorkspace(t, w.id, w.name), separatorBefore: i === 0 })),
    { label: 'Close tab', icon: <X size={14} />, danger: true, separatorBefore: true, onSelect: () => void env.ops.local.closeTabs([t.id]).then(() => toast({ message: 'Tab closed', action: { label: 'Reopen', run: async () => void (await env.browser.createTab({ url: t.url, windowId: t.windowId })) } })) },
  ];

  const saveWindow = async (windowId: number) => {
    const name = await prompt({ title: 'Save as workspace', label: 'Name', initial: `Window, ${new Date().toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}`, confirmLabel: 'Save workspace' });
    if (!name) return;
    try {
      const ws = await env.ops.local.createWorkspaceFromWindow(name, windowId);
      toast({ message: `Saved “${ws.name}” with ${plural(ws.tabs.length, 'tab')}` });
    } catch (err) {
      toast({ tone: 'error', message: err instanceof Error ? err.message : String(err) });
    }
  };

  const applyTidy = async () => {
    const report = await org.apply(undefined, data.settings.collapseAfterTidy);
    setTidyOpen(false);
    if (report) {
      toast({
        message: report.tabsMoved ? `Grouped ${plural(report.tabsMoved, 'tab')} into ${plural(report.groupsCreated + report.groupsReused, 'group')}` : 'Already tidy, nothing moved',
        action: report.undoId
          ? {
              label: 'Undo',
              run: async () => {
                const r = await env.ops.undo(report.undoId!);
                toast({ message: `Put back ${plural(r.restoredTabs, 'tab')}` });
              },
            }
          : undefined,
      });
    } else toast({ tone: 'error', message: 'Couldn’t group tabs. Nothing was changed.' });
    org.reset();
  };

  return (
    <div>
      {header}
      <div className="mb-6 flex flex-wrap gap-2">
        <Button size="sm" icon={<Copy size={14} />} onClick={() => setDupesOpen(true)}>
          Duplicates
          {duplicateCount > 0 && <span className="num rounded-full bg-coral px-1.5 text-[11px] font-semibold text-white">{duplicateCount}</span>}
        </Button>
        {snapshot.currentWindowId !== null && (
          <Button size="sm" icon={<Save size={14} />} onClick={() => saveWindow(snapshot.currentWindowId!)}>
            Save this window
          </Button>
        )}
      </div>

      {snapshot.status === 'loading' && (
        <div className="space-y-3">
          {[0, 1, 2].map((i) => (
            <div key={i} className="skeleton h-24 rounded-[18px]" />
          ))}
        </div>
      )}
      {snapshot.status === 'error' && (
        <div className="flex flex-col items-center rounded-[20px] border border-line bg-surface py-12 text-center" role="alert">
          <EmptyArt variant="error" />
          <h2 className="display mt-3 text-[22px]">Couldn’t read your tabs</h2>
          <p className="mt-1 text-[14px] text-muted">{snapshot.error}</p>
          <Button className="mt-4" onClick={() => void env.tabs.load()}>
            Try again
          </Button>
        </div>
      )}

      {snapshot.status === 'ready' &&
        windows.map((w, wi) => {
          const groups = snapshot.groups.filter((g) => g.windowId === w.id);
          const blocks: { group: GroupInfo | null; tabs: TabInfo[] }[] = [];
          for (const t of w.tabs) {
            const g = t.groupId !== NO_GROUP ? groups.find((x) => x.id === t.groupId) ?? null : null;
            const last = blocks[blocks.length - 1];
            const samePin = !last || last.group || last.tabs[0]!.pinned === t.pinned;
            if (last && (last.group?.id ?? -1) === (g?.id ?? -1) && samePin) last.tabs.push(t);
            else blocks.push({ group: g, tabs: [t] });
          }
          return (
            <section key={w.id} className="mb-10" aria-label={`Window ${wi + 1}`}>
              <div className="mb-3 flex items-center gap-3">
                <h2 className="text-[15px] font-semibold">
                  {w.id === snapshot.currentWindowId ? 'This window' : `Window ${wi + 1}`}
                  <span className="num ml-2 font-normal text-muted">{plural(w.tabs.length, 'tab')}</span>
                </h2>
                <div className="h-px flex-1 bg-line" />
                <IconButton label="Window actions" onClick={(e) => menu.openFromButton(e.currentTarget, [
                  { label: 'Save as workspace', icon: <LayoutGrid size={14} />, onSelect: () => void saveWindow(w.id) },
                  { label: 'Switch to window', icon: <ExternalLink size={14} />, onSelect: () => void env.browser.focusWindow(w.id) },
                ])}>
                  <MoreHorizontal size={16} />
                </IconButton>
              </div>
              <div className="space-y-2.5">
                {blocks.map((b, bi) => {
                  const key = `${w.id}:${b.group?.id ?? 'loose' + bi}`;
                  const isCollapsed = collapsed.has(key);
                  const hex = b.group ? GROUP_HEX[b.group.color] : undefined;
                  return (
                    <div key={key} className="rounded-[18px] border border-line bg-surface shadow-card">
                      {b.group ? (
                        <button
                          type="button"
                          aria-expanded={!isCollapsed}
                          onClick={() =>
                            setCollapsed((s) => {
                              const n = new Set(s);
                              if (n.has(key)) n.delete(key);
                              else n.add(key);
                              return n;
                            })
                          }
                          className="flex w-full items-center gap-2.5 rounded-t-[18px] px-4 py-2.5 text-left"
                          style={{ background: tint(hex!, 10) }}
                        >
                          <ChevronRight size={14} className={`text-muted transition-transform ${isCollapsed ? '' : 'rotate-90'}`} />
                          <span className="tab-shape h-3.5 w-6" style={{ background: hex }} aria-hidden />
                          <span className="text-[14px] font-semibold">{b.group.title || 'Untitled group'}</span>
                          <span className="num text-[12px] text-muted">{b.tabs.length}</span>
                        </button>
                      ) : (
                        <div className="px-4 pt-2.5 pb-1 text-[12px] font-medium text-faint">{b.tabs.every((t) => t.pinned) ? 'Pinned' : 'Not in a group'}</div>
                      )}
                      {!isCollapsed && (
                        <div className="grid grid-cols-2 gap-x-2 px-2 py-1.5 max-lg:grid-cols-1">
                          {b.tabs.map((t) => {
                            const c = classifications.get(t.id);
                            const fav = favoriteKeys.has(normalizeUrl(t.url).key);
                            return (
                              <TabRow
                                key={t.id}
                                url={t.url}
                                title={t.title}
                                active={t.active && t.windowId === snapshot.focusedWindowId}
                                pinned={t.pinned}
                                audible={t.audible}
                                onActivate={() => void env.browser.activateTab(t.id)}
                                onContextMenu={(e) => {
                                  e.preventDefault();
                                  menu.openAt(e.clientX, e.clientY, tabMenu(t));
                                }}
                                sub={!b.group && c && c.category !== 'other' ? <span className="flex items-center gap-2"><CategoryBadge category={c.category} /><span className="truncate">{t.url.replace(/^https?:\/\/(www\.)?/, '')}</span></span> : undefined}
                                right={
                                  <>
                                    <IconButton size="sm" label={fav ? 'Remove from favorites' : 'Add to favorites'} onClick={() => void toggleFavorite(t)}>
                                      <Star size={14} className={fav ? 'fill-butter text-[#b8860b]' : ''} />
                                    </IconButton>
                                    <IconButton size="sm" label="More actions" onClick={(e) => menu.openFromButton(e.currentTarget, tabMenu(t))}>
                                      <MoreHorizontal size={14} />
                                    </IconButton>
                                  </>
                                }
                              />
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>
          );
        })}

      {snapshot.status === 'ready' && snapshot.tabs.length === 0 && (
        <div className="flex flex-col items-center rounded-[20px] border border-dashed border-line-strong py-16 text-center">
          <EmptyArt variant="empty" />
          <h2 className="display mt-3 text-[24px]">No open tabs</h2>
          <p className="mt-1 text-[14px] text-muted">Open some pages, or restore a saved session.</p>
        </div>
      )}

      <Dialog
        open={tidyOpen}
        onClose={() => {
          setTidyOpen(false);
          org.reset();
        }}
        title="Preview organization"
        width={680}
        description="Here’s how TabTidy would group your tabs. Untick anything you’d rather leave alone. Nothing is closed, and you can undo."
        footer={
          org.state.plan && org.state.plan.groups.length > 0 ? (
            <>
              <Button
                variant="ghost"
                onClick={() => {
                  setTidyOpen(false);
                  org.reset();
                }}
              >
                Cancel
              </Button>
              <Button variant="primary" onClick={applyTidy} busy={org.state.phase === 'applying'} disabled={!approvedCount(org.state).tabs}>
                Group {plural(approvedCount(org.state).tabs, 'tab')}
              </Button>
            </>
          ) : undefined
        }
      >
        <div className="scroll-area max-h-[60vh] pr-1">
          {(org.state.phase === 'planning' || org.state.phase === 'idle') && (
            <p className="flex items-center gap-2 py-6 text-[14px] text-muted">
              <Spinner /> Reading titles and addresses…
            </p>
          )}
          {org.state.phase === 'error' && <p className="py-4 text-[14px] text-coral-ink">{org.state.error}. Nothing was changed.</p>}
          {org.state.plan && org.state.plan.groups.length === 0 && <p className="py-4 text-[14px] text-muted">Nothing to group: each kind of tab has a single member, or they’re pinned or in groups you made.</p>}
          {org.state.plan && org.state.plan.groups.length > 0 && (
            <OrganizePreview plan={org.state.plan} tabsById={tabsById} excludedGroups={org.state.excludedGroups} excludedTabs={org.state.excludedTabs} onToggleGroup={org.toggleGroup} onToggleTab={org.toggleTab} />
          )}
        </div>
      </Dialog>

      <Dialog open={dupesOpen} onClose={() => setDupesOpen(false)} title="Duplicates" width={600}>
        <div className="scroll-area max-h-[65vh] pr-1">
          <DuplicatesPanel clusters={duplicates} />
        </div>
      </Dialog>
      {menu.node}
    </div>
  );
}

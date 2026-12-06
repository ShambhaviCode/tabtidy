import { useState } from 'react';
import { ArrowLeft, ArrowRight, ChevronDown, GripVertical, MoreHorizontal, Palette, Pencil, Plus, RefreshCw, Trash2, X } from 'lucide-react';
import { getEnv } from '@/app/env';
import type { AccentId, Workspace } from '@/types';
import { useData, useNow, plural, timeAgo } from '@/hooks/useApp';
import { Button, IconButton, Spinner } from '@/components/ui/primitives';
import { FaviconStack } from '@/components/ui/brand';
import { ACCENT_HEX, ACCENT_IDS } from '@/components/ui/tokens';
import { useDialogs, useMenu, useToast, type MenuItem } from '@/components/ui/overlays';
import { TabRow } from '@/components/TabBits';
import { EmptyArt } from '@/components/Illustrations';
import { sanitizeName } from '@/utils/id';

export function WorkspacesView({ header }: { header: (actions: React.ReactNode) => React.ReactNode }) {
  const env = getEnv();
  const data = useData();
  const toast = useToast();
  const { prompt, confirm } = useDialogs();
  const menu = useMenu();
  const now = useNow();
  const [expanded, setExpanded] = useState<string | null>(null);
  const [dragId, setDragId] = useState<string | null>(null);
  const [overId, setOverId] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const list = data.workspaces;

  const createFromWindow = async () => {
    const name = await prompt({ title: 'New workspace', description: 'Saves the tabs in this window. The window becomes this workspace.', label: 'Name', initial: '', confirmLabel: 'Create workspace' });
    if (!name) return;
    try {
      const ws = await env.ops.local.createWorkspaceFromWindow(name, env.tabs.getSnapshot().currentWindowId ?? undefined);
      toast({ message: `Created “${ws.name}” with ${plural(ws.tabs.length, 'tab')}` });
    } catch (err) {
      toast({ tone: 'error', message: err instanceof Error ? err.message : String(err) });
    }
  };
  const createEmpty = async () => {
    const name = await prompt({ title: 'Empty workspace', description: 'Add tabs to it later from All tabs, using the ⋯ menu on any tab.', label: 'Name', confirmLabel: 'Create workspace' });
    if (!name) return;
    await env.ops.local.createEmptyWorkspace(name);
  };

  const reorder = async (fromId: string, toId: string) => {
    if (fromId === toId) return;
    const next = [...list];
    const from = next.findIndex((w) => w.id === fromId);
    const to = next.findIndex((w) => w.id === toId);
    const [moved] = next.splice(from, 1);
    next.splice(to, 0, moved!);
    await env.repo.saveWorkspaces(next);
  };
  const move = async (id: string, delta: number) => {
    const i = list.findIndex((w) => w.id === id);
    const j = i + delta;
    if (j < 0 || j >= list.length) return;
    await reorder(id, list[j]!.id);
    requestAnimationFrame(() => document.querySelector<HTMLElement>(`[data-ws="${id}"] [data-ws-handle]`)?.focus());
  };

  const open = async (w: Workspace) => {
    setBusy(w.id);
    try {
      const r = await env.ops.openWorkspace(w.id);
      toast({ message: r.focusedExisting ? `Switched to ${w.name}` : `Opened ${w.name}: ${plural(r.opened, 'tab')}${r.failed.length ? `. ${r.failed.length} couldn’t open: ${r.failed.map((f) => f.reason).join(', ')}` : ''}` });
    } catch (err) {
      toast({ tone: 'error', message: err instanceof Error ? err.message : String(err) });
    } finally {
      setBusy(null);
    }
  };

  const rename = async (w: Workspace) => {
    const name = await prompt({ title: 'Rename workspace', label: 'Name', initial: w.name, confirmLabel: 'Rename' });
    if (!name) return;
    await env.repo.upsertWorkspace({ ...w, name: sanitizeName(name, w.name), updatedAt: Date.now() });
  };
  const setAccent = async (w: Workspace, accent: AccentId) => env.repo.upsertWorkspace({ ...w, accent, updatedAt: Date.now() });
  const remove = async (w: Workspace) => {
    const ok = await confirm({
      title: `Delete “${w.name}”?`,
      description: `This removes the saved workspace and its list of ${plural(w.tabs.length, 'tab')}. Open tabs stay open.`,
      confirmLabel: 'Delete workspace',
      tone: 'danger',
    });
    if (!ok) return;
    const index = list.findIndex((x) => x.id === w.id);
    await env.repo.deleteWorkspace(w.id);
    await env.repo.setOpenWorkspace(w.id, null);
    toast({
      message: `Deleted “${w.name}”`,
      action: {
        label: 'Undo',
        run: async () => {
          const cur = await env.repo.workspaces();
          cur.splice(index, 0, w);
          await env.repo.saveWorkspaces(cur);
        },
      },
    });
  };
  const sync = async (w: Workspace) => {
    const winId = data.openWorkspaces[w.id] ?? env.tabs.getSnapshot().currentWindowId;
    if (winId == null) return;
    const ok = await confirm({ title: `Update “${w.name}”?`, description: 'Replaces its saved tabs with the tabs open in its window right now.', confirmLabel: 'Update workspace', tone: 'primary' });
    if (!ok) return;
    const next = await env.ops.local.syncWorkspaceFromWindow(w.id, winId);
    toast({ message: `Updated “${w.name}”: ${plural(next.tabs.length, 'tab')}` });
  };
  const removeTab = async (w: Workspace, index: number) => {
    const tabs = w.tabs.filter((_, i) => i !== index);
    await env.repo.upsertWorkspace({ ...w, tabs, updatedAt: Date.now() });
  };

  const cardMenu = (w: Workspace, i: number): MenuItem[] => [
    { label: 'Rename', icon: <Pencil size={14} />, onSelect: () => void rename(w) },
    { label: 'Update from its window', icon: <RefreshCw size={14} />, onSelect: () => void sync(w) },
    ...ACCENT_IDS.map((a, k) => ({ label: `Color: ${ACCENT_HEX[a].label}`, icon: <span className="block h-3 w-3 rounded-full" style={{ background: ACCENT_HEX[a].fill }} />, onSelect: () => void setAccent(w, a), separatorBefore: k === 0, disabled: w.accent === a })),
    { label: 'Move earlier', icon: <ArrowLeft size={14} />, onSelect: () => void move(w.id, -1), disabled: i === 0, separatorBefore: true },
    { label: 'Move later', icon: <ArrowRight size={14} />, onSelect: () => void move(w.id, 1), disabled: i === list.length - 1 },
    { label: 'Delete', icon: <Trash2 size={14} />, danger: true, separatorBefore: true, onSelect: () => void remove(w) },
  ];

  return (
    <div>
      {header(
        <>
          <Button onClick={createEmpty} icon={<Plus size={15} />}>
            Empty workspace
          </Button>
          <Button variant="primary" onClick={createFromWindow} icon={<Plus size={15} />}>
            From this window
          </Button>
        </>,
      )}

      {list.length === 0 ? (
        <div className="flex flex-col items-center rounded-[24px] border border-dashed border-line-strong py-16 text-center">
          <EmptyArt variant="workspaces" />
          <h2 className="display mt-4 text-[26px]">Keep your contexts apart</h2>
          <p className="mt-2 max-w-[420px] text-[14px] text-muted">A workspace is a named set of tabs, like “Thesis” or “Job hunt”. Open it and its tabs come back in their own window; switch away and they’re out of sight.</p>
          <Button variant="primary" className="mt-5" onClick={createFromWindow} icon={<Plus size={15} />}>
            Save this window as a workspace
          </Button>
        </div>
      ) : (
        <>
          <p className="mb-4 text-[13px] text-faint">Drag cards to reorder, or focus a card’s handle and use Alt + arrow keys.</p>
          <ul className="grid grid-cols-[repeat(auto-fill,minmax(300px,1fr))] gap-5">
            {list.map((w, i) => {
              const accent = ACCENT_HEX[w.accent];
              const isOpen = data.openWorkspaces[w.id] !== undefined;
              const isExpanded = expanded === w.id;
              return (
                <li
                  key={w.id}
                  data-ws={w.id}
                  draggable
                  onDragStart={(e) => {
                    setDragId(w.id);
                    e.dataTransfer.effectAllowed = 'move';
                    e.dataTransfer.setData('text/plain', w.id);
                  }}
                  onDragOver={(e) => {
                    e.preventDefault();
                    if (overId !== w.id) setOverId(w.id);
                  }}
                  onDragLeave={() => setOverId((o) => (o === w.id ? null : o))}
                  onDrop={(e) => {
                    e.preventDefault();
                    if (dragId) void reorder(dragId, w.id);
                    setDragId(null);
                    setOverId(null);
                  }}
                  onDragEnd={() => {
                    setDragId(null);
                    setOverId(null);
                  }}
                  onContextMenu={(e) => {
                    e.preventDefault();
                    menu.openAt(e.clientX, e.clientY, cardMenu(w, i));
                  }}
                  className={`group/card relative pt-[14px] transition-[opacity,transform] duration-200 ${dragId === w.id ? 'scale-[0.98] opacity-40' : ''} ${overId === w.id && dragId !== w.id ? 'translate-y-1' : ''}`}
                >
                  {/* folder tab carrying the accent */}
                  <span className="tab-shape absolute top-0 left-5 h-[18px] w-[110px]" style={{ background: accent.fill }} aria-hidden />
                  <article
                    className={`relative flex h-full flex-col rounded-[20px] rounded-tl-[6px] shadow-card transition-[box-shadow,transform] duration-200 hover:-translate-y-0.5 hover:shadow-pop ${overId === w.id && dragId !== w.id ? 'ring-2 ring-cobalt' : ''}`}
                    style={{ background: accent.fill, color: accent.ink }}
                  >
                    <div className="flex items-start gap-2 px-5 pt-4">
                      <button
                        type="button"
                        data-ws-handle
                        aria-label={`Reorder ${w.name}. Use Alt plus arrow keys.`}
                        className="-ml-2 mt-2 cursor-grab rounded-[6px] p-0.5 opacity-0 group-hover/card:opacity-100 focus-visible:opacity-100 active:cursor-grabbing"
                        onKeyDown={(e) => {
                          if (e.altKey && (e.key === 'ArrowLeft' || e.key === 'ArrowUp')) {
                            e.preventDefault();
                            void move(w.id, -1);
                          } else if (e.altKey && (e.key === 'ArrowRight' || e.key === 'ArrowDown')) {
                            e.preventDefault();
                            void move(w.id, 1);
                          }
                        }}
                      >
                        <GripVertical size={15} />
                      </button>
                      <div className="min-w-0 flex-1">
                        <h2 className="display-x line-clamp-2 text-[42px] break-words">{w.name}</h2>
                        <p className="num mt-2 text-[13px] opacity-70">
                          {plural(w.tabs.length, 'tab')}, last opened {timeAgo(w.lastOpenedAt ?? w.createdAt, now)}
                        </p>
                      </div>
                      <IconButton label={`Actions for ${w.name}`} className="!text-current hover:!bg-black/10" onClick={(e) => menu.openFromButton(e.currentTarget, cardMenu(w, i))}>
                        <MoreHorizontal size={17} />
                      </IconButton>
                    </div>
                    <div className="mt-4 flex items-center gap-3 px-5">
                      {w.tabs.length ? <FaviconStack urls={w.tabs.map((t) => t.url)} max={6} size={18} /> : <span className="text-[13px] text-faint">No tabs yet</span>}
                      {isOpen && <span className="ml-auto inline-flex items-center gap-1.5 rounded-full bg-white/80 px-2 py-0.5 text-[11px] font-semibold text-ink">Open now</span>}
                    </div>
                    {isExpanded && (
                      <div className="mx-3 mt-3 rounded-[14px] bg-surface p-1.5 text-fg animate-fade">
                        {w.tabs.length === 0 && <p className="px-2 py-2 text-[13px] text-muted">Empty. Add tabs from All tabs with the ⋯ menu.</p>}
                        {w.tabs.map((t, k) => (
                          <TabRow
                            key={k}
                            url={t.url}
                            title={t.title}
                            pinned={t.pinned}
                            dense
                            onActivate={() => void env.browser.createTab({ url: t.url, active: true })}
                            right={
                              <IconButton size="sm" label={`Remove ${t.title} from workspace`} onClick={() => void removeTab(w, k)}>
                                <X size={13} />
                              </IconButton>
                            }
                          />
                        ))}
                      </div>
                    )}
                    <div className="mt-auto flex items-center gap-2 px-3 pt-4 pb-3">
                      <Button size="sm" variant="secondary" className="!border-transparent !bg-white !text-ink" onClick={() => void open(w)} disabled={busy === w.id || (!w.tabs.length && !isOpen)}>
                        {busy === w.id ? <Spinner /> : null}
                        {isOpen ? 'Switch to' : 'Open'}
                      </Button>
                      <Button size="sm" variant="ghost" className="!text-current hover:!bg-black/10" onClick={() => setExpanded(isExpanded ? null : w.id)} aria-expanded={isExpanded}>
                        {isExpanded ? 'Hide tabs' : 'Show tabs'}
                        <ChevronDown size={14} className={`transition-transform ${isExpanded ? 'rotate-180' : ''}`} />
                      </Button>
                      <IconButton label="Change color" className="ml-auto !text-current hover:!bg-black/10" onClick={(e) => menu.openFromButton(e.currentTarget, ACCENT_IDS.map((a) => ({ label: ACCENT_HEX[a].label, icon: <span className="block h-3 w-3 rounded-full" style={{ background: ACCENT_HEX[a].fill }} />, onSelect: () => void setAccent(w, a), disabled: w.accent === a })))}>
                        <Palette size={15} />
                      </IconButton>
                    </div>
                  </article>
                </li>
              );
            })}
          </ul>
        </>
      )}
      {menu.node}
    </div>
  );
}

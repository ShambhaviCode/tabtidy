import { useCallback, useEffect, useState } from 'react';
import { ChevronRight, MoreHorizontal, Pencil, RotateCcw, Save, Trash2 } from 'lucide-react';
import { getEnv } from '@/app/env';
import type { Session } from '@/types';
import type { RecentlyClosedItem } from '@/services/browser/types';
import { useData, useNow, plural, timeAgo } from '@/hooks/useApp';
import { Button, IconButton, Spinner } from '@/components/ui/primitives';
import { FaviconStack, Favicon } from '@/components/ui/brand';
import { useDialogs, useMenu, useToast } from '@/components/ui/overlays';
import { TabRow } from '@/components/TabBits';
import { EmptyArt } from '@/components/Illustrations';
import { defaultSessionName } from '@/services/ops/operations';

const SOURCE_LABEL: Record<Session['source'], string> = {
  manual: 'Saved by you',
  auto: 'Automatic',
  'before-restart': 'Before restart',
  'before-organize': 'Before tidy',
};

export function SessionsView({ header }: { header: (actions: React.ReactNode) => React.ReactNode }) {
  const env = getEnv();
  const data = useData();
  const toast = useToast();
  const { prompt, confirm } = useDialogs();
  const menu = useMenu();
  const now = useNow();
  const [open, setOpen] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const saveNow = async () => {
    const name = await prompt({ title: 'Save all windows', description: 'Saves every open window, its tab groups and pinned tabs. Private windows are skipped.', label: 'Name', initial: defaultSessionName(Date.now()), confirmLabel: 'Save session' });
    if (!name) return;
    try {
      const s = await env.ops.local.saveSession(name, 'all-windows');
      toast({ message: `Saved “${s.name}”` });
    } catch (err) {
      toast({ tone: 'error', message: err instanceof Error ? err.message : String(err) });
    }
  };

  const restore = async (s: Session, newWindow: boolean) => {
    const n = s.windows.reduce((k, w) => k + w.tabs.length, 0);
    if (n > 25 && !(await confirm({ title: `Open ${n} tabs?`, description: 'Tabs that are already open are skipped, so restoring twice won’t create copies.', confirmLabel: `Restore ${n} tabs`, tone: 'primary' }))) return;
    setBusy(s.id);
    try {
      const r = await env.ops.restoreSession(s.id, newWindow);
      const parts = [`Restored ${plural(r.opened, 'tab')}`];
      if (r.skippedAlreadyOpen) parts.push(`skipped ${r.skippedAlreadyOpen} already open`);
      if (r.failed.length) parts.push(`${r.failed.length} couldn’t open (${[...new Set(r.failed.map((f) => f.reason))].join('; ')})`);
      toast({ message: parts.join(', '), tone: r.failed.length && !r.opened ? 'error' : 'default' });
    } catch (err) {
      toast({ tone: 'error', message: err instanceof Error ? err.message : String(err) });
    } finally {
      setBusy(null);
    }
  };

  const rename = async (s: Session) => {
    const name = await prompt({ title: 'Rename session', label: 'Name', initial: s.name, confirmLabel: 'Rename' });
    if (name) await env.repo.updateSession(s.id, { name: name.slice(0, 80) });
  };
  const remove = async (s: Session) => {
    const ok = await confirm({ title: `Delete “${s.name}”?`, description: 'This removes the saved snapshot. It doesn’t affect any open tabs.', confirmLabel: 'Delete session', tone: 'danger' });
    if (!ok) return;
    await env.repo.deleteSession(s.id);
    toast({ message: 'Session deleted', action: { label: 'Undo', run: async () => env.repo.addSession(s) } });
  };

  const groups: { title: string; items: Session[] }[] = [
    { title: 'Saved by you', items: data.sessions.filter((s) => s.source === 'manual') },
    { title: 'Kept automatically', items: data.sessions.filter((s) => s.source !== 'manual') },
  ];

  return (
    <div>
      {header(
        <Button variant="primary" icon={<Save size={15} />} onClick={saveNow}>
          Save all windows
        </Button>,
      )}
      {data.sessions.length === 0 && (
        <div className="flex flex-col items-center rounded-[24px] border border-dashed border-line-strong py-16 text-center">
          <EmptyArt variant="sessions" />
          <h2 className="display mt-4 text-[26px]">No sessions yet</h2>
          <p className="mt-2 max-w-[420px] text-[14px] text-muted">Save everything you have open before a big context switch. After your next browser restart, what you had open will also appear here.</p>
        </div>
      )}
      {groups.map(
        (g) =>
          g.items.length > 0 && (
            <section key={g.title} className="mb-8">
              <h2 className="mb-3 text-[15px] font-semibold">{g.title}</h2>
              <ul className="space-y-2">
                {g.items.map((s) => {
                  const tabs = s.windows.flatMap((w) => w.tabs);
                  const expanded = open === s.id;
                  return (
                    <li key={s.id} className="rounded-[18px] border border-line bg-surface shadow-card">
                      <div className="flex items-center gap-3 px-4 py-3">
                        <button type="button" onClick={() => setOpen(expanded ? null : s.id)} aria-expanded={expanded} className="flex min-w-0 flex-1 items-center gap-3 text-left">
                          <ChevronRight size={15} className={`shrink-0 text-faint transition-transform ${expanded ? 'rotate-90' : ''}`} />
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-[15px] font-semibold">{s.name}</span>
                            <span className="num block text-[13px] text-muted">
                              {plural(tabs.length, 'tab')} in {plural(s.windows.length, 'window')}, {timeAgo(s.createdAt, now)}
                              {s.source !== 'manual' && !s.name.startsWith(SOURCE_LABEL[s.source]) && <span className="ml-2 rounded-full bg-sunken px-2 py-0.5 text-[11px]">{SOURCE_LABEL[s.source]}</span>}
                            </span>
                          </span>
                          <FaviconStack urls={tabs.map((t) => t.url)} max={5} />
                        </button>
                        <Button size="sm" onClick={() => void restore(s, true)} disabled={busy === s.id}>
                          {busy === s.id ? <Spinner /> : <RotateCcw size={14} />}
                          Restore
                        </Button>
                        <IconButton
                          label={`Actions for ${s.name}`}
                          onClick={(e) =>
                            menu.openFromButton(e.currentTarget, [
                              { label: 'Restore into this window', icon: <RotateCcw size={14} />, onSelect: () => void restore(s, false) },
                              { label: 'Rename', icon: <Pencil size={14} />, onSelect: () => void rename(s) },
                              { label: 'Delete', icon: <Trash2 size={14} />, danger: true, separatorBefore: true, onSelect: () => void remove(s) },
                            ])
                          }
                        >
                          <MoreHorizontal size={16} />
                        </IconButton>
                      </div>
                      {expanded && (
                        <div className="border-t border-line px-3 py-2 animate-fade">
                          {s.windows.map((w, wi) => (
                            <div key={wi} className="py-1">
                              {s.windows.length > 1 && <p className="px-2 pb-1 text-[12px] font-medium text-faint">Window {wi + 1}</p>}
                              <div className="grid grid-cols-2 gap-x-2 max-lg:grid-cols-1">
                                {w.tabs.map((t, ti) => (
                                  <TabRow key={ti} url={t.url} title={t.title} pinned={t.pinned} dense onActivate={() => void env.browser.createTab({ url: t.url, active: true }).catch((err) => toast({ tone: 'error', message: String(err?.message ?? err) }))} />
                                ))}
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
            </section>
          ),
      )}
      {menu.node}
    </div>
  );
}

export function RecentlyClosedView({ header }: { header: React.ReactNode }) {
  const env = getEnv();
  const toast = useToast();
  const now = useNow();
  const [items, setItems] = useState<RecentlyClosedItem[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setItems(await env.browser.getRecentlyClosed(25));
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  }, [env.browser]);

  useEffect(() => {
    void load();
    const onFocus = () => void load();
    window.addEventListener('focus', onFocus);
    return () => window.removeEventListener('focus', onFocus);
  }, [load]);

  return (
    <div>
      {header}
      {error && (
        <p className="rounded-[14px] bg-sunken p-4 text-[14px] text-muted" role="alert">
          Couldn’t read recently closed tabs: {error}
        </p>
      )}
      {!items && !error && (
        <div className="space-y-2">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="skeleton h-14 rounded-[14px]" />
          ))}
        </div>
      )}
      {items && items.length === 0 && <p className="text-[14px] text-muted">Nothing closed recently. Closed tabs show up here, newest first.</p>}
      {items && items.length > 0 && (
        <ul className="divide-y divide-line rounded-[18px] border border-line bg-surface shadow-card">
          {items.map((it) => (
            <li key={it.sessionId} className="flex items-center gap-3 px-4 py-2.5">
              {it.url ? <Favicon url={it.url} size={18} /> : <span className="tab-shape h-3.5 w-6 bg-line-strong" />}
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[14px] font-medium">{it.kind === 'window' ? `Window: ${plural(it.tabCount ?? 0, 'tab')}` : it.title}</span>
                <span className="block truncate text-[12px] text-muted">{it.kind === 'window' ? `Including “${it.title}”` : it.url}</span>
              </span>
              <span className="num shrink-0 text-[12px] text-faint">{timeAgo(it.closedAt, now)}</span>
              <Button
                size="sm"
                variant="ghost"
                onClick={async () => {
                  try {
                    await env.browser.restoreClosed(it.sessionId);
                    toast({ message: it.kind === 'window' ? 'Window restored' : 'Tab restored' });
                    void load();
                  } catch (err) {
                    toast({ tone: 'error', message: err instanceof Error ? err.message : String(err) });
                  }
                }}
              >
                Restore
              </Button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

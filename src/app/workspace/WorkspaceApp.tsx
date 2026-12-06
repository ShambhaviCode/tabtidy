import { useEffect, useMemo, useState } from 'react';
import { AppWindow, History, LayoutGrid, Lock, Search, Settings as SettingsIcon, Sparkle, Star, Undo2 } from 'lucide-react';
import { getEnv } from '@/app/env';
import { useApplyPreferences, useData, useDuplicates, useTabs, plural } from '@/hooks/useApp';
import { duplicateCount } from '@/features/duplicates/duplicates';
import { Button, Kbd } from '@/components/ui/primitives';
import { Logo } from '@/components/ui/brand';
import { CommandPalette } from '@/components/CommandPalette';
import { AllTabsView } from './views/AllTabsView';
import { WorkspacesView } from './views/WorkspacesView';
import { RecentlyClosedView, SessionsView } from './views/SessionsView';
import { FavoritesView } from './views/FavoritesView';
import { SettingsView } from './views/SettingsView';

export type Route = 'all' | 'workspaces' | 'sessions' | 'recent' | 'favorites' | 'settings';

const NAV: { id: Route; label: string; icon: typeof AppWindow }[] = [
  { id: 'all', label: 'All tabs', icon: AppWindow },
  { id: 'workspaces', label: 'Workspaces', icon: LayoutGrid },
  { id: 'sessions', label: 'Saved sessions', icon: History },
  { id: 'recent', label: 'Recently closed', icon: Undo2 },
  { id: 'favorites', label: 'Favorites', icon: Star },
];

function readRoute(): { route: Route; welcome: boolean } {
  const h = window.location.hash.replace('#', '');
  if (h === 'welcome') return { route: 'all', welcome: true };
  const known: Route[] = ['all', 'workspaces', 'sessions', 'recent', 'favorites', 'settings'];
  return { route: (known as string[]).includes(h) ? (h as Route) : 'all', welcome: false };
}

export function WorkspaceApp({ embedded = false }: { embedded?: boolean } = {}) {
  const env = getEnv();
  const data = useData();
  useApplyPreferences(data.settings);
  const snapshot = useTabs();
  const dupes = useDuplicates(snapshot.tabs);
  const [{ route, welcome }, setRouteState] = useState(readRoute);
  const [searchOpen, setSearchOpen] = useState(false);
  const [tidyRequest, setTidyRequest] = useState(0);

  const setRoute = (r: Route) => {
    history.replaceState(null, '', `#${r}`);
    setRouteState({ route: r, welcome: false });
  };

  useEffect(() => {
    const onHash = () => setRouteState(readRoute());
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const typing = (e.target as HTMLElement)?.closest('input, textarea, select, [contenteditable]');
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen((v) => !v);
      } else if (e.key === '/' && !typing && !document.querySelector('dialog[open]')) {
        e.preventDefault();
        setSearchOpen(true);
      }
    };
    window.addEventListener('keydown', onKey);
    // Re-sync with the browser whenever the page comes back into view.
    const onVis = () => document.visibilityState === 'visible' && void env.tabs.reconcile().catch(() => undefined);
    document.addEventListener('visibilitychange', onVis);
    return () => {
      window.removeEventListener('keydown', onKey);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, [env.tabs]);

  const windows = useMemo(() => new Set(snapshot.tabs.map((t) => t.windowId)).size, [snapshot.tabs]);
  const counts: Partial<Record<Route, number>> = {
    all: snapshot.tabs.length,
    workspaces: data.workspaces.length,
    sessions: data.sessions.length,
    favorites: data.favorites.length,
  };

  return (
    <div className={`flex bg-bg text-fg ${embedded ? 'h-full' : 'min-h-screen'}`}>
      <aside className={`flex w-[248px] shrink-0 flex-col border-r border-line px-3 py-5 max-md:hidden ${embedded ? 'h-full overflow-y-auto' : 'sticky top-0 h-screen'}`}>
        <div className="px-2">
          <Logo />
        </div>
        <button type="button" onClick={() => setSearchOpen(true)} className="mt-6 flex h-9 items-center gap-2 rounded-[10px] border border-line bg-surface px-2.5 text-[13px] text-muted shadow-card hover:border-line-strong">
          <Search size={15} />
          <span className="flex-1 text-left">Search</span>
          <Kbd>{/Mac|iPhone|iPad/.test(navigator.platform) ? '⌘K' : 'Ctrl K'}</Kbd>
        </button>
        <nav className="mt-5 space-y-0.5" aria-label="Sections">
          {NAV.map((n, i) => (
            <NavItem key={n.id} index={i + 1} active={route === n.id} onClick={() => setRoute(n.id)} icon={<n.icon size={17} />} label={n.label} count={counts[n.id]} />
          ))}
        </nav>
        <div className="mt-auto space-y-0.5">
          <NavItem active={route === 'settings'} onClick={() => setRoute('settings')} icon={<SettingsIcon size={17} />} label="Settings" />
          <div className="mt-3 flex gap-2.5 rounded-[12px] bg-sunken px-3 py-2.5 text-[12px] leading-snug text-muted">
            <Lock size={14} className="mt-0.5 shrink-0" />
            <span>Your tabs never leave this computer. No account, no tracking.</span>
          </div>
          {env.mode === 'demo' && <p className="px-2 pt-2 text-[11px] text-faint">Demo mode with sample tabs. Changes aren’t saved.</p>}
        </div>
      </aside>

      <div className={`min-w-0 flex-1 ${embedded ? 'h-full overflow-y-auto' : ''}`}>
        {/* compact nav for narrow windows */}
        <div className="flex items-center gap-1 overflow-x-auto border-b border-line px-4 py-2 md:hidden">
          {[...NAV, { id: 'settings' as Route, label: 'Settings', icon: SettingsIcon }].map((n) => (
            <button key={n.id} type="button" onClick={() => setRoute(n.id)} className={`shrink-0 rounded-[9px] px-2.5 py-1.5 text-[13px] ${route === n.id ? 'bg-surface font-semibold shadow-card' : 'text-muted'}`}>
              {n.label}
            </button>
          ))}
        </div>
        <main className="mx-auto max-w-[1080px] px-8 py-8 max-md:px-4">
          {welcome && <WelcomeBanner onTidy={() => setTidyRequest((n) => n + 1)} />}
          {route === 'all' && (
            <AllTabsView
              header={
                <PageHeader
                  title="All tabs"
                  meta={snapshot.status === 'ready' ? `${plural(snapshot.tabs.length, 'tab')} across ${plural(windows, 'window')}. Updated as you browse.` : 'Reading your tabs…'}
                  actions={
                    <Button variant="primary" icon={<Sparkle size={15} />} onClick={() => setTidyRequest((n) => n + 1)} disabled={snapshot.status !== 'ready'}>
                      Tidy tabs
                    </Button>
                  }
                />
              }
              tidyRequest={tidyRequest}
              duplicates={dupes}
              duplicateCount={duplicateCount(dupes)}
            />
          )}
          {route === 'workspaces' && <WorkspacesView header={(actions) => <PageHeader title="Workspaces" meta="Named sets of tabs you can switch between. Each opens in its own window." actions={actions} />} />}
          {route === 'sessions' && <SessionsView header={(actions) => <PageHeader title="Saved sessions" meta="Snapshots of your windows. TabTidy also keeps what was open before each browser restart." actions={actions} />} />}
          {route === 'recent' && <RecentlyClosedView header={<PageHeader title="Recently closed" meta="Tabs and windows Chrome remembers closing. Restoring brings back their history too." />} />}
          {route === 'favorites' && <FavoritesView header={<PageHeader title="Favorites" meta="Pages you starred from All tabs. Kept on this computer only." />} />}
          {route === 'settings' && <SettingsView header={<PageHeader title="Settings" meta="Stored locally. Nothing here is sent anywhere." />} />}
        </main>
      </div>
      {searchOpen && <CommandPalette onClose={() => setSearchOpen(false)} />}
    </div>
  );
}

function NavItem({ active, onClick, icon, label, count, index }: { active: boolean; onClick: () => void; icon: React.ReactNode; label: string; count?: number; index?: number }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-current={active ? 'page' : undefined}
      className={`flex h-9 w-full items-center gap-2.5 rounded-[10px] px-2.5 text-[14px] transition-colors ${active ? 'bg-surface font-semibold text-fg shadow-card' : 'text-muted hover:bg-sunken hover:text-fg'}`}
    >
      {index !== undefined ? <span className={`kicker w-5 text-left ${active ? 'text-coral-ink' : 'text-faint'}`}>{String(index).padStart(2, '0')}</span> : <span className={active ? 'text-coral-ink' : ''}>{icon}</span>}
      <span className="flex-1 text-left">{label}</span>
      {count !== undefined && count > 0 && <span className="num text-[12px] font-normal text-faint">{count}</span>}
    </button>
  );
}

const SECTION_NO: Record<string, string> = { 'All tabs': '01', Workspaces: '02', 'Saved sessions': '03', 'Recently closed': '04', Favorites: '05', Settings: '06' };

export function PageHeader({ title, meta, actions }: { title: string; meta?: React.ReactNode; actions?: React.ReactNode }) {
  const no = SECTION_NO[title];
  return (
    <header className="relative mb-9 flex flex-wrap items-end gap-x-6 gap-y-4 border-b-2 border-fg pb-5">
      <div className="min-w-0 flex-1">
        {no && <span className="kicker block text-coral-ink">{no}</span>}
        <h1 className="display-x mt-1 text-[clamp(56px,8vw,104px)]">{title}</h1>
        {meta && <p className="mt-3 max-w-[560px] text-[14px] text-muted">{meta}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </header>
  );
}

function WelcomeBanner({ onTidy }: { onTidy: () => void }) {
  const [hidden, setHidden] = useState(false);
  if (hidden) return null;
  return (
    <section className="mb-8 grid grid-cols-[1fr_auto] items-center gap-6 rounded-[24px] bg-[#24232b] p-7 text-[#faf8f3] max-md:grid-cols-1">
      <div>
        <h2 className="display text-[30px]">TabTidy is ready.</h2>
        <p className="mt-2 max-w-[520px] text-[14px] leading-relaxed text-[#cfcbd4]">
          Everything happens on this computer. Tidy groups your tabs in Chrome’s tab strip, Duplicates finds pages open twice, and Workspaces keep a set of tabs to come back to. Pin TabTidy from the puzzle icon in your toolbar for one-click access.
        </p>
      </div>
      <div className="flex gap-2">
        <Button variant="primary" onClick={onTidy}>
          Tidy my tabs
        </Button>
        <button type="button" className="rounded-[11px] px-3 text-[14px] text-[#cfcbd4] hover:bg-white/10" onClick={() => setHidden(true)}>
          Dismiss
        </button>
      </div>
    </section>
  );
}

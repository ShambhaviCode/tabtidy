import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, ChevronDown, Lock, RotateCw, X } from 'lucide-react';
import { getEnv } from '@/app/env';
import type { GroupInfo, TabInfo } from '@/types';
import { NO_GROUP } from '@/types';
import { useApplyPreferences, useData, useTabs, plural } from '@/hooks/useApp';
import { Favicon, LogoMark } from '@/components/ui/brand';
import { GROUP_HEX } from '@/components/ui/tokens';
import { displayUrl, hostnameOf } from '@/utils/url';
import { PopupApp } from '@/app/popup/PopupApp';
import { WorkspaceApp } from '@/app/workspace/WorkspaceApp';

/**
 * A working mini browser for the landing page and `npm run dev`.
 * Everything runs against the in-memory browser: the tab strip is live, so
 * tidying in the popup visibly turns tabs into coloured groups, closing
 * duplicates removes them, restoring a session opens a new window, and the
 * workspace page opens full size in its own tab.
 */
export function DemoBrowser() {
  const env = getEnv();
  const snapshot = useTabs();
  const data = useData();
  useApplyPreferences(data.settings);
  const wide = useWide();
  const [popupOpen, setPopupOpen] = useState(false);
  const [everOpened, setEverOpened] = useState(false);
  const [view, setView] = useState<'page' | 'workspace'>('page');
  const [workspaceKey, setWorkspaceKey] = useState(0);
  const popupRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);

  const windowId = snapshot.focusedWindowId ?? snapshot.currentWindowId ?? snapshot.windows[0]?.id ?? null;
  const tabs = useMemo(() => snapshot.tabs.filter((t) => t.windowId === windowId), [snapshot.tabs, windowId]);
  const groups = useMemo(() => new Map(snapshot.groups.filter((g) => g.windowId === windowId).map((g) => [g.id, g])), [snapshot.groups, windowId]);
  const active = tabs.find((t) => t.active) ?? tabs[0];

  // Keep the popup's "current window" in step with the window on screen.
  useEffect(() => {
    if (windowId !== null) env.tabs.setCurrentWindow(windowId);
  }, [windowId, env.tabs]);

  // Open the popup at the start on roomy screens so visitors see it straight away.
  useEffect(() => {
    if (snapshot.status === 'ready' && window.innerWidth >= 760 && !everOpened) {
      setPopupOpen(true);
      setEverOpened(true);
    }
  }, [snapshot.status]); // eslint-disable-line react-hooks/exhaustive-deps

  // The real popup closes when you switch tabs; so does this one.
  const lastActive = useRef<number | undefined>(undefined);
  useEffect(() => {
    if (lastActive.current !== undefined && active && active.id !== lastActive.current) {
      setPopupOpen(false);
      setView('page');
    }
    lastActive.current = active?.id;
  }, [active?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  // "Open workspace" from the popup (or Settings) opens the full page as a tab.
  useEffect(() => {
    (window as unknown as { __tabtidyDemoShell?: boolean }).__tabtidyDemoShell = true;
    const onOpen = (e: Event) => {
      const hash = (e as CustomEvent<string>).detail;
      history.replaceState(null, '', hash ? `#${hash}` : '#all');
      setWorkspaceKey((k) => k + 1);
      setView('workspace');
      setPopupOpen(false);
    };
    window.addEventListener('tabtidy:open-workspace', onOpen);
    return () => window.removeEventListener('tabtidy:open-workspace', onOpen);
  }, []);

  // Clicking outside closes the popup, like Chrome.
  useEffect(() => {
    if (!popupOpen) return;
    const onDown = (e: MouseEvent) => {
      const t = e.target as Node;
      if (popupRef.current?.contains(t) || buttonRef.current?.contains(t)) return;
      if ((t as Element).closest?.('dialog, [role=menu], [role=dialog]')) return;
      setPopupOpen(false);
    };
    window.addEventListener('mousedown', onDown);
    return () => window.removeEventListener('mousedown', onDown);
  }, [popupOpen]);

  const windows = snapshot.windows;

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-bg text-fg">
      {/* ---- tab strip ---- */}
      <div className="flex items-end gap-1 bg-[color-mix(in_oklab,var(--tt-sunken)_70%,var(--tt-line))] px-2 pt-2">
        {windows.length > 1 && (
          <label className="mb-1.5 mr-1 flex shrink-0 items-center gap-1 rounded-[8px] bg-surface/70 px-2 py-1 text-[12px] font-medium text-muted" title="Switch window">
            <select
              aria-label="Window"
              className="cursor-pointer appearance-none bg-transparent pr-4 outline-none"
              value={windowId ?? ''}
              onChange={(e) => void env.browser.focusWindow(Number(e.target.value))}
            >
              {windows.map((w, i) => (
                <option key={w.id} value={w.id}>
                  Window {i + 1}
                </option>
              ))}
            </select>
            <ChevronDown size={12} className="-ml-4 pointer-events-none" />
          </label>
        )}
        <TabStrip
          tabs={tabs}
          groups={groups}
          activeId={view === 'workspace' ? -1 : active?.id}
          compact={!wide}
          onActivate={(t) => {
            setView('page');
            void env.browser.activateTab(t.id);
          }}
          onClose={(t) => void env.browser.closeTabs([t.id])}
          onToggleGroup={(g) => void env.browser.updateGroup(g.id, { collapsed: !g.collapsed })}
          workspaceTab={view === 'workspace' || workspaceKey > 0 ? { active: view === 'workspace', onActivate: () => setView('workspace'), onClose: () => { setWorkspaceKey(0); setView('page'); } } : null}
        />
      </div>

      {/* ---- toolbar ---- */}
      <div className="relative z-20 flex items-center gap-1.5 border-b border-line bg-surface px-2 py-1.5">
        <span className="hidden items-center gap-0.5 text-faint sm:flex" aria-hidden>
          <ArrowLeft size={16} className="m-1" />
          <ArrowRight size={16} className="m-1" />
          <RotateCw size={15} className="m-1" />
        </span>
        <div className="flex min-w-0 flex-1 items-center gap-2 rounded-full bg-sunken px-3 py-1.5 text-[13px] text-muted">
          <Lock size={12} className="shrink-0" />
          <span className="truncate">{view === 'workspace' ? 'TabTidy workspace' : active ? displayUrl(active.url) : ''}</span>
        </div>
        <div className="relative">
          <button
            ref={buttonRef}
            type="button"
            onClick={() => {
              setPopupOpen((v) => !v);
              setEverOpened(true);
            }}
            aria-expanded={popupOpen}
            aria-label="Open TabTidy"
            title="TabTidy"
            className={`flex h-9 w-9 items-center justify-center rounded-full transition-colors ${popupOpen ? 'bg-sunken' : 'hover:bg-sunken'}`}
          >
            <LogoMark size={22} />
          </button>
          {!everOpened && snapshot.status === 'ready' && (
            <span className="pointer-events-none absolute top-full right-0 mt-2 w-max rounded-[10px] bg-[#24232b] px-3 py-1.5 text-[12px] font-medium text-[#faf8f3] shadow-pop animate-pop-in">
              Click to open TabTidy
              <span className="absolute -top-1 right-3.5 h-2 w-2 rotate-45 bg-[#24232b]" />
            </span>
          )}
          {!everOpened && <span className="pointer-events-none absolute top-1 right-1 h-2.5 w-2.5 animate-ping rounded-full bg-coral" />}
        </div>
      </div>

      {/* ---- page area ---- */}
      <div className="relative min-h-0 flex-1">
        {view === 'workspace' ? (
          <div className="absolute inset-0 overflow-hidden" key={workspaceKey}>
            <WorkspaceApp embedded />
          </div>
        ) : (
          <SamplePage tab={active} group={active && active.groupId !== NO_GROUP ? groups.get(active.groupId) : undefined} count={tabs.length} />
        )}

        {popupOpen && (
          <div
            ref={popupRef}
            className="absolute top-1.5 right-1.5 z-30 max-h-[calc(100%-12px)] w-[380px] max-w-[calc(100%-12px)] overflow-y-auto rounded-[14px] border border-line bg-bg shadow-pop animate-pop-in"
            role="dialog"
            aria-label="TabTidy popup"
          >
            <PopupApp />
          </div>
        )}
      </div>
    </div>
  );
}

function useWide() {
  const [wide, setWide] = useState(() => window.innerWidth >= 640);
  useEffect(() => {
    const on = () => setWide(window.innerWidth >= 640);
    window.addEventListener('resize', on);
    return () => window.removeEventListener('resize', on);
  }, []);
  return wide;
}

/** Chrome-like tab strip, including groups that collapse when their chip is clicked. */
function TabStrip({
  tabs,
  groups,
  activeId,
  compact,
  onActivate,
  onClose,
  onToggleGroup,
  workspaceTab,
}: {
  tabs: TabInfo[];
  groups: Map<number, GroupInfo>;
  activeId: number | undefined;
  compact: boolean;
  onActivate: (t: TabInfo) => void;
  onClose: (t: TabInfo) => void;
  onToggleGroup: (g: GroupInfo) => void;
  workspaceTab: { active: boolean; onActivate: () => void; onClose: () => void } | null;
}) {
  const stripRef = useRef<HTMLDivElement>(null);
  const [stripW, setStripW] = useState(800);
  useEffect(() => {
    const el = stripRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setStripW(el.clientWidth));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  // Like Chrome, tabs shrink to fit; below a minimum the strip scrolls.
  const visible = tabs.filter((t) => !t.pinned && !(t.groupId !== NO_GROUP && groups.get(t.groupId)?.collapsed));
  const groupIds = new Set(tabs.map((t) => t.groupId).filter((g) => g !== NO_GROUP));
  const room = stripW - tabs.filter((t) => t.pinned).length * 40 - groupIds.size * 84 - (workspaceTab ? 168 : 0);
  const per = Math.max(34, Math.min(compact ? 120 : 168, room / Math.max(1, visible.length) - 2));
  const iconOnly = per < 76;
  // Keep the active tab in view; show the start of the strip when groups appear.
  useEffect(() => {
    // Scroll only the strip: scrollIntoView would also scroll a page that embeds this demo.
    const strip = stripRef.current;
    const el = strip?.querySelector<HTMLElement>('[data-active="true"]');
    if (strip && el) {
      const left = el.offsetLeft - strip.offsetLeft;
      if (left < strip.scrollLeft || left + el.offsetWidth > strip.scrollLeft + strip.clientWidth) strip.scrollLeft = Math.max(0, left - 40);
    }
  }, [activeId]);
  useEffect(() => {
    stripRef.current?.scrollTo({ left: 0, behavior: 'smooth' });
  }, [groupIds.size]);

  const items: React.ReactNode[] = [];
  let lastGroup = NO_GROUP;
  for (const t of tabs) {
    const g = t.groupId !== NO_GROUP ? groups.get(t.groupId) : undefined;
    if (g && g.id !== lastGroup) {
      const hex = GROUP_HEX[g.color];
      items.push(
        <button
          key={`g${g.id}`}
          type="button"
          onClick={() => onToggleGroup(g)}
          title={g.collapsed ? `Expand ${g.title}` : `Collapse ${g.title}`}
          className="mb-1.5 shrink-0 rounded-[7px] px-2 py-0.5 text-[12px] font-semibold text-white shadow-[inset_0_-1px_0_rgb(0_0_0/0.12)] animate-pop-in"
          style={{ background: hex }}
        >
          {g.title || '•'}
          {g.collapsed && <span className="num ml-1 opacity-80">{tabs.filter((x) => x.groupId === g.id).length}</span>}
        </button>,
      );
    }
    lastGroup = g?.id ?? NO_GROUP;
    if (g?.collapsed) continue;
    const isActive = t.id === activeId;
    items.push(
      <div
        key={t.id}
        data-active={isActive}
        className={`group/tab relative flex shrink-0 items-center gap-1.5 rounded-t-[10px] py-1.5 transition-[background,width] duration-300 ${isActive ? 'bg-surface' : 'hover:bg-surface/60'} ${t.pinned || iconOnly ? 'justify-center px-1.5' : 'px-2.5'}`}
        style={{ width: t.pinned ? 40 : isActive && iconOnly ? Math.max(per, 120) : per, ...(g ? { boxShadow: `inset 0 2px 0 ${GROUP_HEX[g.color]}` } : {}) }}
      >
        <button type="button" onClick={() => onActivate(t)} className="flex min-w-0 flex-1 items-center gap-1.5 text-left" title={t.title}>
          <Favicon url={t.url} size={14} />
          {!t.pinned && (!iconOnly || isActive) && <span className={`truncate text-[12px] ${isActive ? 'text-fg' : 'text-muted'}`}>{t.title}</span>}
        </button>
        {!t.pinned && (!iconOnly || isActive) && (
          <button type="button" aria-label={`Close ${t.title}`} onClick={() => onClose(t)} className={`shrink-0 rounded-full p-0.5 text-faint hover:bg-sunken hover:text-fg ${isActive ? '' : 'opacity-0 group-hover/tab:opacity-100'}`}>
            <X size={11} />
          </button>
        )}
      </div>,
    );
  }
  if (workspaceTab) {
    items.push(
      <div key="ws" data-active={workspaceTab.active} className={`relative flex w-[168px] shrink-0 items-center gap-1.5 rounded-t-[10px] px-2.5 py-1.5 ${workspaceTab.active ? 'bg-surface' : 'hover:bg-surface/60'}`}>
        <button type="button" onClick={workspaceTab.onActivate} className="flex min-w-0 flex-1 items-center gap-1.5 text-left">
          <LogoMark size={14} />
          <span className={`truncate text-[12px] ${workspaceTab.active ? 'text-fg' : 'text-muted'}`}>TabTidy Workspace</span>
        </button>
        <button type="button" aria-label="Close TabTidy Workspace" onClick={workspaceTab.onClose} className="shrink-0 rounded-full p-0.5 text-faint hover:bg-sunken hover:text-fg">
          <X size={11} />
        </button>
      </div>,
    );
  }
  return (
    <div ref={stripRef} className="flex min-w-0 flex-1 items-end gap-0.5 overflow-x-auto [scrollbar-width:none]" role="tablist" aria-label="Open tabs">
      {items}
    </div>
  );
}

/** Stand-in for a website: the real extension never reads page content, and neither does this. */
function SamplePage({ tab, group, count }: { tab?: TabInfo; group?: GroupInfo; count: number }) {
  if (!tab) {
    return (
      <div className="flex h-full items-center justify-center text-[14px] text-muted">
        All tabs closed. Restore a session from TabTidy’s popup.
      </div>
    );
  }
  return (
    <div className="flex h-full items-center justify-center overflow-hidden p-6" style={{ background: 'repeating-linear-gradient(135deg, var(--tt-bg) 0 14px, color-mix(in oklab, var(--tt-sunken) 60%, var(--tt-bg)) 14px 28px)' }}>
      <div className="w-full max-w-[460px] rounded-[20px] border border-line bg-surface p-6 text-center shadow-card">
        <div className="flex justify-center">
          <Favicon url={tab.url} size={44} />
        </div>
        <p className="mt-4 text-[17px] leading-snug font-semibold">{tab.title}</p>
        <p className="mt-1 truncate text-[13px] text-muted">{hostnameOf(tab.url) || tab.url}</p>
        {group && (
          <p className="mt-3 inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[12px] font-semibold text-white" style={{ background: GROUP_HEX[group.color] }}>
            In the {group.title} group
          </p>
        )}
        <p className="mt-4 text-[12px] leading-relaxed text-faint">
          A stand-in for this website, one of {plural(count, 'sample tab')}. Open TabTidy from the toolbar and press Tidy my tabs to watch the tab strip above.
        </p>
      </div>
    </div>
  );
}

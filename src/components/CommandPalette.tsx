import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { AppWindow, Bookmark, History, LayoutGrid, Search, Star } from 'lucide-react';
import { SearchIndex, urlFieldText, type SearchDoc, type SearchResult } from '@/features/search/search';
import { getEnv } from '@/app/env';
import { useData, useTabs, plural } from '@/hooks/useApp';
import { hostnameOf } from '@/utils/url';
import { Favicon } from './ui/brand';
import { Kbd } from './ui/primitives';
import { Highlighted } from './TabBits';
import { useToast } from './ui/overlays';

const KIND_LABEL = { tab: 'Open tab', workspace: 'Workspace', session: 'Saved session', favorite: 'Favorite' } as const;

/**
 * Command-style search across open tabs, workspaces, saved sessions and
 * favorites. Local only. Arrow keys move, Enter opens, Esc closes.
 */
export function CommandPalette({ onClose, variant = 'overlay' }: { onClose: () => void; variant?: 'overlay' | 'popup' }) {
  const snapshot = useTabs();
  const data = useData();
  const toast = useToast();
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const indexRef = useRef(new SearchIndex());
  const listId = useId();

  const docs = useMemo<SearchDoc[]>(() => {
    const out: SearchDoc[] = [];
    for (const t of snapshot.tabs) out.push({ id: String(t.id), kind: 'tab', title: t.title, url: t.url, host: hostnameOf(t.url), recency: t.lastAccessed, ref: { tabId: t.id, windowId: t.windowId } });
    for (const w of data.workspaces) out.push({ id: w.id, kind: 'workspace', title: w.name, host: plural(w.tabs.length, 'tab'), recency: w.lastOpenedAt, ref: { workspaceId: w.id } });
    for (const s of data.sessions) out.push({ id: s.id, kind: 'session', title: s.name, recency: s.createdAt, ref: { sessionId: s.id } });
    for (const f of data.favorites) out.push({ id: f.id, kind: 'favorite', title: f.title, url: f.url, host: hostnameOf(f.url), recency: f.createdAt, ref: { url: f.url } });
    return out;
  }, [snapshot.tabs, data.workspaces, data.sessions, data.favorites]);

  useEffect(() => {
    indexRef.current.sync(docs);
  }, [docs]);

  const results: SearchResult[] = useMemo(() => {
    if (!query.trim()) {
      // Recent tabs as a starting point.
      return [...snapshot.tabs]
        .sort((a, b) => (b.lastAccessed ?? 0) - (a.lastAccessed ?? 0))
        .slice(0, 8)
        .map((t) => ({ doc: docs.find((d) => d.kind === 'tab' && d.id === String(t.id))!, score: 0, highlights: [] }))
        .filter((r) => r.doc);
    }
    indexRef.current.sync(docs);
    return indexRef.current.search(query, 40);
  }, [query, docs, snapshot.tabs]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => setActive(0), [query]);
  useEffect(() => {
    // Scroll only the list (scrollIntoView would also scroll an embedding page).
    const list = listRef.current;
    const el = list?.querySelector<HTMLElement>(`[data-index="${active}"]`);
    if (list && el) {
      if (el.offsetTop < list.scrollTop) list.scrollTop = el.offsetTop - 6;
      else if (el.offsetTop + el.offsetHeight > list.scrollTop + list.clientHeight) list.scrollTop = el.offsetTop + el.offsetHeight - list.clientHeight + 6;
    }
  }, [active]);
  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  const run = async (r: SearchResult | undefined) => {
    if (!r) return;
    const env = getEnv();
    try {
      if (r.doc.kind === 'tab' && r.doc.ref.tabId !== undefined) await env.browser.activateTab(r.doc.ref.tabId);
      else if (r.doc.kind === 'workspace' && r.doc.ref.workspaceId) {
        const rep = await env.ops.openWorkspace(r.doc.ref.workspaceId);
        toast({ message: rep.focusedExisting ? `Switched to ${r.doc.title}` : `Opened ${r.doc.title}` });
      } else if (r.doc.kind === 'session' && r.doc.ref.sessionId) {
        const rep = await env.ops.restoreSession(r.doc.ref.sessionId);
        toast({ message: `Restored ${plural(rep.opened, 'tab')}${rep.failed.length ? `, ${rep.failed.length} couldn’t open` : ''}` });
      } else if (r.doc.ref.url) await env.browser.createTab({ url: r.doc.ref.url, active: true });
      onClose();
    } catch (err) {
      toast({ tone: 'error', message: err instanceof Error ? err.message : String(err) });
    }
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActive((a) => Math.min(a + 1, results.length - 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActive((a) => Math.max(a - 1, 0));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      void run(results[active]);
    } else if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      onClose();
    }
  };

  const panel = (
    <div className={`flex flex-col overflow-hidden bg-surface ${variant === 'overlay' ? 'max-h-[min(560px,80vh)] w-[min(640px,calc(100vw-32px))] rounded-[20px] border border-line shadow-pop animate-pop-in' : 'h-full'}`} onKeyDown={onKeyDown}>
      <div className="flex items-center gap-3 border-b border-line px-4">
        <Search size={18} className="shrink-0 text-muted" aria-hidden />
        <input
          ref={inputRef}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search tabs, workspaces and sessions"
          className="h-13 min-w-0 flex-1 bg-transparent text-[15px] outline-none placeholder:text-faint"
          role="combobox"
          aria-expanded="true"
          aria-controls={listId}
          aria-activedescendant={results[active] ? `${listId}-${active}` : undefined}
          aria-autocomplete="list"
          spellCheck={false}
        />
        <Kbd>esc</Kbd>
      </div>
      <ul ref={listRef} id={listId} role="listbox" aria-label="Results" className="scroll-area flex-1 p-1.5">
        {!query.trim() && results.length > 0 && <li className="px-2.5 pt-1 pb-1.5 text-[12px] font-medium text-faint" role="presentation">Recently used</li>}
        {results.map((r, i) => {
          const titleHl = r.highlights.find((h) => h.field === 'title')?.ranges;
          const hostHl = r.highlights.find((h) => h.field === 'host')?.ranges;
          const urlHl = r.highlights.find((h) => h.field === 'url')?.ranges;
          const Icon = r.doc.kind === 'workspace' ? LayoutGrid : r.doc.kind === 'session' ? History : r.doc.kind === 'favorite' ? Star : AppWindow;
          return (
            <li
              key={`${r.doc.kind}:${r.doc.id}`}
              id={`${listId}-${i}`}
              role="option"
              aria-selected={i === active}
              data-index={i}
              onMouseMove={() => setActive(i)}
              onClick={() => void run(r)}
              className={`flex cursor-pointer items-center gap-3 rounded-[11px] px-2.5 py-2 ${i === active ? 'bg-sunken' : ''}`}
            >
              {r.doc.url ? <Favicon url={r.doc.url} size={18} /> : <Icon size={18} className="shrink-0 text-muted" />}
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[14px] font-medium">
                  <Highlighted text={r.doc.title} ranges={titleHl} />
                </span>
                <span className="block truncate text-[12px] text-muted">
                  {urlHl && r.doc.url ? <Highlighted text={urlFieldText(r.doc.url)} ranges={urlHl} /> : r.doc.host ? <Highlighted text={r.doc.host} ranges={hostHl} /> : KIND_LABEL[r.doc.kind]}
                </span>
              </span>
              <span className="hidden shrink-0 text-[11px] text-faint sm:inline">{KIND_LABEL[r.doc.kind]}</span>
            </li>
          );
        })}
        {query.trim() && results.length === 0 && (
          <li className="flex flex-col items-center px-6 py-10 text-center" role="presentation">
            <Bookmark size={22} className="text-faint" />
            <p className="mt-2 text-[14px] font-medium">Nothing matches “{query}”</p>
            <p className="mt-1 text-[13px] text-muted">Search looks at tab titles, addresses, workspace and session names.</p>
          </li>
        )}
      </ul>
      <div className="flex items-center gap-3 border-t border-line px-4 py-2 text-[12px] text-faint">
        <span className="flex items-center gap-1">
          <Kbd>↑</Kbd>
          <Kbd>↓</Kbd> move
        </span>
        <span className="flex items-center gap-1">
          <Kbd>↵</Kbd> open
        </span>
        <span className="num ml-auto">{query.trim() ? plural(results.length, 'result') : `${snapshot.tabs.length} open tabs`}</span>
      </div>
    </div>
  );

  if (variant === 'popup') return panel;
  return (
    <div className="fixed inset-0 z-40 flex items-start justify-center bg-[rgb(24_23_29/0.38)] pt-[10vh] animate-fade" onMouseDown={(e) => e.target === e.currentTarget && onClose()} role="dialog" aria-modal="true" aria-label="Search">
      {panel}
    </div>
  );
}

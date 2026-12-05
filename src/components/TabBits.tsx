import { memo, useMemo, useState, type ReactNode } from 'react';
import { ChevronRight, Pin, Volume2 } from 'lucide-react';
import type { CategoryId, Classification, TabInfo } from '@/types';
import { CATEGORIES } from '@/features/classification/categories';
import { displayUrl } from '@/utils/url';
import { Dot, Favicon, FaviconStack } from './ui/brand';
import { categoryHex, tint } from './ui/tokens';
import { plural } from '@/hooks/useApp';
import { segments } from '@/features/search/search';

export function Highlighted({ text, ranges }: { text: string; ranges?: [number, number][] }) {
  return (
    <>
      {segments(text, ranges).map((s, i) =>
        s.hit ? (
          <mark key={i} className="rounded-[3px] bg-butter px-px text-ink">
            {s.text}
          </mark>
        ) : (
          <span key={i}>{s.text}</span>
        ),
      )}
    </>
  );
}

export const TabRow = memo(function TabRow({
  url,
  title,
  onActivate,
  right,
  left,
  active,
  pinned,
  audible,
  sub,
  dense = false,
  onContextMenu,
}: {
  url: string;
  title: string;
  onActivate?: () => void;
  right?: ReactNode;
  left?: ReactNode;
  active?: boolean;
  pinned?: boolean;
  audible?: boolean;
  sub?: ReactNode;
  dense?: boolean;
  onContextMenu?: (e: React.MouseEvent) => void;
}) {
  const Comp = onActivate ? 'button' : 'div';
  return (
    <div className={`group/row relative flex items-center gap-2.5 rounded-[10px] pr-1 ${dense ? 'py-1' : 'py-1.5'} pl-2 transition-colors hover:bg-sunken`} onContextMenu={onContextMenu}>
      {left}
      <Comp type={onActivate ? 'button' : undefined} onClick={onActivate} className="flex min-w-0 flex-1 items-center gap-2.5 text-left outline-none focus-visible:outline-none" title={onActivate ? `Switch to “${title}”` : undefined}>
        <Favicon url={url} size={16} />
        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-1.5">
            <span className={`truncate text-[13px] ${active ? 'font-semibold' : 'font-medium'}`}>{title || url}</span>
            {pinned && <Pin size={11} className="shrink-0 text-faint" aria-label="Pinned" />}
            {audible && <Volume2 size={11} className="shrink-0 text-faint" aria-label="Playing audio" />}
          </span>
          <span className="block truncate text-[12px] text-muted">{sub ?? displayUrl(url)}</span>
        </span>
      </Comp>
      {right && <div className="flex shrink-0 items-center gap-0.5 opacity-100 transition-opacity [@media(hover:hover)]:opacity-0 group-hover/row:opacity-100 group-focus-within/row:opacity-100">{right}</div>}
      {onActivate && <span className="pointer-events-none absolute inset-0 rounded-[10px] ring-cobalt group-has-[:focus-visible]/row:ring-2" />}
    </div>
  );
});

export interface Collection {
  key: string;
  title: string;
  color: string;
  tabs: TabInfo[];
  hint?: string;
}

/** Expandable list of collections (suggested categories or real Chrome groups). */
export function CollectionList({ collections, onActivateTab, onActivateCollection, classifications, emptyText }: { collections: Collection[]; onActivateTab: (t: TabInfo) => void; onActivateCollection?: (c: Collection) => void; classifications?: Map<number, Classification>; emptyText?: string }) {
  const [open, setOpen] = useState<string | null>(null);
  if (!collections.length) return emptyText ? <p className="px-1 py-3 text-[13px] text-muted">{emptyText}</p> : null;
  return (
    <ul className="space-y-1.5">
      {collections.map((c) => {
        const expanded = open === c.key;
        return (
          <li key={c.key} className="rounded-[14px] border border-line bg-surface shadow-card">
            <div className="flex items-center">
              <button
                type="button"
                aria-expanded={expanded}
                onClick={() => setOpen(expanded ? null : c.key)}
                className="flex min-w-0 flex-1 items-center gap-2.5 rounded-[14px] py-2.5 pr-2 pl-3 text-left outline-none focus-visible:ring-2 focus-visible:ring-cobalt"
              >
                <ChevronRight size={14} className={`shrink-0 text-faint transition-transform duration-200 ${expanded ? 'rotate-90' : ''}`} />
                <span className="tab-shape h-3 w-5 shrink-0" style={{ background: c.color }} aria-hidden />
                <span className="min-w-0 flex-1 truncate text-[14px] font-semibold">{c.title}</span>
                <span className="num text-[12px] text-muted">{c.tabs.length}</span>
                <span className="ml-1">
                  <FaviconStack urls={c.tabs.map((t) => t.url)} max={4} size={14} />
                </span>
              </button>
              {onActivateCollection && (
                <button type="button" onClick={() => onActivateCollection(c)} className="mr-1.5 rounded-[8px] px-2 py-1 text-[12px] font-medium text-muted hover:bg-sunken hover:text-fg" title={`Jump to ${c.title}`}>
                  Go
                </button>
              )}
            </div>
            {expanded && (
              <div className="border-t border-line px-1.5 py-1.5 animate-fade">
                {c.tabs.map((t) => {
                  const cl = classifications?.get(t.id);
                  return <TabRow key={t.id} url={t.url} title={t.title} active={t.active} pinned={t.pinned} onActivate={() => onActivateTab(t)} dense sub={cl && cl.category !== 'other' ? cl.explanation : undefined} />;
                })}
              </div>
            )}
          </li>
        );
      })}
    </ul>
  );
}

/** Build suggested collections from classifications (for the "before tidy" view). */
export function suggestCollections(tabs: TabInfo[], classifications: Map<number, Classification>): Collection[] {
  const map = new Map<CategoryId, TabInfo[]>();
  for (const t of tabs) {
    if (t.pinned || t.url.startsWith('chrome://newtab')) continue;
    const c = classifications.get(t.id)?.category ?? 'other';
    const l = map.get(c) ?? [];
    l.push(t);
    map.set(c, l);
  }
  return [...map.entries()]
    .sort((a, b) => (a[0] === 'other' ? 1 : b[0] === 'other' ? -1 : b[1].length - a[1].length))
    .map(([cat, list]) => ({ key: cat, title: CATEGORIES[cat].label, color: categoryHex(cat), tabs: list, hint: CATEGORIES[cat].hint }));
}

// ---------------------------------------------------------------------------
// Tab confetti: the hero illustration, made from the user's actual tabs.
// Each chip is one open tab, coloured by its predicted category. When tidied,
// the chips fly into neat stacks, one per collection.
// ---------------------------------------------------------------------------

function seeded(n: number) {
  let x = (n * 2654435761) >>> 0;
  return () => {
    x ^= x << 13;
    x ^= x >>> 17;
    x ^= x << 5;
    return ((x >>> 0) % 10000) / 10000;
  };
}

export function TabConfetti({ chips, tidy, width = 340, height = 92 }: { chips: { id: number; category: CategoryId }[]; tidy: boolean; width?: number; height?: number }) {
  const shown = chips.slice(0, 36);
  const layout = useMemo(() => {
    const cats = [...new Set(shown.map((c) => c.category))].sort((a, b) => (a === 'other' ? 1 : b === 'other' ? -1 : 0));
    const colW = width / Math.max(cats.length, 1);
    const counters = new Map<CategoryId, number>();
    return shown.map((c) => {
      const r = seeded(c.id);
      const pile = { x: r() * (width - 30), y: 6 + r() * (height - 26), rot: (r() - 0.5) * 70 };
      const col = cats.indexOf(c.category);
      const k = counters.get(c.category) ?? 0;
      counters.set(c.category, k + 1);
      const tidyPos = { x: col * colW + colW / 2 - 15, y: height - 22 - Math.min(k, 10) * 6, rot: 0 };
      return { ...c, pile, tidyPos };
    });
  }, [shown, width, height]);

  return (
    <div className="relative" style={{ width, height }} aria-hidden>
      {layout.map((c, i) => {
        const p = tidy ? c.tidyPos : c.pile;
        return (
          <span
            key={c.id}
            className="tab-shape absolute top-0 left-0 h-4 w-[30px]"
            style={{
              background: categoryHex(c.category),
              transform: `translate(${p.x}px, ${p.y}px) rotate(${p.rot}deg)`,
              transition: `transform 760ms var(--tt-spring) ${tidy ? i * 14 : 0}ms`,
              boxShadow: '0 1px 0 rgb(0 0 0 / 0.08)',
              zIndex: tidy ? 100 - Math.round(p.y) : i,
            }}
          />
        );
      })}
    </div>
  );
}

export function CategoryBadge({ category, confidence }: { category: CategoryId; confidence?: number }) {
  const hex = categoryHex(category);
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[11px] font-medium" style={{ background: tint(hex, 16), color: 'var(--tt-fg)' }}>
      <Dot color={hex} size={6} />
      {CATEGORIES[category].label}
      {confidence !== undefined && <span className="num text-muted">{Math.round(confidence * 100)}%</span>}
    </span>
  );
}

export function TabCount({ n }: { n: number }) {
  return <span className="num">{plural(n, 'tab')}</span>;
}

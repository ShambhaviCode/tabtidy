import { useMemo, useState } from 'react';
import { ChevronRight, Info } from 'lucide-react';
import type { TabInfo } from '@/types';
import type { OrganizationPlan } from '@/features/organize/plan';
import { leaveReasonText } from '@/features/organize/plan';
import { confidenceLabel } from '@/features/classification/engine';
import { Checkbox } from './ui/primitives';
import { Favicon } from './ui/brand';
import { GROUP_HEX, tint } from './ui/tokens';
import { plural } from '@/hooks/useApp';

function scatter(id: number) {
  const a = Math.sin(id * 12.9898) * 43758.5453;
  const r = a - Math.floor(a);
  const b = Math.sin(id * 78.233) * 12345.6789;
  const s = b - Math.floor(b);
  return { x: `${Math.round((r - 0.5) * 120)}px`, y: `${Math.round(-30 - s * 60)}px`, r: `${Math.round((r - 0.5) * 40)}deg` };
}

/**
 * The organization preview. Each proposed collection can be switched off and
 * each tab can be excluded. Tabs animate in from a scattered "pile" so the
 * change reads as tabs moving into their new homes.
 */
export function OrganizePreview({
  plan,
  tabsById,
  excludedGroups,
  excludedTabs,
  onToggleGroup,
  onToggleTab,
  compact = false,
}: {
  plan: OrganizationPlan;
  tabsById: Map<number, TabInfo>;
  excludedGroups: Set<string>;
  excludedTabs: Set<number>;
  onToggleGroup: (key: string) => void;
  onToggleTab: (id: number) => void;
  compact?: boolean;
}) {
  const [openGroup, setOpenGroup] = useState<string | null>(compact ? null : '__all__');
  const [showLeft, setShowLeft] = useState(false);
  const leftByReason = useMemo(() => {
    const m = new Map<string, number>();
    for (const l of plan.left) m.set(l.reason, (m.get(l.reason) ?? 0) + 1);
    return [...m.entries()];
  }, [plan.left]);

  let order = 0;
  return (
    <div className="space-y-2">
      {plan.groups.map((g, gi) => {
        const off = excludedGroups.has(g.key);
        const hex = GROUP_HEX[g.color];
        const expanded = openGroup === '__all__' || openGroup === g.key;
        const included = g.tabs.filter((t) => !excludedTabs.has(t.tabId)).length;
        return (
          <section
            key={g.key}
            className={`rounded-[16px] border bg-surface shadow-card transition-opacity animate-pop-in ${off ? 'border-line opacity-55' : 'border-line'}`}
            style={{ animationDelay: `${gi * 40}ms` }}
            aria-label={`${g.title}, ${plural(g.tabs.length, 'tab')}`}
          >
            <header className="flex items-center gap-2.5 py-2.5 pr-2 pl-3">
              <Checkbox checked={!off} onChange={() => onToggleGroup(g.key)} label={`Include ${g.title}`} />
              <button type="button" onClick={() => setOpenGroup(expanded && openGroup !== '__all__' ? null : g.key)} aria-expanded={expanded} className="flex min-w-0 flex-1 items-center gap-2 text-left">
                <span className="tab-shape h-3.5 w-6 shrink-0" style={{ background: hex }} aria-hidden />
                <span className="truncate text-[14px] font-semibold">{g.title}</span>
                {g.reuseGroupId !== undefined && <span className="rounded-full bg-sunken px-1.5 py-0.5 text-[11px] text-muted">existing group</span>}
                <span className="num ml-auto text-[12px] text-muted">{off ? 'skipped' : included === g.tabs.length ? plural(included, 'tab') : `${included} of ${g.tabs.length}`}</span>
                <ChevronRight size={14} className={`shrink-0 text-faint transition-transform ${expanded ? 'rotate-90' : ''}`} />
              </button>
            </header>
            {expanded && (
              <ul className="space-y-0.5 border-t border-line px-1.5 py-1.5" style={{ background: tint(hex, 5) }}>
                {g.tabs.map((pt) => {
                  const t = tabsById.get(pt.tabId);
                  if (!t) return null;
                  const ex = excludedTabs.has(pt.tabId);
                  const s = scatter(pt.tabId);
                  const delay = Math.min(order++ * 16, 600);
                  return (
                    <li
                      key={pt.tabId}
                      className={`flex items-center gap-2.5 rounded-[9px] px-2 py-1 animate-settle ${ex || off ? 'opacity-45' : ''}`}
                      style={{ ['--from-x' as string]: s.x, ['--from-y' as string]: s.y, ['--from-r' as string]: s.r, animationDelay: `${delay}ms` }}
                    >
                      <Checkbox checked={!ex} onChange={() => onToggleTab(pt.tabId)} label={`Include ${t.title}`} className="scale-90" />
                      <Favicon url={t.url} size={14} />
                      <span className="min-w-0 flex-1">
                        <span className={`block truncate text-[13px] ${ex ? 'line-through' : ''}`}>{t.title}</span>
                        {!compact && <span className="block truncate text-[11px] text-muted">{pt.classification.explanation}</span>}
                      </span>
                      <span
                        className="num shrink-0 rounded-full px-1.5 text-[11px] text-muted"
                        title={`${confidenceLabel(pt.classification.confidence)} confidence: ${pt.classification.explanation}`}
                      >
                        {Math.round(pt.classification.confidence * 100)}%
                      </span>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        );
      })}

      {plan.left.length > 0 && (
        <section className="rounded-[16px] border border-dashed border-line-strong px-3 py-2.5">
          <button type="button" onClick={() => setShowLeft(!showLeft)} aria-expanded={showLeft} className="flex w-full items-center gap-2 text-left text-[13px] text-muted">
            <Info size={14} className="shrink-0" />
            <span className="flex-1">
              {plural(plan.left.length, 'tab')} stay where {plan.left.length === 1 ? 'it is' : 'they are'}
            </span>
            <ChevronRight size={14} className={`transition-transform ${showLeft ? 'rotate-90' : ''}`} />
          </button>
          {showLeft && (
            <div className="mt-2 space-y-2 animate-fade">
              <p className="text-[12px] text-faint">{leftByReason.map(([r, n]) => `${leaveReasonText(r as never)} (${n})`).join(', ')}</p>
              <ul className="space-y-0.5">
                {plan.left.map((l) => {
                  const t = tabsById.get(l.tabId);
                  if (!t) return null;
                  return (
                    <li key={l.tabId} className="flex items-center gap-2.5 px-1 py-0.5 text-[12px] text-muted">
                      <Favicon url={t.url} size={14} />
                      <span className="min-w-0 flex-1 truncate">{t.title}</span>
                      <span className="shrink-0 text-faint">{leaveReasonText(l.reason)}</span>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
        </section>
      )}
    </div>
  );
}

import { useMemo, useState } from 'react';
import { Check } from 'lucide-react';
import type { DuplicateCluster } from '@/features/duplicates/duplicates';
import { Button, Checkbox } from './ui/primitives';
import { TabRow } from './TabBits';
import { useDialogs, useToast } from './ui/overlays';
import { getEnv } from '@/app/env';
import { plural, timeAgo } from '@/hooks/useApp';
import { EmptyArt } from './Illustrations';

/**
 * Review duplicates and choose what to close. Nothing closes until the user
 * confirms; closed tabs can be reopened from the toast.
 */
export function DuplicatesPanel({ clusters, compact = false }: { clusters: DuplicateCluster[]; compact?: boolean }) {
  const { confirm } = useDialogs();
  const toast = useToast();
  const allOthers = useMemo(() => clusters.flatMap((c) => c.others.map((t) => t.id)), [clusters]);
  // Track what the user un-ticked, so new duplicates appear ticked by default.
  const [kept, setKept] = useState<Set<number>>(() => new Set());
  const selected = useMemo(() => new Set(allOthers.filter((id) => !kept.has(id))), [allOthers, kept]);
  const [busy, setBusy] = useState(false);

  if (!clusters.length) {
    return (
      <div className="flex flex-col items-center px-6 py-10 text-center">
        <EmptyArt variant="clean" />
        <h3 className="display mt-4 text-[20px]">No duplicates</h3>
        <p className="mt-1 max-w-[260px] text-[13px] text-muted">Every open page is open once. Tracking codes and #anchors are ignored when comparing.</p>
      </div>
    );
  }

  const toggle = (id: number) =>
    setKept((s) => {
      const n = new Set(s);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });

  const closeSelected = async () => {
    const ids = [...selected];
    if (!ids.length) return;
    const tabs = clusters.flatMap((c) => c.others).filter((t) => selected.has(t.id));
    const ok = await confirm({
      title: `Close ${plural(ids.length, 'duplicate tab')}?`,
      description: 'The copy you used most recently stays open. You can reopen closed tabs right after, or from Recently closed.',
      confirmLabel: `Close ${plural(ids.length, 'tab')}`,
      tone: 'danger',
    });
    if (!ok) return;
    setBusy(true);
    try {
      const r = await getEnv().ops.local.closeTabs(ids);
      toast({
        message: `Closed ${plural(r.closed, 'duplicate tab')}`,
        action: {
          label: 'Reopen',
          run: async () => {
            for (const t of tabs) await getEnv().browser.createTab({ url: t.url, windowId: t.windowId, pinned: t.pinned, active: false }).catch(() => undefined);
          },
        },
      });
    } catch (err) {
      toast({ tone: 'error', message: `Couldn’t close tabs: ${err instanceof Error ? err.message : err}` });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex h-full flex-col">
      <p className="px-1 pb-3 text-[13px] text-muted">
        {plural(clusters.length, 'page')} {clusters.length === 1 ? 'is' : 'are'} open more than once. We keep the copy you’re using or used last.
      </p>
      <div className="flex-1 space-y-2">
        {clusters.map((c) => (
          <section key={c.key} className="rounded-[14px] border border-line bg-surface p-1.5 shadow-card">
            <TabRow
              url={c.keep.url}
              title={c.keep.title}
              dense
              onActivate={() => void getEnv().browser.activateTab(c.keep.id)}
              left={
                <span className="flex h-[18px] w-[18px] items-center justify-center rounded-[5px] bg-mint text-ink" title="Keeping this one">
                  <Check size={12} strokeWidth={3} />
                </span>
              }
              sub={<span className="text-[#2f7a4f] dark:text-mint">{c.keep.active ? 'Keeping this one, it’s open now' : `Keeping this one, used ${timeAgo(c.keep.lastAccessed)}`}</span>}
            />
            {c.others.map((t) => (
              <TabRow
                key={t.id}
                url={t.url}
                title={t.title}
                dense
                onActivate={() => void getEnv().browser.activateTab(t.id)}
                left={<Checkbox checked={selected.has(t.id)} onChange={() => toggle(t.id)} label={`Close duplicate of ${t.title}`} />}
                sub={selected.has(t.id) ? 'Will close' : 'Will stay open'}
              />
            ))}
          </section>
        ))}
      </div>
      <div className={`sticky -bottom-4 mt-3 flex items-center justify-between gap-2 bg-bg py-3 ${compact ? '' : 'border-t border-line'}`}>
        <span className="num text-[13px] text-muted">{plural(selected.size, 'tab')} selected</span>
        <Button variant="primary" onClick={closeSelected} disabled={!selected.size} busy={busy}>
          Close {plural(selected.size, 'tab')}
        </Button>
      </div>
    </div>
  );
}


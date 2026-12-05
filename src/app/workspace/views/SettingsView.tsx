import { useMemo, useRef, useState } from 'react';
import { Download, Plus, Trash2, Upload } from 'lucide-react';
import { getEnv } from '@/app/env';
import type { CategoryId, RuleField, RuleMatch, Settings, UserRule } from '@/types';
import { useData, plural } from '@/hooks/useApp';
import { Button, IconButton, Segmented, Switch, inputClass } from '@/components/ui/primitives';
import { useDialogs, useToast } from '@/components/ui/overlays';
import { CATEGORIES, CATEGORY_ORDER } from '@/features/classification/categories';
import { classify, describeRule } from '@/features/classification/engine';
import { CategoryBadge } from '@/components/TabBits';
import { uid } from '@/utils/id';
import { importInto } from '@/services/persistence/importExport';
import { ENFORCE_LIMITS, currentEntitlements } from '@/services/entitlements';

const PERMISSIONS: { name: string; why: string }[] = [
  { name: 'tabs', why: 'Read the titles and addresses of open tabs so TabTidy can sort, search and save them. Chrome describes this as “Read your browsing history”. TabTidy reads only what is open now and keeps it on this computer.' },
  { name: 'tabGroups', why: 'Create, name and color Chrome tab groups when you tidy, and put them back when you undo.' },
  { name: 'storage', why: 'Save workspaces, sessions, rules and settings locally on this computer.' },
  { name: 'sessions', why: 'Show and restore your recently closed tabs and windows.' },
  { name: 'favicon', why: 'Show site icons from Chrome’s own icon cache, so no request goes to any website or icon service.' },
];

export function SettingsView({ header }: { header: React.ReactNode }) {
  const env = getEnv();
  const data = useData();
  const toast = useToast();
  const { confirm } = useDialogs();
  const s = data.settings;
  const fileRef = useRef<HTMLInputElement>(null);
  const set = (patch: Partial<Settings>) => void env.repo.updateSettings(patch).catch((err) => toast({ tone: 'error', message: `Couldn’t save setting: ${err?.message ?? err}` }));
  const version = env.mode === 'extension' ? chrome.runtime.getManifest().version : 'demo';

  const exportData = async () => {
    const json = JSON.stringify(await env.repo.exportAll(), null, 2);
    const blob = new Blob([json], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `tabtidy-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    toast({ message: 'Backup downloaded' });
  };

  const importData = async (file: File) => {
    if (file.size > 10 * 1024 * 1024) {
      toast({ tone: 'error', message: 'That file is larger than 10 MB, which is more than a TabTidy backup should be.' });
      return;
    }
    try {
      const r = await importInto(env.repo, await file.text());
      toast({ message: `Imported ${plural(r.workspaces, 'workspace')}, ${plural(r.sessions, 'session')}, ${plural(r.rules, 'rule')}${r.skippedUrls ? `. Skipped ${plural(r.skippedUrls, 'unsafe address', 'unsafe addresses')}` : ''}` });
    } catch (err) {
      toast({ tone: 'error', message: err instanceof Error ? err.message : String(err) });
    }
  };

  const clearAll = async () => {
    const ok = await confirm({
      title: 'Delete all TabTidy data?',
      description: `This permanently deletes ${plural(data.workspaces.length, 'workspace')}, ${plural(data.sessions.length, 'saved session')}, your rules, favorites and settings from this computer. Your open tabs and Chrome tab groups aren’t affected. Consider downloading a backup first.`,
      confirmLabel: 'Delete everything',
      tone: 'danger',
    });
    if (!ok) return;
    await env.repo.clearAll();
    toast({ message: 'All TabTidy data deleted' });
  };

  return (
    <div className="max-w-[760px]">
      {header}

      <Section title="Appearance">
        <Row label="Theme">
          <Segmented label="Theme" value={s.theme} onChange={(theme) => set({ theme })} options={[{ value: 'system', label: 'System' }, { value: 'light', label: 'Light' }, { value: 'dark', label: 'Dark' }]} />
        </Row>
        <Row label="Motion" description="Reduce animation everywhere in TabTidy. Your system setting is respected either way.">
          <Segmented label="Motion" value={s.motion} onChange={(motion) => set({ motion })} options={[{ value: 'system', label: 'Follow system' }, { value: 'reduce', label: 'Reduce' }]} />
        </Row>
      </Section>

      <Section title="Tidying">
        <Row label="Tidy" description="Which tabs Tidy my tabs looks at.">
          <Segmented label="Tidy scope" value={s.organizeScope} onChange={(organizeScope) => set({ organizeScope })} options={[{ value: 'current-window', label: 'Current window' }, { value: 'all-windows', label: 'All windows' }]} />
        </Row>
        <Row label="Smallest group" description="Kinds with fewer tabs than this are left ungrouped.">
          <Segmented label="Smallest group" value={String(s.minGroupSize)} onChange={(v) => set({ minGroupSize: Number(v) })} options={['2', '3', '4'].map((v) => ({ value: v, label: `${v} tabs` }))} />
        </Row>
        <Switch label="Leave my own groups alone" description="Tabs in groups you named yourself stay where they are." checked={s.respectExistingGroups} onChange={(v) => set({ respectExistingGroups: v })} />
        <Switch label="Group unknown sites by site" description="Three or more tabs from a site TabTidy doesn’t recognise get a group named after the site." checked={s.groupUnknownBySite} onChange={(v) => set({ groupUnknownBySite: v })} />
        <Switch label="Collapse groups after tidying" description="Keeps the tab strip short. Click a group in Chrome to open it." checked={s.collapseAfterTidy} onChange={(v) => set({ collapseAfterTidy: v })} />
      </Section>

      <RulesSection rules={data.rules} />

      <Section title="Sessions">
        <Switch label="Keep what was open before a restart" description="Saves a local snapshot of your windows as you browse, so you can restore them after Chrome restarts or crashes. The last 10 are kept." checked={s.autoSnapshots} onChange={(v) => set({ autoSnapshots: v })} />
        <Switch label="Skip tabs that are already open" description="When restoring, don’t open a second copy of a page you already have open." checked={s.skipAlreadyOpenOnRestore} onChange={(v) => set({ skipAlreadyOpenOnRestore: v })} />
      </Section>

      <Section title="Your data">
        <p className="pb-3 text-[13px] text-muted">Everything is stored in Chrome’s local extension storage on this computer. Nothing is uploaded.</p>
        <div className="flex flex-wrap gap-2 pb-2">
          <Button icon={<Download size={15} />} onClick={exportData}>
            Download backup
          </Button>
          <Button icon={<Upload size={15} />} onClick={() => fileRef.current?.click()}>
            Import backup
          </Button>
          <input
            ref={fileRef}
            type="file"
            accept="application/json,.json"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void importData(f);
              e.target.value = '';
            }}
          />
          <Button variant="ghost" className="text-coral-ink" icon={<Trash2 size={15} />} onClick={clearAll}>
            Delete all data
          </Button>
        </div>
      </Section>

      <Section title="Privacy and permissions">
        <p className="pb-3 text-[13px] leading-relaxed text-muted">
          TabTidy makes no network requests. There’s no account, no analytics and no AI service: tabs are sorted by rules that run on this computer. These are the permissions it asks Chrome for, and why.
        </p>
        <dl className="divide-y divide-line rounded-[14px] border border-line">
          {PERMISSIONS.map((p) => (
            <div key={p.name} className="grid grid-cols-[120px_1fr] gap-4 px-4 py-3 max-sm:grid-cols-1 max-sm:gap-1">
              <dt className="font-mono text-[13px] font-medium">{p.name}</dt>
              <dd className="text-[13px] text-muted">{p.why}</dd>
            </div>
          ))}
        </dl>
      </Section>

      <Section title="About">
        <p className="text-[13px] text-muted">
          TabTidy <span className="num">{version}</span>, {currentEntitlements().plan === 'free' ? 'free' : 'Pro'}
          {ENFORCE_LIMITS ? '' : ', no limits'}. Found a bug or have an idea?{' '}
          <a className="font-medium text-cobalt underline-offset-2 hover:underline" href="https://github.com/ShambhaviCode/tabtidy/issues/new/choose" target="_blank" rel="noreferrer noopener">
            Send feedback on GitHub
          </a>
          .
        </p>
      </Section>
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mb-8 rounded-[20px] border border-line bg-surface px-5 py-4 shadow-card">
      <h2 className="pb-1 text-[16px] font-semibold">{title}</h2>
      <div className="divide-y divide-line">{children}</div>
    </section>
  );
}

function Row({ label, description, children }: { label: string; description?: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-4 py-3">
      <div className="min-w-0">
        <p className="text-[14px] font-medium">{label}</p>
        {description && <p className="mt-0.5 text-[13px] text-muted">{description}</p>}
      </div>
      {children}
    </div>
  );
}

const FIELD_LABEL: Record<RuleField, string> = { hostname: 'Site', url: 'Address', title: 'Title' };
const MATCH_LABEL: Record<RuleMatch, string> = { contains: 'contains', equals: 'is', startsWith: 'starts with', endsWith: 'ends with' };

function RulesSection({ rules }: { rules: UserRule[] }) {
  const env = getEnv();
  const toast = useToast();
  const [field, setField] = useState<RuleField>('hostname');
  const [match, setMatch] = useState<RuleMatch>('contains');
  const [value, setValue] = useState('');
  const [category, setCategory] = useState<CategoryId>('work');
  const [testUrl, setTestUrl] = useState('');
  const [testTitle, setTestTitle] = useState('');

  const save = (next: UserRule[]) => void env.repo.saveRules(next).catch((err) => toast({ tone: 'error', message: String(err?.message ?? err) }));
  const add = (e: React.FormEvent) => {
    e.preventDefault();
    const v = value.trim().slice(0, 200);
    if (!v) return;
    save([...rules, { id: uid('rule'), field, match, value: v, category, enabled: true, createdAt: Date.now() }]);
    setValue('');
    toast({ message: 'Rule added. It applies the next time you tidy.' });
  };

  const test = useMemo(() => {
    if (!testUrl.trim()) return null;
    const url = /^[a-z]+:/i.test(testUrl) ? testUrl : `https://${testUrl}`;
    return classify({ url, title: testTitle }, rules);
  }, [testUrl, testTitle, rules]);

  const select = 'h-10 rounded-[10px] border border-line-strong bg-surface px-2.5 text-[14px] outline-none focus:border-cobalt';

  return (
    <Section title="Your rules">
      <p className="pb-3 text-[13px] text-muted">Rules run before TabTidy’s own judgement, top to bottom. Use them for internal tools and sites it doesn’t know.</p>
      {rules.length > 0 && (
        <ul className="mb-3 divide-y divide-line rounded-[14px] border border-line">
          {rules.map((r, i) => (
            <li key={r.id} className={`flex items-center gap-3 px-3 py-2 ${r.enabled ? '' : 'opacity-50'}`}>
              <span className="min-w-0 flex-1 truncate text-[13px]">{describeRule(r)}</span>
              <CategoryBadge category={r.category} />
              <button type="button" role="switch" aria-checked={r.enabled} aria-label={`Rule ${i + 1} enabled`} onClick={() => save(rules.map((x) => (x.id === r.id ? { ...x, enabled: !x.enabled } : x)))} className={`relative h-5 w-8 shrink-0 rounded-full transition-colors ${r.enabled ? 'bg-cobalt' : 'bg-line-strong'}`}>
                <span className={`absolute top-0.5 left-0.5 h-4 w-4 rounded-full bg-white shadow transition-transform ${r.enabled ? 'translate-x-3' : ''}`} />
              </button>
              <IconButton size="sm" label="Delete rule" onClick={() => save(rules.filter((x) => x.id !== r.id))}>
                <Trash2 size={14} />
              </IconButton>
            </li>
          ))}
        </ul>
      )}
      <form onSubmit={add} className="flex flex-wrap items-center gap-2 py-3">
        <select aria-label="Field" className={select} value={field} onChange={(e) => setField(e.target.value as RuleField)}>
          {(Object.keys(FIELD_LABEL) as RuleField[]).map((f) => (
            <option key={f} value={f}>
              {FIELD_LABEL[f]}
            </option>
          ))}
        </select>
        <select aria-label="Match" className={select} value={match} onChange={(e) => setMatch(e.target.value as RuleMatch)}>
          {(Object.keys(MATCH_LABEL) as RuleMatch[]).map((m) => (
            <option key={m} value={m}>
              {MATCH_LABEL[m]}
            </option>
          ))}
        </select>
        <input aria-label="Value" className={`${inputClass} w-auto min-w-[160px] flex-1`} placeholder={field === 'hostname' ? 'acme.internal' : field === 'title' ? 'invoice' : '/admin/'} value={value} onChange={(e) => setValue(e.target.value)} maxLength={200} />
        <span className="text-[13px] text-muted">goes to</span>
        <select aria-label="Category" className={select} value={category} onChange={(e) => setCategory(e.target.value as CategoryId)}>
          {CATEGORY_ORDER.map((c) => (
            <option key={c} value={c}>
              {CATEGORIES[c].label}
            </option>
          ))}
        </select>
        <Button type="submit" icon={<Plus size={15} />} disabled={!value.trim()}>
          Add rule
        </Button>
      </form>
      <div className="py-3">
        <p className="pb-2 text-[13px] font-medium">Try it</p>
        <div className="flex flex-wrap gap-2">
          <input aria-label="Test address" className={`${inputClass} flex-[2]`} placeholder="Paste an address, like github.com/you/repo" value={testUrl} onChange={(e) => setTestUrl(e.target.value)} />
          <input aria-label="Test title" className={`${inputClass} flex-1`} placeholder="Page title (optional)" value={testTitle} onChange={(e) => setTestTitle(e.target.value)} />
        </div>
        {test && (
          <p className="mt-2.5 flex flex-wrap items-center gap-2 text-[13px] text-muted" aria-live="polite">
            <CategoryBadge category={test.category} confidence={test.confidence} />
            <span>{test.explanation}</span>
          </p>
        )}
      </div>
    </Section>
  );
}

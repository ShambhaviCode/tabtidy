import type { AccentId, CategoryId, Favorite, RuleField, RuleMatch, SavedTab, SavedWindow, Session, UserRule, Workspace } from '@/types';
import { CATEGORY_IDS } from '@/features/classification/categories';
import { checkOpenable } from '@/utils/url';
import { sanitizeName, uid } from '@/utils/id';
import type { Repository } from './repository';

/**
 * Import a TabTidy export. Everything is validated and rebuilt field by field:
 * unknown keys are dropped, strings are length-capped, URLs that can't be
 * safely reopened (javascript:, data:, ...) are removed. Imported items are
 * added alongside existing ones, never replacing them.
 */
export interface ImportSummary {
  workspaces: number;
  sessions: number;
  rules: number;
  favorites: number;
  skippedUrls: number;
}

const ACCENTS: AccentId[] = ['coral', 'cobalt', 'lavender', 'mint', 'butter', 'ink'];
const FIELDS: RuleField[] = ['hostname', 'url', 'title'];
const MATCHES: RuleMatch[] = ['contains', 'equals', 'startsWith', 'endsWith'];
const MAX_ITEMS = 500;

const str = (v: unknown, max: number): string => (typeof v === 'string' ? v.replace(/[\u0000-\u001f\u007f]/g, ' ').slice(0, max) : '');
const num = (v: unknown, fallback: number): number => (typeof v === 'number' && Number.isFinite(v) ? v : fallback);
const arr = (v: unknown): unknown[] => (Array.isArray(v) ? v.slice(0, MAX_ITEMS * 4) : []);

export function parseImport(raw: string): { workspaces: Workspace[]; sessions: Session[]; rules: UserRule[]; favorites: Favorite[]; skippedUrls: number } {
  let json: unknown;
  try {
    json = JSON.parse(raw);
  } catch {
    throw new Error('That file isn’t valid JSON');
  }
  if (!json || typeof json !== 'object' || (json as { app?: unknown }).app !== 'TabTidy') throw new Error('That file isn’t a TabTidy export');
  const data = ((json as { data?: unknown }).data ?? {}) as Record<string, unknown>;
  let skippedUrls = 0;
  const now = Date.now();

  const tab = (t: unknown): SavedTab | null => {
    if (!t || typeof t !== 'object') return null;
    const o = t as Record<string, unknown>;
    const check = checkOpenable(str(o.url, 4096));
    if (!check.ok) {
      skippedUrls++;
      return null;
    }
    const groupKey = str(o.groupKey, 40);
    return { url: check.url, title: str(o.title, 300) || check.url, pinned: o.pinned === true, ...(groupKey ? { groupKey } : {}) };
  };
  const tabs = (v: unknown) => arr(v).map(tab).filter((x): x is SavedTab => !!x);
  const groups = (v: unknown) =>
    arr(v)
      .map((g) => {
        const o = (g ?? {}) as Record<string, unknown>;
        const color = str(o.color, 10);
        return {
          key: str(o.key, 40) || uid('g'),
          title: str(o.title, 80),
          color: (['grey', 'blue', 'red', 'yellow', 'green', 'pink', 'purple', 'cyan', 'orange'].includes(color) ? color : 'grey') as SavedWindow['groups'][number]['color'],
          collapsed: o.collapsed === true,
        };
      })
      .slice(0, 100);

  const workspaces: Workspace[] = arr(data['tt.workspaces'])
    .slice(0, MAX_ITEMS)
    .map((w, i) => {
      const o = (w ?? {}) as Record<string, unknown>;
      const accent = str(o.accent, 10) as AccentId;
      return {
        id: uid('ws'),
        name: sanitizeName(str(o.name, 120), 'Imported workspace'),
        accent: ACCENTS.includes(accent) ? accent : ACCENTS[i % ACCENTS.length]!,
        order: i,
        tabs: tabs(o.tabs),
        groups: groups(o.groups),
        createdAt: num(o.createdAt, now),
        updatedAt: now,
      };
    });

  const sessions: Session[] = arr(data['tt.sessions'])
    .slice(0, MAX_ITEMS)
    .map((s) => {
      const o = (s ?? {}) as Record<string, unknown>;
      return {
        id: uid('ses'),
        name: sanitizeName(str(o.name, 120), 'Imported session', 80),
        source: 'manual' as const,
        windows: arr(o.windows)
          .slice(0, 50)
          .map((w) => {
            const wo = (w ?? {}) as Record<string, unknown>;
            return { tabs: tabs(wo.tabs), groups: groups(wo.groups) };
          })
          .filter((w) => w.tabs.length),
        createdAt: num(o.createdAt, now),
        updatedAt: now,
      };
    })
    .filter((s) => s.windows.length);

  const rules: UserRule[] = arr(data['tt.rules'])
    .slice(0, MAX_ITEMS)
    .map((r) => {
      const o = (r ?? {}) as Record<string, unknown>;
      const field = str(o.field, 10) as RuleField;
      const match = str(o.match, 12) as RuleMatch;
      const category = str(o.category, 20) as CategoryId;
      if (!FIELDS.includes(field) || !MATCHES.includes(match) || !CATEGORY_IDS.includes(category)) return null;
      const value = str(o.value, 200).trim();
      if (!value) return null;
      return { id: uid('rule'), field, match, value, category, enabled: o.enabled !== false, createdAt: num(o.createdAt, now) };
    })
    .filter((x): x is UserRule => !!x);

  const favorites: Favorite[] = arr(data['tt.favorites'])
    .slice(0, MAX_ITEMS)
    .map((f) => {
      const t = tab(f);
      return t ? { id: uid('fav'), url: t.url, title: t.title, createdAt: num((f as Record<string, unknown>).createdAt, now) } : null;
    })
    .filter((x): x is Favorite => !!x);

  return { workspaces, sessions, rules, favorites, skippedUrls };
}

export async function importInto(repo: Repository, raw: string): Promise<ImportSummary> {
  const parsed = parseImport(raw);
  const [ws, rules, favs] = await Promise.all([repo.workspaces(), repo.rules(), repo.favorites()]);
  await repo.saveWorkspaces([...ws, ...parsed.workspaces]);
  for (const s of [...parsed.sessions].reverse()) await repo.addSession(s);
  await repo.saveRules([...rules, ...parsed.rules]);
  await repo.saveFavorites([...favs, ...parsed.favorites]);
  return { workspaces: parsed.workspaces.length, sessions: parsed.sessions.length, rules: parsed.rules.length, favorites: parsed.favorites.length, skippedUrls: parsed.skippedUrls };
}

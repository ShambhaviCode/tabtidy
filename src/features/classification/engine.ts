import type { CategoryId, Classification, Signal, UserRule } from '@/types';
import { safeParse, stripWww } from '@/utils/url';
import { CATEGORIES, categoryFromLabel, categoryLabel } from './categories';
import { DOMAIN_RULES, TITLE_RULES, URL_PATTERNS, type DomainRule } from './rules';

/** Everything the classifier may look at for one tab. All optional except url. */
export interface ClassifyInput {
  url: string;
  title?: string;
  /** Title of the Chrome tab group the tab already sits in, if any. */
  browserGroupTitle?: string;
  /** Dominant category of the saved workspace this URL belongs to, if any. */
  workspaceCategory?: CategoryId;
}

export const WEIGHTS = {
  userRule: 5,
  hostname: 0.9,
  softHostname: 0.55,
  browserGroup: 0.6,
  workspace: 0.2,
  titleCap: 0.8,
} as const;

/** Below this score the engine admits it does not know. */
export const MIN_SCORE = 0.25;

// ---------- compiled lookups ----------

interface CompiledDomains {
  exact: Map<string, DomainRule>;
  wildcard: { re: RegExp; rule: DomainRule }[];
}

function compileDomains(rules: DomainRule[]): CompiledDomains {
  const exact = new Map<string, DomainRule>();
  const wildcard: { re: RegExp; rule: DomainRule }[] = [];
  for (const rule of rules) {
    if (rule.domain.endsWith('.*')) {
      const base = rule.domain.slice(0, -2).replace(/\./g, '\\.');
      wildcard.push({ re: new RegExp(`(^|\\.)${base}\\.[a-z]{2,3}(\\.[a-z]{2})?$`), rule });
    } else if (!exact.has(rule.domain)) {
      exact.set(rule.domain, rule);
    }
  }
  return { exact, wildcard };
}

const DOMAINS = compileDomains(DOMAIN_RULES);

function escapeRe(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** Keywords match on word boundaries so "read" doesn't fire on "thread". */
const TITLE_MATCHERS = TITLE_RULES.map((rule) => ({
  rule,
  matchers: rule.words.map((w) => {
    const word = w.toLowerCase();
    const startsAlnum = /^[a-z0-9]/.test(word);
    const endsAlnum = /[a-z0-9]$/.test(word);
    const re = new RegExp(`${startsAlnum ? '(?:^|[^a-z0-9])' : ''}${escapeRe(word.trim())}${endsAlnum ? '(?:$|[^a-z0-9])' : ''}`);
    return { word: w.trim(), re };
  }),
}));

/** Find the most specific domain rule for a host (longest suffix wins). */
export function lookupDomain(host: string): DomainRule | null {
  const h = stripWww(host.toLowerCase());
  if (!h) return null;
  const labels = h.split('.');
  for (let i = 0; i < labels.length; i++) {
    const candidate = labels.slice(i).join('.');
    const rule = DOMAINS.exact.get(candidate);
    if (rule) return rule;
  }
  for (const { re, rule } of DOMAINS.wildcard) if (re.test(h)) return rule;
  return null;
}

// ---------- user rules ----------

export function ruleMatches(rule: UserRule, parts: { host: string; url: string; title: string }): boolean {
  if (!rule.enabled) return false;
  const needle = rule.value.trim().toLowerCase();
  if (!needle) return false;
  const hay = rule.field === 'hostname' ? parts.host : rule.field === 'url' ? parts.url.toLowerCase() : parts.title.toLowerCase();
  switch (rule.match) {
    case 'equals':
      return hay === needle;
    case 'startsWith':
      return hay.startsWith(needle);
    case 'endsWith':
      return hay.endsWith(needle);
    default:
      return hay.includes(needle);
  }
}

export function describeRule(rule: UserRule): string {
  const field = rule.field === 'hostname' ? 'Site' : rule.field === 'url' ? 'Address' : 'Title';
  const verb = { contains: 'contains', equals: 'is', startsWith: 'starts with', endsWith: 'ends with' }[rule.match];
  return `${field} ${verb} “${rule.value}”`;
}

// ---------- engine ----------

/**
 * Deterministic, explainable classifier.
 *
 * Each signal votes for a category with a weight. Votes are summed per
 * category; the winner's confidence grows with its score and shrinks when other
 * categories compete. User rules short-circuit everything else.
 */
export function classify(input: ClassifyInput, userRules: UserRule[] = []): Classification {
  const u = safeParse(input.url);
  const host = u ? stripWww(u.hostname.toLowerCase()) : '';
  const title = (input.title ?? '').trim();
  const titleLower = title.toLowerCase();
  const scheme = u?.protocol ?? '';

  // 1. User rules: first enabled match wins, decisively.
  for (const rule of userRules) {
    if (ruleMatches(rule, { host, url: input.url, title })) {
      const signal: Signal = { source: 'user-rule', category: rule.category, weight: WEIGHTS.userRule, detail: `Your rule: ${describeRule(rule)}` };
      return { category: rule.category, confidence: 0.99, explanation: signal.detail, signals: [signal] };
    }
  }

  // Browser-internal pages carry no useful signal.
  if (scheme && scheme !== 'http:' && scheme !== 'https:') {
    const signal: Signal = { source: 'fallback', category: 'other', weight: 0, detail: 'Browser page' };
    return { category: 'other', confidence: 0.2, explanation: 'Browser or system page', signals: [signal] };
  }

  const signals: Signal[] = [];

  // 2. Hostname knowledge.
  const domainRule = host ? lookupDomain(host) : null;
  if (domainRule) {
    signals.push({
      source: 'hostname',
      category: domainRule.category,
      weight: domainRule.soft ? WEIGHTS.softHostname : WEIGHTS.hostname,
      detail: domainRule.soft ? `${host} hosts many kinds of content` : `${host} is a known ${categoryLabel(domainRule.category).toLowerCase()} site`,
    });
  }

  // 3. URL shape.
  if (u) {
    const target = `${host}${u.port ? ':' + u.port : ''}${u.pathname.toLowerCase()}${u.search.toLowerCase()}`;
    const seen = new Set<CategoryId>();
    for (const p of URL_PATTERNS) {
      if (seen.has(p.category)) continue;
      if (p.pattern.test(target)) {
        seen.add(p.category);
        signals.push({ source: 'url-pattern', category: p.category, weight: p.weight, detail: `Address ${p.detail}` });
      }
    }
  }

  // 4. Title keywords (each family once, capped).
  if (titleLower) {
    for (const { rule, matchers } of TITLE_MATCHERS) {
      const hits = matchers.filter((m) => m.re.test(titleLower)).map((m) => m.word);
      if (hits.length) {
        const weight = Math.min(WEIGHTS.titleCap, rule.weight * (hits.length > 1 ? 1.8 : 1));
        signals.push({ source: 'title', category: rule.category, weight, detail: `Title mentions “${hits.slice(0, 2).join('”, “')}”` });
      }
    }
  }

  // 5. Existing Chrome group the user made.
  if (input.browserGroupTitle) {
    const fromGroup = categoryFromLabel(input.browserGroupTitle);
    if (fromGroup) {
      signals.push({ source: 'browser-group', category: fromGroup, weight: WEIGHTS.browserGroup, detail: `Already in your “${input.browserGroupTitle}” group` });
    }
  }

  // 6. Workspace context.
  if (input.workspaceCategory && input.workspaceCategory !== 'other') {
    signals.push({ source: 'workspace', category: input.workspaceCategory, weight: WEIGHTS.workspace, detail: 'Saved in a workspace with similar tabs' });
  }

  return decide(signals);
}

export function decide(signals: Signal[]): Classification {
  const totals = new Map<CategoryId, number>();
  for (const s of signals) totals.set(s.category, (totals.get(s.category) ?? 0) + s.weight);

  let best: CategoryId = 'other';
  let bestScore = 0;
  let total = 0;
  for (const [cat, score] of totals) {
    total += score;
    if (score > bestScore) {
      best = cat;
      bestScore = score;
    }
  }

  if (bestScore < MIN_SCORE) {
    return {
      category: 'other',
      confidence: signals.length ? 0.25 : 0.1,
      explanation: signals.length ? 'Only weak hints — not enough to place it' : 'No known signals for this site',
      signals: [...signals, { source: 'fallback', category: 'other', weight: 0, detail: 'Unknown site' }],
    };
  }

  const dominance = bestScore / total;
  const strength = 1 - Math.exp(-2.5 * bestScore);
  const confidence = Math.max(0.05, Math.min(0.99, strength * (0.4 + 0.6 * dominance)));
  const supporting = signals.filter((s) => s.category === best).sort((a, b) => b.weight - a.weight);
  const explanation = supporting
    .slice(0, 2)
    .map((s, i) => (i === 0 || /^\S+\.\S/.test(s.detail) ? s.detail : s.detail.charAt(0).toLowerCase() + s.detail.slice(1)))
    .join('; ');

  return { category: best, confidence: round2(confidence), explanation, signals };
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

export function confidenceLabel(c: number): 'High' | 'Medium' | 'Low' {
  return c >= 0.75 ? 'High' : c >= 0.5 ? 'Medium' : 'Low';
}

export { CATEGORIES };

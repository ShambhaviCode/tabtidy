// Local, in-memory search across open tabs, workspaces and saved sessions.
//
// Design: every searchable item is pre-processed once into lowercase fields
// with precomputed word-start offsets. Queries are split into terms; every
// term must match at least one field. Scoring prefers (in order) a match at
// the start of a field, at the start of a word, anywhere, then an in-order
// fuzzy match. Nothing leaves the device.

export type SearchKind = 'tab' | 'workspace' | 'session' | 'favorite';

export interface SearchDoc {
  id: string;
  kind: SearchKind;
  title: string;
  /** Secondary text: URL for tabs, tab count for workspaces, etc. */
  url?: string;
  host?: string;
  /** Larger is more recent; used for tie-breaking. */
  recency?: number;
  /** Arbitrary payload the UI needs to act on a result. */
  ref: { tabId?: number; windowId?: number; workspaceId?: string; sessionId?: string; url?: string };
}

type FieldName = 'title' | 'host' | 'url';

interface PreparedField {
  raw: string;
  lower: string;
  wordStarts: Set<number>;
}

interface PreparedDoc {
  doc: SearchDoc;
  fields: Partial<Record<FieldName, PreparedField>>;
}

export interface Highlight {
  field: FieldName;
  ranges: [number, number][]; // [start, end) into the raw field text
}

export interface SearchResult {
  doc: SearchDoc;
  score: number;
  highlights: Highlight[];
}

const FIELD_WEIGHT: Record<FieldName, number> = { title: 1, host: 0.9, url: 0.55 };
const KIND_BOOST: Record<SearchKind, number> = { tab: 4, workspace: 6, session: 2, favorite: 3 };

function prepareField(raw: string | undefined): PreparedField | undefined {
  if (!raw) return undefined;
  const lower = raw.toLowerCase();
  const wordStarts = new Set<number>();
  for (let i = 0; i < lower.length; i++) {
    const c = lower.charCodeAt(i);
    const isAlnum = (c >= 48 && c <= 57) || (c >= 97 && c <= 122) || c > 127;
    if (!isAlnum) continue;
    if (i === 0) {
      wordStarts.add(i);
      continue;
    }
    const p = lower.charCodeAt(i - 1);
    const prevAlnum = (p >= 48 && p <= 57) || (p >= 97 && p <= 122) || p > 127;
    // also treat camelCase boundaries in the raw string as word starts
    const camel = raw[i] !== lower[i] && raw[i - 1] === lower[i - 1] && prevAlnum;
    if (!prevAlnum || camel) wordStarts.add(i);
  }
  return { raw, lower, wordStarts };
}

/** The URL text as indexed (and as highlight ranges refer to it). */
export function urlFieldText(url: string): string {
  return url.replace(/^https?:\/\/(www\.)?/, '');
}

export function prepare(doc: SearchDoc): PreparedDoc {
  return {
    doc,
    fields: {
      title: prepareField(doc.title),
      host: prepareField(doc.host),
      url: prepareField(doc.url ? urlFieldText(doc.url) : undefined),
    },
  };
}

interface TermMatch {
  score: number;
  range: [number, number][];
}

function matchTerm(term: string, f: PreparedField): TermMatch | null {
  const { lower, wordStarts } = f;
  // Exact substring: prefer a word-start occurrence.
  let idx = lower.indexOf(term);
  if (idx !== -1) {
    let best = idx;
    let atWord = wordStarts.has(idx);
    while (!atWord) {
      const next = lower.indexOf(term, best + 1);
      if (next === -1) break;
      best = next;
      atWord = wordStarts.has(next);
    }
    if (atWord) idx = best;
    const score = idx === 0 ? 100 : atWord ? 80 : 50;
    return { score: score + Math.min(term.length, 12), range: [[idx, idx + term.length]] };
  }
  // Fuzzy: characters in order. Only for 3+ chars, and penalize gaps.
  if (term.length < 3) return null;
  const ranges: [number, number][] = [];
  let pos = 0;
  let gaps = 0;
  let wordHits = 0;
  for (let i = 0; i < term.length; i++) {
    const ch = term[i]!;
    const found = lower.indexOf(ch, pos);
    if (found === -1) return null;
    if (i > 0 && found !== pos) gaps += found - pos;
    if (wordStarts.has(found)) wordHits++;
    const last = ranges[ranges.length - 1];
    if (last && last[1] === found) last[1] = found + 1;
    else ranges.push([found, found + 1]);
    pos = found + 1;
  }
  // Too scattered to be meaningful.
  if (gaps > term.length * 3) return null;
  const score = 30 + wordHits * 4 - Math.min(gaps, 25) - ranges.length * 2;
  return score > 5 ? { score, range: ranges } : null;
}

export function scoreDoc(p: PreparedDoc, terms: string[]): SearchResult | null {
  let total = 0;
  const hl = new Map<FieldName, [number, number][]>();
  for (const term of terms) {
    let best: { field: FieldName; m: TermMatch; weighted: number } | null = null;
    for (const name of ['title', 'host', 'url'] as FieldName[]) {
      const f = p.fields[name];
      if (!f) continue;
      const m = matchTerm(term, f);
      if (!m) continue;
      const weighted = m.score * FIELD_WEIGHT[name];
      if (!best || weighted > best.weighted) best = { field: name, m, weighted };
    }
    if (!best) return null; // every term must match somewhere
    total += best.weighted;
    const list = hl.get(best.field) ?? [];
    list.push(...best.m.range);
    hl.set(best.field, list);
  }
  total += KIND_BOOST[p.doc.kind];
  const highlights: Highlight[] = [...hl.entries()].map(([field, ranges]) => ({ field, ranges: mergeRanges(ranges) }));
  return { doc: p.doc, score: total, highlights };
}

export function mergeRanges(ranges: [number, number][]): [number, number][] {
  const sorted = [...ranges].sort((a, b) => a[0] - b[0]);
  const out: [number, number][] = [];
  for (const r of sorted) {
    const last = out[out.length - 1];
    if (last && r[0] <= last[1]) last[1] = Math.max(last[1], r[1]);
    else out.push([r[0], r[1]]);
  }
  return out;
}

export function tokenize(query: string): string[] {
  return query
    .toLowerCase()
    .split(/\s+/)
    .map((t) => t.trim())
    .filter(Boolean)
    .slice(0, 8);
}

/**
 * Incremental index: `sync` re-prepares only documents whose id or content
 * changed, so typing and tab events don't rebuild everything.
 */
export class SearchIndex {
  private prepared = new Map<string, { sig: string; p: PreparedDoc }>();

  get size(): number {
    return this.prepared.size;
  }

  sync(docs: SearchDoc[]): void {
    const seen = new Set<string>();
    for (const doc of docs) {
      const id = `${doc.kind}:${doc.id}`;
      seen.add(id);
      const sig = `${doc.title}\u0000${doc.url ?? ''}\u0000${doc.host ?? ''}\u0000${doc.recency ?? 0}`;
      const existing = this.prepared.get(id);
      if (existing && existing.sig === sig) {
        existing.p.doc = doc; // keep refs fresh (e.g. tab index changes)
        continue;
      }
      this.prepared.set(id, { sig, p: prepare(doc) });
    }
    for (const id of [...this.prepared.keys()]) if (!seen.has(id)) this.prepared.delete(id);
  }

  search(query: string, limit = 50): SearchResult[] {
    const terms = tokenize(query);
    if (!terms.length) return [];
    const results: SearchResult[] = [];
    for (const { p } of this.prepared.values()) {
      const r = scoreDoc(p, terms);
      if (r) results.push(r);
    }
    results.sort((a, b) => b.score - a.score || (b.doc.recency ?? 0) - (a.doc.recency ?? 0) || a.doc.title.localeCompare(b.doc.title));
    return results.slice(0, limit);
  }
}

/** Split text into plain/highlighted segments for rendering. */
export function segments(text: string, ranges: [number, number][] | undefined): { text: string; hit: boolean }[] {
  if (!ranges || !ranges.length) return [{ text, hit: false }];
  const out: { text: string; hit: boolean }[] = [];
  let pos = 0;
  for (const [s, e] of ranges) {
    if (s > pos) out.push({ text: text.slice(pos, s), hit: false });
    out.push({ text: text.slice(s, e), hit: true });
    pos = e;
  }
  if (pos < text.length) out.push({ text: text.slice(pos), hit: false });
  return out;
}

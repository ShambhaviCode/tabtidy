import { describe, expect, it } from 'vitest';
import { classify, lookupDomain } from '@/features/classification/engine';
import { categoryFromLabel } from '@/features/classification/categories';
import type { UserRule } from '@/types';

const c = (url: string, title = '') => classify({ url, title });

describe('classifier: spec examples', () => {
  it.each([
    ['https://github.com/vercel/next.js', 'development'],
    ['https://stackoverflow.com/questions/1', 'development'],
    ['https://www.figma.com/file/abc', 'design'],
    ['https://docs.google.com/document/d/1', 'work'],
    ['https://www.amazon.in/dp/B0', 'shopping'],
    ['https://www.youtube.com/watch?v=x', 'entertainment'],
  ])('%s -> %s', (url, expected) => {
    expect(c(url).category).toBe(expected);
  });
});

describe('classifier: beyond hostnames', () => {
  it('uses URL shape for unknown sites', () => {
    expect(c('https://shop.unknownbrand.com/cart').category).toBe('shopping');
    expect(c('https://git.company.dev/team/repo/pull/12').category).toBe('development');
    expect(c('http://localhost:5173/').category).toBe('development');
    expect(c('https://docs.someframework.io/getting-started').category).toBe('development');
  });

  it('uses title keywords', () => {
    expect(c('https://randomsite.xyz/page', 'Linear Algebra Lecture 5 — Course notes').category).toBe('learning');
    expect(c('https://randomsite.xyz/p', 'Survey of CRDT papers: abstract and dataset').category).toBe('research');
  });

  it('lets strong titles outvote "soft" multi-purpose domains', () => {
    const r = c('https://www.youtube.com/watch?v=1', 'React Full Course for Beginners - Tutorial');
    expect(r.category).toBe('learning');
    expect(r.explanation).toMatch(/Title mentions/);
  });

  it('matches keywords on word boundaries', () => {
    // "thread" must not trigger the "read" keyword
    const r = c('https://forum.example.org/t/1', 'Long thread about nothing');
    expect(r.signals.some((s) => s.category === 'reading')).toBe(false);
  });

  it('matches subdomains and any Amazon TLD', () => {
    expect(lookupDomain('gist.github.com')?.category).toBe('development');
    expect(lookupDomain('www.amazon.co.uk')?.category).toBe('shopping');
    expect(lookupDomain('amazon.com')?.category).toBe('shopping');
    expect(lookupDomain('notamazon.com')).toBeNull();
  });

  it('prefers the most specific domain', () => {
    expect(c('https://scholar.google.com/scholar?q=x').category).toBe('research');
    expect(c('https://mail.google.com/mail/u/0/').category).toBe('work');
    expect(c('https://music.youtube.com/watch?v=1').category).toBe('entertainment');
  });

  it('admits when it does not know', () => {
    const r = c('https://qwzx-unknown.example/', 'Welcome');
    expect(r.category).toBe('other');
    expect(r.confidence).toBeLessThan(0.3);
    expect(r.explanation).toBeTruthy();
  });

  it('handles browser pages', () => {
    expect(c('chrome://settings').category).toBe('other');
  });

  it('returns confidence and an explanation', () => {
    const r = c('https://github.com/a/b/pull/1', 'Fix bug · Pull Request #1');
    expect(r.confidence).toBeGreaterThan(0.85);
    expect(r.explanation).toContain('github.com');
  });
});

describe('classifier: user rules and context', () => {
  const rule: UserRule = { id: 'r1', field: 'hostname', match: 'endsWith', value: 'acme.internal', category: 'work', enabled: true, createdAt: 0 };

  it('user rules win decisively', () => {
    const r = classify({ url: 'https://wiki.acme.internal/github-notes', title: 'GitHub notes' }, [rule]);
    expect(r.category).toBe('work');
    expect(r.confidence).toBe(0.99);
    expect(r.explanation).toMatch(/Your rule/);
  });

  it('ignores disabled rules', () => {
    const r = classify({ url: 'https://github.acme.internal/x' }, [{ ...rule, enabled: false }]);
    expect(r.explanation).not.toMatch(/Your rule/);
  });

  it('title rules', () => {
    const r = classify({ url: 'https://example.com', title: 'Invoice #22' }, [{ ...rule, field: 'title', match: 'contains', value: 'invoice', category: 'personal' }]);
    expect(r.category).toBe('personal');
  });

  it('existing browser group is a signal', () => {
    const r = classify({ url: 'https://unknown-site.example/a', browserGroupTitle: 'Study' });
    expect(r.category).toBe('learning');
    expect(r.explanation).toMatch(/Study/);
  });

  it('workspace context nudges ambiguous tabs', () => {
    const r = classify({ url: 'https://unknown-site.example/a', title: 'Notes', workspaceCategory: 'research' });
    // weak signal alone isn't enough to claim research
    expect(r.category).toBe('other');
    const r2 = classify({ url: 'https://unknown-site.example/search?q=x', title: 'Results', workspaceCategory: 'research' });
    expect(r2.category).toBe('research');
  });

  it('maps group labels to categories', () => {
    expect(categoryFromLabel('Work')).toBe('work');
    expect(categoryFromLabel('dev')).toBe('development');
    expect(categoryFromLabel('Grandma')).toBeNull();
  });
});

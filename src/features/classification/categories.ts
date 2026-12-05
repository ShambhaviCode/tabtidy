import type { CategoryId, ChromeGroupColor } from '@/types';

export interface CategoryMeta {
  id: CategoryId;
  label: string;
  /** Chrome's tab-group color, so the browser tab strip matches the UI. */
  chromeColor: ChromeGroupColor;
  /** One-line description shown in rules and explanations. */
  hint: string;
}

export const CATEGORIES: Record<CategoryId, CategoryMeta> = {
  development: { id: 'development', label: 'Development', chromeColor: 'blue', hint: 'Code, docs, issues and dev tools' },
  design: { id: 'design', label: 'Design', chromeColor: 'pink', hint: 'Design tools and inspiration' },
  work: { id: 'work', label: 'Work', chromeColor: 'cyan', hint: 'Docs, mail, chat and planning' },
  research: { id: 'research', label: 'Research', chromeColor: 'purple', hint: 'Papers, references and searches' },
  learning: { id: 'learning', label: 'Learning', chromeColor: 'green', hint: 'Courses, lectures and tutorials' },
  reading: { id: 'reading', label: 'Reading', chromeColor: 'yellow', hint: 'Articles, blogs and newsletters' },
  news: { id: 'news', label: 'News', chromeColor: 'grey', hint: 'News sites and current events' },
  shopping: { id: 'shopping', label: 'Shopping', chromeColor: 'orange', hint: 'Stores, products and carts' },
  entertainment: { id: 'entertainment', label: 'Entertainment', chromeColor: 'red', hint: 'Video, music, games and streaming' },
  social: { id: 'social', label: 'Social', chromeColor: 'pink', hint: 'Social networks and forums' },
  personal: { id: 'personal', label: 'Personal', chromeColor: 'green', hint: 'Banking, travel, health and home' },
  other: { id: 'other', label: 'Other', chromeColor: 'grey', hint: 'Everything without a clear signal' },
};

export const CATEGORY_IDS = Object.keys(CATEGORIES) as CategoryId[];

/** Display order for collections: most "active work" first, catch-all last. */
export const CATEGORY_ORDER: CategoryId[] = [
  'work', 'development', 'design', 'research', 'learning', 'reading', 'news', 'shopping', 'entertainment', 'social', 'personal', 'other',
];

export function categoryLabel(id: CategoryId): string {
  return CATEGORIES[id]?.label ?? 'Other';
}

/** Map a Chrome group title back to a category, e.g. when a user already has a "Work" group. */
export function categoryFromLabel(title: string): CategoryId | null {
  const t = title.trim().toLowerCase();
  if (!t) return null;
  for (const c of CATEGORY_IDS) {
    if (CATEGORIES[c].label.toLowerCase() === t) return c;
  }
  const aliases: Record<string, CategoryId> = {
    dev: 'development', code: 'development', coding: 'development', engineering: 'development',
    productivity: 'work', office: 'work', job: 'work',
    study: 'learning', school: 'learning', class: 'learning', course: 'learning', uni: 'learning', college: 'learning',
    read: 'reading', 'read later': 'reading', articles: 'reading',
    shop: 'shopping', buy: 'shopping',
    fun: 'entertainment', watch: 'entertainment', music: 'entertainment', videos: 'entertainment',
    papers: 'research', refs: 'research', references: 'research',
    me: 'personal', life: 'personal', home: 'personal', travel: 'personal', finance: 'personal',
  };
  return aliases[t] ?? null;
}

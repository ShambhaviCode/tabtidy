import type { AccentId, CategoryId, ChromeGroupColor } from '@/types';
import { CATEGORIES } from '@/features/classification/categories';

/** UI colors for Chrome's group colors, tuned to sit with the brand palette. */
export const GROUP_HEX: Record<ChromeGroupColor, string> = {
  grey: '#8a8792',
  blue: '#526bff',
  red: '#ff725e',
  yellow: '#d99a1e',
  green: '#3e9e66',
  pink: '#e5609c',
  purple: '#8467f0',
  cyan: '#1f9db3',
  orange: '#f28a3a',
};

export function categoryHex(id: CategoryId): string {
  return GROUP_HEX[CATEGORIES[id].chromeColor];
}

export const ACCENT_HEX: Record<AccentId, { fill: string; ink: string; label: string }> = {
  coral: { fill: '#ff725e', ink: '#ffffff', label: 'Coral' },
  cobalt: { fill: '#526bff', ink: '#ffffff', label: 'Cobalt' },
  lavender: { fill: '#dcd5ff', ink: '#24232b', label: 'Lavender' },
  mint: { fill: '#cde9d5', ink: '#24232b', label: 'Mint' },
  butter: { fill: '#f5ddaa', ink: '#24232b', label: 'Butter' },
  ink: { fill: '#24232b', ink: '#faf8f3', label: 'Ink' },
};

export const ACCENT_IDS = Object.keys(ACCENT_HEX) as AccentId[];

/** Soft tinted background for a colored element, theme aware via CSS. */
export function tint(hex: string, pct = 14): string {
  return `color-mix(in oklab, ${hex} ${pct}%, var(--tt-surface))`;
}

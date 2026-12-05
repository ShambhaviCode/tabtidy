import { useState } from 'react';
import { getEnv } from '@/app/env';
import { hostnameOf } from '@/utils/url';

/**
 * TabTidy mark: three browser-tab silhouettes stacked like filed folders,
 * notches offset left, centre, right. The front one is coral.
 * Built from the same tab silhouette used across the UI.
 */
export function LogoMark({ size = 28 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 128 128" aria-hidden className="shrink-0">
      <rect width="128" height="128" rx="28" fill="#24232B" />
      <path d="M22 48V38h4l5-12h22l5 12h48v10z" fill="#DCD5FF" />
      <path d="M22 76V66h28l5-12h22l5 12h24v10z" fill="#FAF8F3" />
      <path d="M22 104V94h54l5-12h22l3 6v16z" fill="#FF725E" />
    </svg>
  );
}

export function Logo({ compact = false }: { compact?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2">
      <LogoMark size={compact ? 24 : 28} />
      <span className="display text-[19px] tracking-[-0.03em]" style={{ fontVariationSettings: "'wdth' 88, 'opsz' 24" }}>
        TabTidy
      </span>
    </span>
  );
}

const letterColors = ['#526bff', '#ff725e', '#3e9e66', '#8467f0', '#d99a1e', '#1f9db3', '#e5609c'];

/**
 * Favicon served by Chrome's local favicon cache (no network). Falls back to a
 * lettered tile when there's no icon, for restricted pages, and in the demo.
 */
export function Favicon({ url, size = 16, className = '' }: { url: string; size?: number; className?: string }) {
  const [failed, setFailed] = useState(false);
  const src = failed ? undefined : getEnv().browser.faviconUrl(url, size * 2);
  if (src) {
    return <img src={src} alt="" width={size} height={size} className={`shrink-0 rounded-[3px] ${className}`} onError={() => setFailed(true)} loading="lazy" decoding="async" />;
  }
  const host = hostnameOf(url) || url.replace(/^[a-z-]+:\/*/i, '');
  const letter = (host.replace(/^www\./, '')[0] ?? '•').toUpperCase();
  let h = 0;
  for (let i = 0; i < host.length; i++) h = (h * 31 + host.charCodeAt(i)) >>> 0;
  const bg = url.startsWith('http') ? letterColors[h % letterColors.length] : '#8a8792';
  return (
    <span aria-hidden className={`inline-flex shrink-0 items-center justify-center rounded-[4px] font-semibold text-white ${className}`} style={{ width: size, height: size, fontSize: Math.round(size * 0.62), background: bg, lineHeight: 1 }}>
      {letter}
    </span>
  );
}

export function FaviconStack({ urls, max = 4, size = 16 }: { urls: string[]; max?: number; size?: number }) {
  const shown = urls.slice(0, max);
  const extra = urls.length - shown.length;
  return (
    <span className="flex items-center">
      {shown.map((u, i) => (
        <span key={i} className="rounded-[6px] bg-surface p-[2px] ring-1 ring-line" style={{ marginLeft: i === 0 ? 0 : -5, zIndex: max - i }}>
          <Favicon url={u} size={size} />
        </span>
      ))}
      {extra > 0 && <span className="num ml-1.5 text-[12px] text-muted">+{extra}</span>}
    </span>
  );
}

export function Dot({ color, size = 8 }: { color: string; size?: number }) {
  return <span aria-hidden className="inline-block shrink-0 rounded-full" style={{ width: size, height: size, background: color }} />;
}

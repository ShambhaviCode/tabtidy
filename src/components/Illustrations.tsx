/**
 * Small spot illustrations built from the tab silhouette. Hand-drawn in SVG so
 * they stay crisp, theme with CSS variables, and cost nothing to load.
 */
export function EmptyArt({ variant }: { variant: 'empty' | 'clean' | 'error' | 'workspaces' | 'sessions' }) {
  if (variant === 'error') {
    return (
      <svg width="120" height="84" viewBox="0 0 120 84" aria-hidden>
        <path d="M20 70h80" stroke="var(--tt-line-strong)" strokeWidth="2" strokeLinecap="round" />
        <g transform="rotate(-14 46 52)">
          <path d="M22 62h48l-4-14H26z" fill="var(--tt-lavender)" />
          <rect x="18" y="62" width="56" height="8" rx="2" fill="var(--tt-lavender)" />
        </g>
        <g transform="rotate(10 76 46)">
          <path d="M54 56h44l-4-14H58z" fill="#ff725e" />
          <rect x="50" y="56" width="52" height="8" rx="2" fill="#ff725e" />
        </g>
        <path d="M88 18l-5 9M98 22l-9 5M80 14l0 10" stroke="var(--tt-fg)" strokeWidth="2.4" strokeLinecap="round" />
      </svg>
    );
  }
  if (variant === 'clean') {
    return (
      <svg width="120" height="84" viewBox="0 0 120 84" aria-hidden>
        <path d="M24 70h72" stroke="var(--tt-line-strong)" strokeWidth="2" strokeLinecap="round" />
        <path d="M34 66h52V40H34z" fill="var(--tt-mint)" />
        <path d="M34 40l4-10h20l4 10z" fill="var(--tt-mint)" />
        <path d="M30 70h60v-6H30z" fill="var(--tt-fg)" opacity="0.08" />
        <path d="M48 53l7 7 13-14" fill="none" stroke="#24232b" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M92 18v8M88 22h8M24 26v6M21 29h6" stroke="#ff725e" strokeWidth="2.2" strokeLinecap="round" />
      </svg>
    );
  }
  if (variant === 'workspaces') {
    return (
      <svg width="140" height="90" viewBox="0 0 140 90" aria-hidden>
        <path d="M14 80h112" stroke="var(--tt-line-strong)" strokeWidth="2" strokeLinecap="round" />
        <g>
          <path d="M22 74h40V40H22z" fill="var(--tt-butter)" />
          <path d="M22 40l4-8h14l4 8z" fill="var(--tt-butter)" />
        </g>
        <g>
          <path d="M50 74h40V30H50z" fill="var(--tt-lavender)" />
          <path d="M62 30l4-8h14l4 8z" fill="var(--tt-lavender)" />
        </g>
        <g>
          <path d="M78 74h40V46H78z" fill="#ff725e" />
          <path d="M96 46l4-8h14l4 8z" fill="#ff725e" />
        </g>
        <circle cx="118" cy="18" r="9" fill="none" stroke="var(--tt-fg)" strokeWidth="2.2" />
        <path d="M118 13v10M113 18h10" stroke="var(--tt-fg)" strokeWidth="2.2" strokeLinecap="round" />
      </svg>
    );
  }
  if (variant === 'sessions') {
    return (
      <svg width="140" height="90" viewBox="0 0 140 90" aria-hidden>
        <path d="M14 80h112" stroke="var(--tt-line-strong)" strokeWidth="2" strokeLinecap="round" />
        {[0, 1, 2].map((i) => (
          <g key={i} transform={`translate(${28 + i * 8} ${26 + i * 12})`}>
            <path d="M0 40h64V8H0z" fill={['var(--tt-lavender)', 'var(--tt-mint)', 'var(--tt-surface)'][i]} stroke="var(--tt-line-strong)" strokeWidth="1.5" />
            <path d="M6 8l3-7h16l3 7z" fill={['var(--tt-lavender)', 'var(--tt-mint)', 'var(--tt-surface)'][i]} stroke="var(--tt-line-strong)" strokeWidth="1.5" />
          </g>
        ))}
        <circle cx="112" cy="22" r="12" fill="none" stroke="#ff725e" strokeWidth="2.4" />
        <path d="M112 15v7l5 3" stroke="#ff725e" strokeWidth="2.4" strokeLinecap="round" fill="none" />
      </svg>
    );
  }
  // empty: one lonely tab waiting for friends
  return (
    <svg width="140" height="90" viewBox="0 0 140 90" aria-hidden>
      <path d="M14 80h112" stroke="var(--tt-line-strong)" strokeWidth="2" strokeLinecap="round" />
      <path d="M48 76h44V44H48z" fill="var(--tt-surface)" stroke="var(--tt-fg)" strokeWidth="2" />
      <path d="M54 44l5-11h22l5 11" fill="var(--tt-surface)" stroke="var(--tt-fg)" strokeWidth="2" strokeLinejoin="round" />
      <circle cx="63" cy="58" r="2.2" fill="var(--tt-fg)" />
      <circle cx="77" cy="58" r="2.2" fill="var(--tt-fg)" />
      <path d="M65 66c3 2.4 7 2.4 10 0" stroke="var(--tt-fg)" strokeWidth="2" fill="none" strokeLinecap="round" />
      <path d="M28 70h14l-2-6H30zM98 70h14l-2-6h-10z" fill="var(--tt-line-strong)" opacity="0.6" />
      <path d="M104 30l4-4M110 36h6M100 22v-6" stroke="#ff725e" strokeWidth="2.2" strokeLinecap="round" />
    </svg>
  );
}

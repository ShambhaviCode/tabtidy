// URL utilities: parsing, normalization for duplicate detection, restricted
// URL handling and site naming. Everything here is pure and synchronous.

/** Query parameters that are safe to drop everywhere: pure attribution/tracking. */
const GLOBAL_TRACKING_PARAMS = new Set([
  'fbclid', 'gclid', 'gclsrc', 'dclid', 'gbraid', 'wbraid', 'msclkid', 'yclid', 'twclid', 'ttclid',
  'li_fsh', 'igshid', 'mc_cid', 'mc_eid', '_ga', '_gl', '_hsenc', '_hsmi', 'mkt_tok', 'oly_anon_id',
  'oly_enc_id', 'vero_id', 'vero_conv', 'rb_clickid', 's_cid', 'ref_src', 'ref_url', 'spm',
  'scm', 'trk', 'trkCampaign', 'sc_channel', 'sc_campaign',
]);

/** Prefixes for tracking parameter families (utm_source, utm_medium, ...). */
const TRACKING_PREFIXES = ['utm_', 'pk_', 'mtm_', 'hsa_', 'ga_'];

/**
 * Parameters that are tracking-only on specific hosts. Kept host-scoped because
 * the same name can carry page identity elsewhere (e.g. `si`, `ref`, `feature`).
 */
const HOST_TRACKING_PARAMS: Record<string, string[]> = {
  'youtube.com': ['si', 'feature', 'pp', 'ab_channel'],
  'youtu.be': ['si', 'feature'],
  'amazon.*': ['ref', 'ref_', 'keywords', 'dib', 'dib_tag', 'linkCode', 'tag', 'linkId', 'pf_rd_r', 'pf_rd_p', 'pd_rd_r', 'pd_rd_w', 'pd_rd_wg', 'content-id', 'crid', 'sprefix', 'qid', 'sr', 'th', 'psc'],
  'twitter.com': ['s', 't', 'ref_src'],
  'x.com': ['s', 't'],
  'instagram.com': ['igsh', 'img_index'],
  'linkedin.com': ['trk', 'trackingId', 'refId', 'lipi', 'midToken', 'midSig'],
  'reddit.com': ['share_id', 'utm_name', 'rdt'],
  'spotify.com': ['si', 'nd', 'context'],
  'medium.com': ['source', 'sk'],
};

const RESTRICTED_SCHEMES = ['chrome:', 'chrome-extension:', 'chrome-untrusted:', 'chrome-search:', 'devtools:', 'edge:', 'brave:', 'opera:', 'vivaldi:', 'about:', 'view-source:', 'file:', 'data:', 'blob:', 'javascript:'];

/** Schemes we refuse to open when restoring, regardless of where the URL came from. */
const UNSAFE_OPEN_SCHEMES = new Set(['javascript:', 'data:', 'blob:', 'file:', 'vbscript:']);

export function safeParse(url: string): URL | null {
  try {
    return new URL(url);
  } catch {
    return null;
  }
}

export function stripWww(host: string): string {
  return host.startsWith('www.') ? host.slice(4) : host;
}

export function hostnameOf(url: string): string {
  const u = safeParse(url);
  if (!u) return '';
  return stripWww(u.hostname.toLowerCase());
}

export function isRestrictedUrl(url: string): boolean {
  const lower = url.trim().toLowerCase();
  if (!lower) return true;
  return RESTRICTED_SCHEMES.some((s) => lower.startsWith(s));
}

export function isNewTabUrl(url: string): boolean {
  const lower = url.toLowerCase();
  return lower === '' || lower === 'about:blank' || lower.startsWith('chrome://newtab') || lower.startsWith('chrome-search://local-ntp') || lower.startsWith('edge://newtab');
}

export type OpenCheck = { ok: true; url: string } | { ok: false; reason: string };

/** Decide whether a stored URL is safe and possible to reopen from an extension. */
export function checkOpenable(url: string): OpenCheck {
  const trimmed = (url ?? '').trim();
  if (!trimmed) return { ok: false, reason: 'Empty address' };
  const u = safeParse(trimmed);
  if (!u) return { ok: false, reason: 'Not a valid address' };
  const scheme = u.protocol.toLowerCase();
  if (UNSAFE_OPEN_SCHEMES.has(scheme)) return { ok: false, reason: `${scheme.replace(':', '')} links can't be reopened by extensions` };
  if (scheme === 'chrome-extension:') return { ok: false, reason: 'Pages from other extensions can’t be reopened' };
  if (scheme === 'http:' || scheme === 'https:' || scheme === 'ftp:') return { ok: true, url: u.href };
  if (scheme === 'chrome:' || scheme === 'edge:' || scheme === 'about:') {
    // Chrome lets extensions open some internal pages; we try and report failures honestly.
    return { ok: true, url: u.href };
  }
  return { ok: false, reason: `Unsupported address type (${scheme})` };
}

function hostMatchesKey(host: string, key: string): boolean {
  if (key.endsWith('.*')) {
    const base = key.slice(0, -2);
    return new RegExp(`(^|\\.)${base.replace(/\./g, '\\.')}\\.[a-z]{2,3}(\\.[a-z]{2})?$`).test(host);
  }
  return host === key || host.endsWith('.' + key);
}

function isTrackingParam(name: string, host: string): boolean {
  const lower = name.toLowerCase();
  if (GLOBAL_TRACKING_PARAMS.has(lower)) return true;
  if (TRACKING_PREFIXES.some((p) => lower.startsWith(p))) return true;
  for (const [key, params] of Object.entries(HOST_TRACKING_PARAMS)) {
    if (hostMatchesKey(host, key) && params.includes(name)) return true;
  }
  return false;
}

/**
 * Fragments normally point inside the same page and are dropped. Hash-routed
 * single-page apps (`#/inbox`, `#!/item/2`) use the fragment as the page identity,
 * so those are kept.
 */
function keepFragment(hash: string): boolean {
  return hash.startsWith('#/') || hash.startsWith('#!');
}

export interface NormalizedUrl {
  /** Stable identity key. Equal keys mean "the same page". */
  key: string;
  host: string;
  restricted: boolean;
}

/**
 * Normalize a URL into an identity key for duplicate detection.
 *
 * Rules (conservative: when unsure, keep pages distinct):
 * - scheme and host lowercased, default ports and a leading `www.` removed
 * - `http` and `https` stay distinct (they can serve different content)
 * - trailing slash removed from non-root paths; path case is preserved
 * - fragment removed unless it looks like a SPA route (`#/`, `#!`)
 * - known tracking parameters removed; all other parameters kept and sorted
 *   by name (stable, so repeated keys keep their relative order)
 * - youtu.be/ID canonicalized to youtube.com/watch?v=ID
 * - restricted/internal URLs are compared verbatim (minus trailing slash)
 */
export function normalizeUrl(raw: string): NormalizedUrl {
  const input = (raw ?? '').trim();
  const u = safeParse(input);
  if (!u) return { key: input, host: '', restricted: true };

  const scheme = u.protocol.toLowerCase();
  if (scheme !== 'http:' && scheme !== 'https:') {
    return { key: input.replace(/\/+$/, ''), host: u.hostname.toLowerCase(), restricted: isRestrictedUrl(input) };
  }

  let host = stripWww(u.hostname.toLowerCase());
  let path = u.pathname || '/';
  const params = [...u.searchParams.entries()];

  // youtu.be/<id> -> youtube.com/watch?v=<id>
  if (host === 'youtu.be' && path.length > 1) {
    params.unshift(['v', path.slice(1).split('/')[0] ?? '']);
    host = 'youtube.com';
    path = '/watch';
  }
  if (host === 'm.youtube.com') host = 'youtube.com';

  const port = u.port && !((scheme === 'http:' && u.port === '80') || (scheme === 'https:' && u.port === '443')) ? `:${u.port}` : '';

  // Amazon encodes attribution as a trailing `/ref=...` path segment.
  if (hostMatchesKey(host, 'amazon.*')) path = path.replace(/\/ref=[^/]*$/, '');

  if (path.length > 1) path = path.replace(/\/+$/, '') || '/';

  const kept = params
    .filter(([name]) => !isTrackingParam(name, host))
    .map((entry, i) => ({ entry, i }))
    .sort((a, b) => (a.entry[0] < b.entry[0] ? -1 : a.entry[0] > b.entry[0] ? 1 : a.i - b.i))
    .map(({ entry }) => entry);

  const query = kept.length
    ? '?' + kept.map(([k, v]) => `${encodeURIComponent(k)}${v === '' ? '' : '=' + encodeURIComponent(v)}`).join('&')
    : '';

  const hash = keepFragment(u.hash) ? u.hash : '';

  return { key: `${scheme}//${host}${port}${path}${query}${hash}`, host, restricted: false };
}

// ---------- Site naming ----------

/** Second-level suffixes where the registrable domain has three labels. */
const MULTI_PART_SUFFIXES = new Set([
  'co.uk', 'org.uk', 'ac.uk', 'gov.uk', 'co.in', 'org.in', 'gov.in', 'ac.in', 'net.in', 'com.au', 'net.au', 'org.au', 'edu.au',
  'co.jp', 'ne.jp', 'or.jp', 'com.br', 'com.mx', 'com.sg', 'com.tr', 'co.nz', 'co.za', 'com.cn', 'com.hk', 'co.kr',
  'github.io', 'gitlab.io', 'vercel.app', 'netlify.app', 'pages.dev', 'herokuapp.com', 'web.app', 'firebaseapp.com',
  'blogspot.com', 'substack.com', 'notion.site', 'readthedocs.io', 'wordpress.com', 'tumblr.com', 'medium.com',
]);

/** Approximate registrable domain (eTLD+1) without shipping the full public suffix list. */
export function registrableDomain(host: string): string {
  const h = stripWww(host.toLowerCase());
  if (!h || /^\d+\.\d+\.\d+\.\d+$/.test(h) || h === 'localhost' || h.startsWith('[')) return h;
  const labels = h.split('.');
  if (labels.length <= 2) return h;
  const lastTwo = labels.slice(-2).join('.');
  if (MULTI_PART_SUFFIXES.has(lastTwo)) return labels.slice(-3).join('.');
  return lastTwo;
}

const SITE_NAMES: Record<string, string> = {
  'github.com': 'GitHub', 'gitlab.com': 'GitLab', 'stackoverflow.com': 'Stack Overflow', 'youtube.com': 'YouTube',
  'google.com': 'Google', 'notion.so': 'Notion', 'figma.com': 'Figma', 'linkedin.com': 'LinkedIn', 'reddit.com': 'Reddit',
  'x.com': 'X', 'twitter.com': 'X', 'wikipedia.org': 'Wikipedia', 'amazon.in': 'Amazon', 'amazon.com': 'Amazon',
  'npmjs.com': 'npm', 'mdn.dev': 'MDN', 'mozilla.org': 'Mozilla', 'medium.com': 'Medium', 'arxiv.org': 'arXiv',
};

/** Human label for a site, used when grouping unknown sites together. */
export function siteName(host: string): string {
  const domain = registrableDomain(host);
  if (SITE_NAMES[domain]) return SITE_NAMES[domain]!;
  const label = domain.split('.')[0] ?? domain;
  if (!label) return 'Other';
  if (label.length <= 3) return label.toUpperCase();
  return label.charAt(0).toUpperCase() + label.slice(1);
}

/** Short display form of a URL for secondary text. */
export function displayUrl(url: string): string {
  const u = safeParse(url);
  if (!u) return url;
  if (u.protocol !== 'http:' && u.protocol !== 'https:') return url;
  const path = u.pathname === '/' ? '' : u.pathname;
  return stripWww(u.hostname) + path;
}

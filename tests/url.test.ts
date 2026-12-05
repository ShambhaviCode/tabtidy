import { describe, expect, it } from 'vitest';
import { checkOpenable, displayUrl, isRestrictedUrl, normalizeUrl, registrableDomain, siteName } from '@/utils/url';

const key = (u: string) => normalizeUrl(u).key;

describe('normalizeUrl', () => {
  it('treats trailing slashes, case of host and www as the same page', () => {
    expect(key('https://WWW.Example.com/docs/')).toBe(key('https://example.com/docs'));
    expect(key('https://example.com/')).toBe(key('https://example.com'));
  });

  it('keeps path case (paths are case-sensitive on most servers)', () => {
    expect(key('https://example.com/Docs')).not.toBe(key('https://example.com/docs'));
  });

  it('drops in-page fragments but keeps SPA hash routes', () => {
    expect(key('https://example.com/a#section-2')).toBe(key('https://example.com/a'));
    expect(key('https://mail.google.com/mail/u/0/#inbox')).toBe(key('https://mail.google.com/mail/u/0/'));
    expect(key('https://app.example.com/#/inbox')).not.toBe(key('https://app.example.com/#/settings'));
    expect(key('https://x.example/#!/item/2')).not.toBe(key('https://x.example/#!/item/3'));
  });

  it('removes known tracking parameters', () => {
    expect(key('https://example.com/post?utm_source=x&utm_medium=y&fbclid=abc')).toBe(key('https://example.com/post'));
    expect(key('https://example.com/post?gclid=1&id=7')).toBe(key('https://example.com/post?id=7'));
  });

  it('keeps query strings that change page identity', () => {
    expect(key('https://www.youtube.com/watch?v=AAA')).not.toBe(key('https://www.youtube.com/watch?v=BBB'));
    expect(key('https://example.com/search?q=cats')).not.toBe(key('https://example.com/search?q=dogs'));
    expect(key('https://example.com/list?page=2')).not.toBe(key('https://example.com/list?page=3'));
  });

  it('does not strip host-specific tracking params on other hosts', () => {
    // `si` is tracking on YouTube but could be meaningful elsewhere.
    expect(key('https://www.youtube.com/watch?v=A&si=zz')).toBe(key('https://www.youtube.com/watch?v=A'));
    expect(key('https://example.com/p?si=1')).not.toBe(key('https://example.com/p'));
  });

  it('sorts parameters so order does not matter', () => {
    expect(key('https://example.com/p?b=2&a=1')).toBe(key('https://example.com/p?a=1&b=2'));
  });

  it('canonicalizes youtu.be and Amazon ref paths', () => {
    expect(key('https://youtu.be/dQw4w9WgXcQ?si=abc')).toBe(key('https://www.youtube.com/watch?v=dQw4w9WgXcQ'));
    expect(key('https://www.amazon.in/dp/B0CX23V2ZK/ref=sr_1_3?keywords=laptop&qid=1')).toBe(key('https://www.amazon.in/dp/B0CX23V2ZK?keywords=laptop'));
  });

  it('keeps http and https distinct, removes default ports', () => {
    expect(key('http://example.com/a')).not.toBe(key('https://example.com/a'));
    expect(key('https://example.com:443/a')).toBe(key('https://example.com/a'));
    expect(key('http://localhost:5173/')).not.toBe(key('http://localhost:3000/'));
  });

  it('handles restricted and malformed URLs without throwing', () => {
    expect(normalizeUrl('chrome://settings/').restricted).toBe(true);
    expect(normalizeUrl('not a url').restricted).toBe(true);
    expect(normalizeUrl('').key).toBe('');
  });
});

describe('isRestrictedUrl / checkOpenable', () => {
  it('flags browser-internal pages', () => {
    for (const u of ['chrome://extensions', 'chrome-extension://abc/page.html', 'about:blank', 'file:///etc/passwd', 'edge://settings', 'view-source:https://a.com']) {
      expect(isRestrictedUrl(u)).toBe(true);
    }
    expect(isRestrictedUrl('https://example.com')).toBe(false);
  });

  it('refuses to reopen dangerous schemes', () => {
    expect(checkOpenable('javascript:alert(1)').ok).toBe(false);
    expect(checkOpenable('data:text/html,<script>').ok).toBe(false);
    expect(checkOpenable('file:///C:/secret.txt').ok).toBe(false);
    expect(checkOpenable('chrome-extension://abc/x.html').ok).toBe(false);
    expect(checkOpenable('').ok).toBe(false);
    expect(checkOpenable('https://example.com').ok).toBe(true);
  });
});

describe('site helpers', () => {
  it('finds registrable domains including multi-part suffixes', () => {
    expect(registrableDomain('docs.github.com')).toBe('github.com');
    expect(registrableDomain('www.bbc.co.uk')).toBe('bbc.co.uk');
    expect(registrableDomain('shop.example.co.in')).toBe('example.co.in');
    expect(registrableDomain('me.github.io')).toBe('me.github.io');
    expect(registrableDomain('localhost')).toBe('localhost');
  });
  it('names sites', () => {
    expect(siteName('github.com')).toBe('GitHub');
    expect(siteName('app.acmecorp.io')).toBe('Acmecorp');
    expect(displayUrl('https://www.example.com/a/b')).toBe('example.com/a/b');
  });
});

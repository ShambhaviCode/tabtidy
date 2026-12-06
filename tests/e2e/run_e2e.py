"""
End-to-end test of the built extension in a real Chrome (Chrome for Testing).

- Serves realistic pages for real hostnames from a local HTTPS server, using
  Chrome's --host-resolver-rules so github.com etc. resolve to 127.0.0.1.
  Nothing goes to the internet.
- Loads dist/ as an unpacked extension and drives the popup and workspace page
  with Playwright, asserting on real chrome.tabs / chrome.tabGroups state.
- Restarts the browser with the same profile to check restart recovery.

Usage: python3 tests/e2e/run_e2e.py [path-to-chrome]
Writes screenshots to tests/e2e/out/ and prints a JSON report.
"""
import http.server, json, os, pathlib, shutil, ssl, subprocess, sys, tempfile, threading, time, traceback, urllib.parse
from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parents[2]
DIST = pathlib.Path(os.environ.get('TABTIDY_EXT_DIR', ROOT / 'dist'))
OUT = ROOT / 'tests/e2e/out'
CHROME = sys.argv[1] if len(sys.argv) > 1 else '/usr/bin/google-chrome'

PAGES = [
    ('https://mail.google.com/mail/u/0/', 'Inbox (12) - Gmail', True),
    ('https://calendar.google.com/calendar/u/0/r/week', 'Google Calendar - Week of Dec 7', True),
    ('https://github.com/ShambhaviCode/capstone/pull/42', 'Add offline sync queue · Pull Request #42', False),
    ('https://www.amazon.in/dp/B0CX23V2ZK/ref=sr_1_3?keywords=laptop', 'ASUS Vivobook 15 : Amazon.in: Computers', False),
    ('https://stackoverflow.com/questions/57612337/indexeddb-transaction-inactive', 'IndexedDB transaction is not active - Stack Overflow', False),
    ('https://www.youtube.com/watch?v=Ke90Tje7VS0', 'React Full Course for Beginners - Tutorial - YouTube', False),
    ('https://docs.google.com/document/d/1x9Fq/edit', 'Capstone Report — Draft 3 - Google Docs', False),
    ('https://arxiv.org/abs/2310.06825', '[2310.06825] Conflict-free Replicated Data Types: An Overview', False),
    ('https://www.flipkart.com/lenovo-ideapad-slim-3/p/itm6a7e1', 'Lenovo IdeaPad Slim 3 - Flipkart', False),
    ('https://developer.mozilla.org/en-US/docs/Web/API/IndexedDB_API', 'IndexedDB API - Web APIs | MDN', False),
    ('https://www.figma.com/design/k2Lp/capstone-ui', 'Capstone UI — Figma', False),
    ('https://www.amazon.in/dp/B0CX23V2ZK/?utm_source=share', 'ASUS Vivobook 15 : Amazon.in: Computers', False),
    ('https://scholar.google.com/scholar?q=offline+first+sync', 'offline first sync - Google Scholar', False),
    ('https://nptel.ac.in/courses/106105171', 'NPTEL :: Computer Science - Distributed Systems', False),
    ('https://github.com/ShambhaviCode/capstone/issues/17', 'Sync conflicts when two devices edit · Issue #17', False),
    ('https://medium.com/@ink/designing-local-first-software', 'Designing local-first software — Medium', False),
    ('https://www.makemytrip.com/hotels/goa-hotels.html', 'Hotels in Goa | MakeMyTrip', False),
    ('https://www.notion.so/Capstone-sprint-board-7d2', 'Capstone sprint board', False),
    ('https://news.ycombinator.com/item?id=42301', 'Local-first software: you own your data | Hacker News', False),
    ('https://react.dev/reference/react/useSyncExternalStore', 'useSyncExternalStore – React', False),
    ('https://www.smartprix.com/laptops/compare', 'Compare Laptops | Smartprix', False),
    ('https://www.coursera.org/learn/cloud-computing/lecture/Xk2', 'Lecture 4: Gossip Protocols | Coursera', False),
    ('https://stackoverflow.com/questions/57612337/indexeddb-transaction-inactive#answer-1', 'IndexedDB transaction is not active - Stack Overflow', False),
    ('https://www.irctc.co.in/nget/train-search', 'IRCTC Next Generation eTicketing System', False),
    ('https://www.thehindu.com/news/national/article68953.ece', 'Monsoon session: key bills to watch - The Hindu', False),
    ('https://linear.app/capstone/issue/CAP-88', 'CAP-88 Ship onboarding flow', False),
    ('https://www.geeksforgeeks.org/vector-clocks-in-distributed-systems/', 'Vector Clocks in Distributed Systems - GeeksforGeeks', False),
    ('https://intranet.acmecorp.io/wiki/onboarding', 'Onboarding — Acme wiki', False),
    ('https://intranet.acmecorp.io/wiki/payroll', 'Payroll — Acme wiki', False),
    ('https://intranet.acmecorp.io/people', 'People — Acme', False),
    ('chrome://version/', 'About Version', False),
]
WINDOW2 = [
    ('https://www.netflix.com/browse', 'Home - Netflix'),
    ('https://www.goibibo.com/flights/', 'Flight Booking | Goibibo'),
    ('https://www.zomato.com/goa/restaurants', 'Best Restaurants in Goa - Zomato'),
]
TITLES = {u: t for u, t, _ in PAGES} | {u: t for u, t in WINDOW2}
COLORS = ['#526bff', '#ff725e', '#3e9e66', '#8467f0', '#d99a1e', '#1f9db3', '#e5609c']


class Handler(http.server.BaseHTTPRequestHandler):
    def log_message(self, *a):
        pass

    def do_GET(self):
        host = self.headers.get('Host', '').split(':')[0]
        url = f'https://{host}{self.path}'
        title = TITLES.get(url) or TITLES.get(url.split('#')[0]) or next((t for u, t in TITLES.items() if u.split('?')[0].split('#')[0] == url.split('?')[0]), host)
        if self.path.endswith('favicon.ico') or self.path.startswith('/_icon'):
            color = COLORS[sum(map(ord, host)) % len(COLORS)]
            letter = (host.replace('www.', '')[:1] or '?').upper()
            svg = f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" rx="7" fill="{color}"/><text x="16" y="22" font-family="Arial" font-weight="700" font-size="18" fill="#fff" text-anchor="middle">{letter}</text></svg>'
            body = svg.encode()
            self.send_response(200)
            self.send_header('Content-Type', 'image/svg+xml')
        else:
            body = f'<!doctype html><html><head><meta charset="utf-8"><title>{title}</title><link rel="icon" href="/_icon.svg" type="image/svg+xml"></head><body style="font-family:sans-serif;padding:40px"><h1>{title}</h1><p>{url}</p></body></html>'.encode()
            self.send_response(200)
            self.send_header('Content-Type', 'text/html; charset=utf-8')
        self.send_header('Content-Length', str(len(body)))
        self.end_headers()
        self.wfile.write(body)


def start_server(tmp):
    cert, key = tmp / 'cert.pem', tmp / 'key.pem'
    subprocess.run(['openssl', 'req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-keyout', str(key), '-out', str(cert), '-days', '2', '-subj', '/CN=e2e'], check=True, capture_output=True)
    httpd = http.server.ThreadingHTTPServer(('127.0.0.1', 443), Handler)
    ctx = ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER)
    ctx.load_cert_chain(cert, key)
    httpd.socket = ctx.wrap_socket(httpd.socket, server_side=True)
    threading.Thread(target=httpd.serve_forever, daemon=True).start()
    return httpd


results = []


def check(name, cond, detail=''):
    results.append({'check': name, 'ok': bool(cond), 'detail': detail})
    print(('PASS ' if cond else 'FAIL ') + name + (f' — {detail}' if detail else ''), flush=True)


def launch(p, profile):
    ctx = p.chromium.launch_persistent_context(
        str(profile),
        executable_path=CHROME,
        headless=True,
        viewport={'width': 1280, 'height': 860},
        device_scale_factor=2,
        args=[
            f'--disable-extensions-except={DIST}',
            f'--load-extension={DIST}',
            '--host-resolver-rules=MAP * 127.0.0.1, EXCLUDE localhost',
            '--ignore-certificate-errors',
            '--no-proxy-server',
            '--no-first-run',
        ],
    )
    sw = ctx.service_workers[0] if ctx.service_workers else ctx.wait_for_event('serviceworker', timeout=15000)
    ext_id = sw.url.split('/')[2]
    return ctx, sw, ext_id


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    tmp = pathlib.Path(tempfile.mkdtemp())
    profile = tmp / 'profile'
    httpd = start_server(tmp)
    console_errors = []
    timings = {}
    with sync_playwright() as p:
        ctx, sw, ext_id = launch(p, profile)
        base = f'chrome-extension://{ext_id}'
        check('extension loads and service worker starts', bool(ext_id), ext_id)

        # Close the welcome tab opened on install and the default blank page.
        time.sleep(1.5)
        all_urls = sw.evaluate('async () => (await chrome.tabs.query({})).map(t => t.url || t.pendingUrl)')
        check('install opens the welcome page', any('workspace.html#welcome' in u for u in all_urls), ', '.join(all_urls))

        urls1 = [u for u, _, _ in PAGES]
        urls2 = [u for u, _ in WINDOW2]
        w2 = sw.evaluate('async (urls) => (await chrome.windows.create({url: urls, focused: false})).id', urls2)
        w1 = sw.evaluate('async (urls) => (await chrome.windows.create({url: urls, focused: true})).id', urls1)
        for pg in list(ctx.pages):
            if pg.url in ('about:blank',) or 'workspace.html' in pg.url:
                pg.close()
        sw.evaluate('async (w) => { const tabs = await chrome.tabs.query({windowId: w}); for (const t of tabs.slice(0,2)) await chrome.tabs.update(t.id, {pinned: true}); }', w1)
        time.sleep(3.0)  # let pages load titles/favicons
        n1 = sw.evaluate('async (w) => (await chrome.tabs.query({windowId: w})).length', w1)
        check('test browser has real tabs in two windows', n1 == len(PAGES), f'window 1: {n1} tabs')

        def open_popup():
            sw.evaluate('async (w) => chrome.windows.update(w, {focused: true})', w1)
            t0 = time.time()
            pg = ctx.new_page()
            pg.on('console', lambda m: console_errors.append(f'popup {m.type}: {m.text}') if m.type == 'error' else None)
            pg.on('pageerror', lambda e: console_errors.append(f'popup pageerror: {e}'))
            # Open the popup document in a tab of a separate window so "current window" is window 1.
            pg.set_viewport_size({'width': 380, 'height': 600})
            pg.goto(f'{base}/popup.html')
            pg.get_by_text('tabs', exact=False).first.wait_for()
            pg.wait_for_function("() => /\\d+ tabs/.test(document.body.innerText)")
            return pg, (time.time() - t0) * 1000

        # The popup page itself lives in a tab; move it to its own window so it doesn't count as window 1.
        popup, ms = open_popup()
        popup_tab_window = sw.evaluate("async (u) => { const [t] = await chrome.tabs.query({url: u}); const w = await chrome.windows.create({tabId: t.id, focused: false}); await chrome.windows.update(%d, {focused: true}); return w.id; }" % w1, f'{base}/popup.html')
        popup.goto(f'{base}/popup.html?window={w1}')
        popup.wait_for_function("() => /\\d+ tabs/.test(document.body.innerText)")
        t0 = time.time()
        popup.reload()
        popup.wait_for_function("() => /\\d+ tabs/.test(document.body.innerText)")
        timings['popup_ready_ms'] = round((time.time() - t0) * 1000)
        time.sleep(0.6)
        header_count = popup.locator('header').inner_text()
        check('popup shows the real tab count for the window', f'{len(PAGES)} tabs' in header_count, header_count.replace('\n', ' '))
        popup.screenshot(path=str(OUT / '01-popup-home.png'))

        before = sw.evaluate('async (w) => (await chrome.tabs.query({windowId: w})).map(t => t.url)', w1)

        # ---- Preview ----
        popup.get_by_role('button', name='Preview').click()
        try:
            popup.get_by_role('button', name='Group ').wait_for(timeout=8000)
        except Exception:
            popup.screenshot(path=str(OUT / 'debug-preview.png'))
            print(popup.locator('body').inner_text()[:1500])
            print(console_errors)
            raise
        time.sleep(0.9)
        popup.screenshot(path=str(OUT / '02-popup-preview.png'))
        preview_text = popup.locator('main').inner_text()
        check('preview proposes Development, Shopping and Work groups', all(x in preview_text for x in ['Development', 'Shopping', 'Work']))
        check('preview groups unknown intranet site by name', 'Acmecorp' in preview_text)
        # exclude Shopping group to prove approvals are honored
        popup.get_by_role('checkbox', name='Include Shopping').click()
        popup.get_by_role('button', name='Group ').click()
        popup.get_by_text('Tidied').wait_for(timeout=8000)
        time.sleep(0.6)
        popup.screenshot(path=str(OUT / '03-popup-success.png'))
        groups = sw.evaluate('async (w) => (await chrome.tabGroups.query({windowId: w})).map(g => ({title: g.title, color: g.color}))', w1)
        titles = [g['title'] for g in groups]
        check('approved groups were created in Chrome', 'Development' in titles and 'Work' in titles, ', '.join(titles))
        check('unticked group was not created', 'Shopping' not in titles)
        after = sw.evaluate('async (w) => (await chrome.tabs.query({windowId: w})).map(t => t.url)', w1)
        check('organizing never closes tabs', sorted(after) == sorted(before), f'{len(before)} -> {len(after)}')
        pinned_ok = sw.evaluate('async (w) => (await chrome.tabs.query({windowId: w, pinned: true})).every(t => t.groupId === -1)', w1)
        check('pinned tabs stay pinned and ungrouped', pinned_ok)
        contiguous = sw.evaluate('''async (w) => { const tabs = await chrome.tabs.query({windowId: w}); const by = {}; for (const t of tabs) if (t.groupId !== -1) (by[t.groupId] ??= []).push(t.index); return Object.values(by).every(ix => Math.max(...ix) - Math.min(...ix) + 1 === ix.length); }''', w1)
        check('each group is contiguous in the tab strip', contiguous)

        # ---- Undo ----
        popup.get_by_role('button', name='Undo').click()
        time.sleep(1.2)
        undone = sw.evaluate('async (w) => (await chrome.tabs.query({windowId: w})).map(t => t.url)', w1)
        groups_after_undo = sw.evaluate('async (w) => (await chrome.tabGroups.query({windowId: w})).length', w1)
        check('undo restores original order exactly', undone == before)
        check('undo removes the groups it created', groups_after_undo == 0, str(groups_after_undo))

        # ---- Tidy my tabs (one click) ----
        popup.get_by_role('button', name='Tidy my tabs').click()
        popup.get_by_text('Tidied').wait_for(timeout=8000)
        groups = sw.evaluate('async (w) => (await chrome.tabGroups.query({windowId: w})).map(g => g.title)', w1)
        check('one-click Tidy groups the window', len(groups) >= 4, ', '.join(groups))
        popup.get_by_role('button', name='Done').click()
        time.sleep(0.5)
        popup.screenshot(path=str(OUT / '04-popup-after-tidy.png'))
        # Re-running tidy must not create duplicate groups
        popup.get_by_role('button', name='Tidy my tabs').click()
        popup.get_by_text('Already tidy').or_(popup.get_by_text('Tidied')).first.wait_for(timeout=8000)
        groups2 = sw.evaluate('async (w) => (await chrome.tabGroups.query({windowId: w})).map(g => g.title)', w1)
        check('tidying twice reuses groups instead of duplicating', sorted(groups2) == sorted(groups), ', '.join(groups2))
        popup.get_by_role('button', name='Done').click()

        # ---- Duplicates ----
        popup.get_by_role('button', name='Duplicates').click()
        time.sleep(0.5)
        popup.screenshot(path=str(OUT / '05-popup-duplicates.png'))
        dup_text = popup.locator('main').inner_text()
        check('duplicates found via normalization (tracking param, #fragment)', 'Amazon' in dup_text and 'Stack Overflow' in dup_text)
        count_before = sw.evaluate('async () => (await chrome.tabs.query({})).length')
        popup.get_by_role('button', name='Close 2 tabs').click()
        popup.locator('dialog[open]').wait_for()
        popup.screenshot(path=str(OUT / '06-popup-confirm.png'))
        popup.locator('dialog[open]').get_by_role('button', name='Close 2 tabs').click()
        time.sleep(1.0)
        count_after = sw.evaluate('async () => (await chrome.tabs.query({})).length')
        check('duplicates close only after confirmation', count_after == count_before - 2, f'{count_before} -> {count_after}')
        popup.keyboard.press('Escape')
        time.sleep(0.3)

        # ---- Search ----
        popup.keyboard.press('/')
        popup.keyboard.type('gossip')
        time.sleep(0.3)
        popup.screenshot(path=str(OUT / '07-popup-search.png'))
        t0 = time.time()
        popup.keyboard.press('Enter')
        time.sleep(0.8)
        active = sw.evaluate('async (w) => (await chrome.tabs.query({windowId: w, active: true}))[0].url', w1)
        check('search + Enter switches to the matching tab', 'coursera.org' in active, active)

        # ---- Save workspace from popup ----
        popup.reload()
        popup.wait_for_function("() => /\\d+ tabs/.test(document.body.innerText)")
        popup.get_by_role('button', name='Save').click()
        popup.locator('input').fill('Capstone sprint')
        popup.screenshot(path=str(OUT / '08-popup-save.png'))
        popup.locator('form').get_by_role('button', name='Save workspace').click()
        time.sleep(0.8)
        ws = sw.evaluate("async () => (await chrome.storage.local.get('tt.workspaces'))['tt.workspaces']")
        check('workspace saved to local storage', ws and ws[0]['name'] == 'Capstone sprint' and len(ws[0]['tabs']) > 20, f"{len(ws[0]['tabs']) if ws else 0} tabs")
        check('saved workspace keeps pins and groups', any(t.get('pinned') for t in ws[0]['tabs']) and len(ws[0]['groups']) >= 4)
        check('restricted chrome:// page stored, not opened as data', any(t['url'].startswith('chrome://version') for t in ws[0]['tabs']))

        # ---- Workspace page ----
        wp = ctx.new_page()
        wp.on('console', lambda m: console_errors.append(f'workspace {m.type}: {m.text}') if m.type == 'error' else None)
        wp.on('pageerror', lambda e: console_errors.append(f'workspace pageerror: {e}'))
        wp.set_viewport_size({'width': 1280, 'height': 860})
        wp.goto(f'{base}/workspace.html#all')
        wp.get_by_text('This window').or_(wp.get_by_text('Window 1')).first.wait_for()
        time.sleep(1.0)
        wp.screenshot(path=str(OUT / '10-workspace-all.png'))
        wp.goto(f'{base}/workspace.html#workspaces')
        time.sleep(0.8)
        wp.screenshot(path=str(OUT / '11-workspace-workspaces.png'))
        wp.keyboard.press('Control+k')
        wp.keyboard.type('capst')
        time.sleep(0.4)
        wp.screenshot(path=str(OUT / '12-workspace-search.png'))
        res_text = wp.locator('[role=listbox]').inner_text()
        check('search covers workspace names and tab titles', 'Capstone sprint' in res_text and 'Capstone Report' in res_text)
        wp.keyboard.press('Escape')

        # Save all windows as a session, close window 2, restore twice.
        wp.goto(f'{base}/workspace.html#sessions')
        wp.get_by_role('button', name='Save all windows').click()
        wp.locator('dialog[open] input').fill('Before lunch')
        wp.locator('dialog[open]').get_by_role('button', name='Save session').click()
        time.sleep(0.8)
        sw.evaluate('async (w) => chrome.windows.remove(w)', w2)
        time.sleep(0.8)
        sessions = sw.evaluate("async () => (await chrome.storage.local.get('tt.sessions'))['tt.sessions']")
        sid = next(s['id'] for s in sessions if s['name'] == 'Before lunch')
        wp.reload()
        time.sleep(0.8)
        wp.screenshot(path=str(OUT / '13-workspace-sessions.png'))
        n_before = sw.evaluate('async () => (await chrome.tabs.query({})).length')
        def restore_first():
            wp.get_by_role('button', name='Restore').first.click()
            dlg = wp.locator('dialog[open]')
            try:
                dlg.wait_for(timeout=1500)
                wp.screenshot(path=str(OUT / '13b-restore-confirm.png'))
                dlg.get_by_role('button', name='Restore').click()
            except Exception:
                pass
        restore_first()
        time.sleep(3.0)
        n_after = sw.evaluate('async () => (await chrome.tabs.query({})).length')
        restored_urls = sw.evaluate('async () => (await chrome.tabs.query({})).map(t => t.url)')
        check('restoring a session reopens only what is missing', n_after - n_before == len(WINDOW2), f'+{n_after - n_before} tabs')
        check('restored tabs include the closed window', all(any(u.startswith(x.split('?')[0]) for u in restored_urls) for x in urls2))
        restore_first()
        time.sleep(2.5)
        n_again = sw.evaluate('async () => (await chrome.tabs.query({})).length')
        check('restoring twice is idempotent', n_again == n_after, f'{n_after} -> {n_again}')

        wp.goto(f'{base}/workspace.html#recent')
        time.sleep(0.8)
        wp.screenshot(path=str(OUT / '14-workspace-recent.png'))
        recent_text = wp.locator('main').inner_text()
        check('recently closed lists real closed tabs', 'Stack Overflow' in recent_text or 'Amazon' in recent_text)

        wp.goto(f'{base}/workspace.html#settings')
        time.sleep(0.6)
        wp.screenshot(path=str(OUT / '15-workspace-settings.png'), full_page=True)
        # add a rule through the UI and check it takes effect
        wp.get_by_label('Value').fill('acmecorp.io')
        wp.get_by_label('Category').select_option('work')
        wp.get_by_role('button', name='Add rule').click()
        wp.get_by_label('Test address').fill('intranet.acmecorp.io/people')
        time.sleep(0.3)
        rule_text = wp.locator('main').inner_text()
        check('user rule classifies an unknown site', 'Your rule' in rule_text)

        # dark theme
        wp.get_by_role('radio', name='Dark').click()
        wp.goto(f'{base}/workspace.html#workspaces')
        time.sleep(0.7)
        wp.screenshot(path=str(OUT / '16-workspace-dark.png'))
        popup.reload()
        popup.wait_for_function("() => /\\d+ tabs/.test(document.body.innerText)")
        time.sleep(0.5)
        popup.screenshot(path=str(OUT / '09-popup-dark.png'))
        wp.get_by_role('radio', name='System').first.click() if wp.get_by_role('radio', name='System').count() else None

        # Search latency on the real page with the real index
        time.sleep(3.0)  # allow the debounced snapshot to be written
        snap = sw.evaluate("async () => !!(await chrome.storage.local.get('tt.autosnapshot'))['tt.autosnapshot']")
        check('background keeps a restart snapshot', snap)
        ctx.close()

        # ---- Browser restart ----
        ctx, sw, ext_id = launch(p, profile)
        time.sleep(2.0)
        sessions = sw.evaluate("async () => (await chrome.storage.local.get('tt.sessions'))['tt.sessions'] || []")
        br = [s for s in sessions if s['source'] == 'before-restart']
        check('after a browser restart, previous tabs are kept as a session', len(br) == 1 and sum(len(w['tabs']) for w in br[0]['windows']) > 20, br[0]['name'] if br else 'none')
        ws = sw.evaluate("async () => (await chrome.storage.local.get('tt.workspaces'))['tt.workspaces']")
        check('workspaces persist across restart', ws and ws[0]['name'] == 'Capstone sprint')
        ctx.close()

    httpd.shutdown()
    shutil.rmtree(tmp, ignore_errors=True)
    errors = [e for e in console_errors if 'favicon' not in e.lower()]
    check('no console errors in extension pages', not errors, '; '.join(errors[:5]))
    report = {'passed': sum(r['ok'] for r in results), 'failed': sum(not r['ok'] for r in results), 'timings': timings, 'results': results}
    (OUT / 'report.json').write_text(json.dumps(report, indent=2))
    print(json.dumps({k: report[k] for k in ('passed', 'failed', 'timings')}))
    sys.exit(1 if report['failed'] else 0)


if __name__ == '__main__':
    try:
        main()
    except Exception:
        traceback.print_exc()
        print(json.dumps({'passed': sum(r['ok'] for r in results), 'failed': sum(not r['ok'] for r in results) + 1}))
        sys.exit(2)

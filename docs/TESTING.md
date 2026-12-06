# Testing

## Automated (mocked Chrome): `npm test`

95 tests across 7 suites, run with Vitest against `createFakeBrowser` (an in-memory browser that models tab order, contiguous groups, pinning, windows, events, recently closed, and injectable failures and interruptions) and an in-memory storage.

| Suite | Covers |
|---|---|
| `url.test.ts` | Normalization: trailing slashes, `www`, fragments vs SPA hash routes, tracking params (global and host-scoped), parameter order, `youtu.be`, Amazon `ref=`, ports, http vs https; restricted and unsafe URLs; registrable domains |
| `classification.test.ts` | Spec examples, URL shape, titles, soft domains, word boundaries, subdomains/TLDs, unknown sites, user rules, browser groups, workspace context |
| `duplicates-search.test.ts` | Zero/one tab, keep-best ranking, distinct pages not merged, incognito separation, 2,000-tab scale; search ranking, all-terms, fuzzy, highlights, incremental index |
| `plan.test.ts` | Zero, one, ten, 100 and 1,000 tabs; pinned; user groups vs owned groups; site grouping; window scope; incognito; approvals |
| `tabstate.test.ts` | Reducer (create/move/remove/activate/update/detach/attach/window close), immutability, unknown-reference reconcile, store vs browser drift, 1,000 tabs, load errors |
| `operations.test.ts` | Apply never closes tabs, contiguity, re-tidy reuses groups, exact undo, tabs closed mid-flow, multiple windows; session save (pins, groups, skips private), idempotent restore, inaccessible URLs reported, interrupted restore resumed without duplicates, stale journals, restart snapshot, snapshot retention; workspaces create/switch/reopen/dedupe/reorder/delete |
| `persistence.test.ts` | Migrations from empty and legacy layouts, idempotent/resumable, newer-version safety; settings defaults, storage failure surfaced, bounded undo, export contents |

## Real Chrome: `npm run e2e`

`tests/e2e/run_e2e.py` loads `dist/` (or, with `TABTIDY_EXT_DIR`, the unzipped release zip) into Chrome for Testing, serves realistic pages for real hostnames from a local HTTPS server (`--host-resolver-rules`, nothing reaches the internet), and drives the actual UI with Playwright while asserting on real `chrome.tabs` / `chrome.tabGroups` / `chrome.storage` state. It restarts the browser on the same profile to test recovery.

Latest run: **31 of 31 checks passed** against the unzipped release zip (`docs/e2e-report.json`), including:

- install opens the welcome page; popup shows the real tab count
- preview proposes groups; an unticked group is not created; site grouping for an unknown intranet
- organizing never closes tabs; pinned tabs untouched; groups contiguous
- undo restores the exact original order and removes created groups
- one-click tidy; tidying twice reuses groups
- duplicates found through normalization; closing only after confirmation
- search + Enter switches to the tab
- save workspace (pins, groups, a `chrome://` page kept as data)
- session restore reopens only what's missing; restoring twice is idempotent
- recently closed lists real closed tabs; a user rule classifies an unknown site
- restart snapshot written; after a real browser restart the previous tabs appear as a session; workspaces persist
- no console errors in extension pages

Two real bugs were found by this run and fixed: a restore could open its first tab twice because a loading tab reports an empty URL, and the welcome page never opened because `chrome-extension://` isn't a valid `tabs.query` URL pattern.

## Manual checklist before each release

Not yet done by a person on a physical machine (this build was tested in headless Chrome only):

- [ ] Toolbar popup opened from the action button (not as a page) on Windows and macOS
- [ ] Keyboard-only pass: popup, preview, duplicates, search, workspaces reorder, dialogs, menus
- [ ] Screen reader pass (NVDA / VoiceOver) on popup and workspace page
- [ ] 300+ real tabs across 4+ windows, including discarded tabs
- [ ] Chrome "Continue where you left off" on and off, then restart
- [ ] Edge and Brave

# Performance

All numbers below were **measured**, not estimated. Re-run with `npm run bench` (writes `docs/benchmark-results.json`) and `npm run e2e`.

Machine: cloud VM, Intel Xeon @ 2.30 GHz, 2 cores, Node 22.23. Real-browser timing: Chrome for Testing 158, headless.

## Core logic (`npm run bench`, median / p95 in ms)

| Operation | Size | Median | p95 | Target |
|---|---|---|---|---|
| Search, per query | 100 docs | 0.08 | 0.22 | < 100 |
| Search, per query | 1,000 docs | 0.31 | 0.43 | < 100 |
| Search, per query | 5,000 docs | 1.35 | 1.67 | < 100 |
| Build search index | 5,000 docs | 12.1 | 15.1 | |
| Classify | 1,000 tabs | 6.5 | 14.6 | |
| Build organization plan | 1,000 tabs | 7.5 | 8.3 | |
| Find duplicates | 5,000 tabs | 5.6 | 9.1 | |
| Apply one event batch | 1,000-tab state | 0.04 | 0.09 | < 16 (one frame) |

The search target (under 100 ms on a representative dataset) is met with a wide margin; the index is incremental (`SearchIndex.sync` re-prepares only changed documents).

## In Chrome (`npm run e2e`)

| Measure | Result |
|---|---|
| Popup page reload to tab count rendered (31-tab window) | 81–146 ms across runs |
| Network requests made by the extension | none (all fonts, icons and code are bundled; favicons come from Chrome's local cache) |

## Bundle

Production build: about 745 KB on disk including fonts (Geist and Archivo, variable woff2, all subsets; the browser loads only the subsets a page uses). The popup's JavaScript is split so the shared React/runtime chunk is cached; the service worker is 1.8 KB plus shared chunks.

## Design choices that keep it fast

- One state copy per animation frame, not per event; positions derived from per-window order lists.
- Reconciliation with the browser is debounced and only replaces state when it actually differs.
- Classification results cached by (url, title, group, rules).
- No full recomputation on minor events: search documents are re-prepared only when their text changes.

## Not yet measured

- Popup open time when launched from the toolbar on a low-end laptop (the e2e measures a page reload in headless Chrome, which is close but not identical).
- Memory use with 1,000+ real tabs in a real profile.

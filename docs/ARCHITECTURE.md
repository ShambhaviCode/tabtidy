# Architecture

TabTidy is a Manifest V3 Chrome extension built with React 19, TypeScript, Vite and Tailwind CSS 4. It has three runtime contexts:

| Context | Entry | Job |
|---|---|---|
| Popup | `popup.html` → `src/app/popup` | Quick actions. Opens fast, may close at any moment. |
| Workspace page | `workspace.html` → `src/app/workspace` | Full management UI in a normal tab. |
| Service worker | `src/background/index.ts` | Runs state-changing operations, keeps restart snapshots, resumes interrupted restores. |

## Layers

```
 UI (React)            app/, components/, hooks/
   │  reads             useTabs()  ← TabStore (single authoritative tab state)
   │  reads             useData()  ← DataStore (persisted data, live via storage.onChanged)
   │  writes            OpsClient ──message──▶ background ──▶ Operations
   ▼
 Features (pure)       classification/, organize/plan, duplicates/, search/, tabs/tabState
   ▼
 Services              browser/ (BrowserApi: chrome | fake), persistence/ (Repository, migrations), ops/
```

- **Presentation never touches `chrome.*`.** Everything goes through the `BrowserApi` interface (`src/services/browser/types.ts`). `chromeBrowser.ts` implements it with the real APIs; `fakeBrowser.ts` implements it in memory (strict about ids, models contiguous groups, pinned tabs, events, recently-closed, and injectable failures/interruptions). Tests and the demo use the fake.
- **Pure core.** URL normalization, classification, plan building, duplicate detection, search and the tab-state reducer are synchronous pure functions with no browser dependency.
- **Operations** (`src/services/ops/operations.ts`) are the only code that changes browser or stored state. In the extension, long or destructive-adjacent operations (apply plan, undo, restore session, open workspace) run in the service worker so closing the popup can't interrupt them. Read-only planning runs in the page for speed.

## Tab state: one authoritative manager

`TabStore` (`src/features/tabs/tabStore.ts`) per page:

1. Subscribes to tab, group and window events, then loads a full snapshot.
2. Queues events and applies them in one batch per animation frame via `reduceEvents` (copy-on-write once per batch, not per event). Tab positions are derived from an ordered id list per window, so out-of-order events can't corrupt indexes.
3. **Reconciles** against the real browser: after any burst of events (debounced), sooner when an event references an unknown tab, after initial load, and when the page becomes visible. `diffStates` counts drift; if any, the browser's truth replaces local state.

React reads it through `useSyncExternalStore`; derived data (classifications, duplicates, search index) is memoized on the snapshot version, and classifications are cached per (url, title, group, rules).

## Classification engine

`src/features/classification/engine.ts`. Deterministic, explainable, local.

Signals and weights:

| Signal | Weight | Notes |
|---|---|---|
| User rule | decisive (confidence 0.99) | First enabled match wins |
| Hostname (about 420 domains) | 0.9, or 0.55 for multi-purpose sites | Longest-suffix match; `amazon.*` matches any TLD |
| URL shape | 0.1–0.8 | e.g. `/pull/`, `/cart`, `localhost:5173`, `docs.` subdomains, `.edu` |
| Title keywords | up to 0.8 | Word-boundary matching per keyword family |
| Existing Chrome group | 0.6 | "Study" group → Learning |
| Workspace context | 0.2 | Dominant category of a saved workspace containing the URL |

Votes are summed per category. Confidence = `(1 − e^(−2.5·score)) · (0.4 + 0.6·dominance)`, capped at 0.99. Below a 0.25 score the engine returns `other` with an honest explanation. The plan builder then groups 3+ unknown tabs from one site under the site's name (e.g. "Acmecorp").

AI is not used. If it's ever added it must be opt-in, disclose what is sent, and keep this engine as the fallback (see [STRATEGY.md](STRATEGY.md)).

## Organize: plan → approve → apply → undo

1. `buildPlan` (pure) decides groups per window; pinned, incognito, new-tab and user-made-group tabs are left alone with a stated reason; groups smaller than the minimum are skipped; groups TabTidy made before (tracked by id, or by title) are reused, so tidying twice is a no-op.
2. The preview lets the user exclude groups and tabs; `approvePlan` applies that.
3. `applyPlan` persists an **undo record first**, then re-validates every tab (closed? moved window? pinned?) and groups per group, reporting partial failures.
4. `undo` ungroups only tabs that changed group, restores exact order left-to-right, and re-forms the user's prior groups (recreating them with the same title/color if Chrome removed them).

## Sessions and idempotent restore

A restore writes a **journal** (`tt.journal`) mapping each saved window to the window it was restored into. On every run, first or resumed, the target window's real tabs are reconciled against the saved list (multiset of normalized URLs), and only missing tabs are created. Consequences:

- Clicking Restore twice doesn't double tabs.
- If the service worker is killed mid-restore, `resumeInterruptedRestore` (called at worker start) finishes the job without duplicates. Journals older than an hour are discarded.
- Unsafe or impossible URLs (`javascript:`, `data:`, `file:`, other extensions) are refused and reported; browser failures per tab are reported with their reason.
- A just-created window's first tab may still report an empty URL; it is matched by id. (Found by the real-Chrome e2e run.)

Restart recovery: the worker keeps a debounced snapshot (`tt.autosnapshot`). `chrome.storage.session` is cleared when the browser restarts, so a missing session flag at worker start means "new browser session": the previous snapshot is moved into sessions, unless ≥80% of it is still open (extension reload, or Chrome restored the tabs itself). The last 10 automatic sessions are kept.

## Persistence

`chrome.storage.local`, one key per feature (`tt.workspaces`, `tt.sessions`, `tt.rules`, `tt.settings`, `tt.favorites`, `tt.undo`, `tt.journal`, …) behind `Repository`. IndexedDB isn't used: the data is small, key-shaped, and `storage.onChanged` gives cross-page live updates for free.

Migrations (`src/services/persistence/migrations.ts`) are versioned, idempotent and resumable (version persisted after each step); data from a newer schema is never touched. Import (`importExport.ts`) rebuilds every field with validation, drops unsafe URLs, and adds rather than replaces.

## Subscription seam

`src/services/entitlements.ts` defines plans and limits. `ENFORCE_LIMITS = false` in the MVP: there's no payment system, and a limit you can't lift only degrades the product. A future paid plan swaps the entitlement source without UI rewrites; `canCreateWorkspace` is already the single check point.

## Security notes

- CSP: `script-src 'self'; object-src 'self'; base-uri 'none'; form-action 'none'`. No remote code; `scripts/postbuild.mjs` fails the build on remote script tags, remote dynamic imports or `eval`.
- The worker accepts messages only from its own extension (`sender.id === chrome.runtime.id`) and validates message shape.
- User text (names, rules, imports) is length-capped and stripped of control characters; React escapes output. External links use `rel="noreferrer noopener"`.
- Favicons come from Chrome's `_favicon` cache, never from page-supplied URLs or third-party icon services.

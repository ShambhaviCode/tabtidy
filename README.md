<p align="center"><img src="public/icons/icon-128.png" width="72" alt="" /></p>

<h1 align="center">TabTidy</h1>
<p align="center"><strong>Less chaos. More clarity.</strong><br/>A private, local-first tab and workspace manager for Chrome.</p>

<p align="center"><img src="launch/screenshots/01-popup-home.png" width="300" alt="TabTidy popup" />&nbsp;&nbsp;<img src="launch/screenshots/03-popup-success.png" width="300" alt="After tidying" /></p>

TabTidy groups your open tabs into collections like Development, Research or Shopping with one click. You see the plan before it happens, every suggestion has a reason, and one click undoes it. It also finds duplicate tabs, searches everything you have open, saves windows as workspaces, and keeps what you had open before a browser restart.

Nothing leaves your computer. TabTidy makes no network requests, has no account and no analytics, and sorts tabs with deterministic rules rather than a cloud AI.

> **Status:** early release (v0.1.0). Not yet on the Chrome Web Store. See [docs/LAUNCH_STATUS.md](docs/LAUNCH_STATUS.md) for what's complete, incomplete and deferred.

## Features

| | |
|---|---|
| **Tidy my tabs** | Classifies tabs by hostname, URL shape, title keywords, your rules, existing groups and workspace context. Creates real Chrome tab groups. Never closes a tab. |
| **Preview** | Shows every proposed group with per-tab confidence and the reason. Untick groups or individual tabs before applying. |
| **Undo** | Puts tabs back in their exact original order and regroups anything that was in your own groups. |
| **Duplicates** | Normalized URL comparison (tracking parameters, `#anchors`, trailing slashes, `youtu.be`, Amazon `ref=` paths). Keeps the copy you're using; closes others only after confirmation, with a Reopen action. |
| **Search** | Press `/` in the popup or `Ctrl/⌘ K` on the workspace page. Fuzzy, ranked, highlighted, keyboard-driven, across tabs, workspaces, sessions and favorites. |
| **Workspaces** | Save a window as a named workspace. Open it in its own window, or switch to it if it's already open. Rename, recolor, reorder by drag or keyboard, delete with confirmation and undo. |
| **Sessions** | Snapshot all windows (with groups and pins). Restore is idempotent: tabs already open are skipped, and an interrupted restore resumes without duplicates. |
| **Restart recovery** | A local snapshot of your windows is kept as you browse; after Chrome restarts, it appears as a restorable session. |
| **Your rules** | "Site ends with `acme.internal` → Work". Rules win over built-in judgement; test any address live in Settings. |
| **Settings** | Light/dark/system theme, reduced motion, tidy scope, minimum group size, backups (export/import JSON), delete all data. |

## Install (developer mode)

1. Download `tabtidy-0.1.0.zip` from [Releases](https://github.com/ShambhaviCode/tabtidy/releases) (or build it, below) and unzip it.
2. Open `chrome://extensions`, turn on **Developer mode**.
3. Click **Load unpacked** and choose the unzipped folder.

Shortcuts: `Alt+Shift+T` opens the popup, `Alt+Shift+W` opens the workspace page. Change them at `chrome://extensions/shortcuts`.

## Develop

Requires Node 20+.

```bash
npm install
npm run dev        # demo mode in a normal browser tab: http://localhost:5173/popup.html
npm test           # 95 unit/integration tests against a mocked Chrome
npm run build      # typecheck + production build to dist/ + bundle checks
npm run zip        # release/tabtidy-<version>.zip
npm run bench      # performance benchmarks → docs/benchmark-results.json
npm run e2e        # real Chrome end-to-end run (needs Python Playwright, root for port 443)
npm run site       # landing page + live demo → site/
```

Opened outside the extension (dev server, landing page), the same UI runs against an in-memory browser with sample tabs, so you can work on the interface without reloading the extension.

## Project layout

```
src/
  app/            popup and workspace page (React), env wiring
  background/     MV3 service worker: runs operations, snapshots, restart recovery
  components/     design-system primitives and shared UI
  features/       pure logic: classification, organize (plan), duplicates, search, tab state
  services/       browser adapter (Chrome + fake), persistence + migrations, operations, entitlements
  hooks/ types/ styles/ utils/
tests/            vitest suites, benchmarks, e2e/ (Playwright, real Chrome)
landing/          landing page source
docs/             architecture, permissions, privacy policy, research, testing, performance, status
```

## Documentation

- [Architecture](docs/ARCHITECTURE.md) and [design system](docs/DESIGN.md)
- [Permissions](docs/PERMISSIONS.md) and [privacy policy (draft)](docs/PRIVACY.md)
- [Testing](docs/TESTING.md) and [performance](docs/PERFORMANCE.md)
- [Competitive research](docs/COMPETITIVE_RESEARCH.md) and [strategy, pricing and metrics](docs/STRATEGY.md)
- [Launch status](docs/LAUNCH_STATUS.md)

## Feedback

Bugs and ideas: [open an issue](https://github.com/ShambhaviCode/tabtidy/issues/new/choose). The Settings page links there too.

## License

No license has been chosen yet; until one is added, all rights are reserved by the repository owner.

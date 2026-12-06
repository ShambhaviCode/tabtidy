<div align="center">

<img src="public/icons/icon-128.png" width="88" alt="TabTidy logo" />

<h1>TabTidy</h1>

<h3>Less chaos. More clarity.</h3>

<p>A private, local-first tab and workspace manager for Chrome.<br/>
One click sorts your open tabs into Chrome tab groups. You see the plan first, every choice comes with a reason, and Undo puts everything back.</p>

<p>
  <img alt="Manifest V3" src="https://img.shields.io/badge/Chrome-Manifest%20V3-24232B?style=flat-square&logo=googlechrome&logoColor=white" />
  <img alt="TypeScript" src="https://img.shields.io/badge/TypeScript-7-526BFF?style=flat-square&logo=typescript&logoColor=white" />
  <img alt="React 19" src="https://img.shields.io/badge/React-19-526BFF?style=flat-square&logo=react&logoColor=white" />
  <img alt="Unit tests" src="https://img.shields.io/badge/unit%20tests-95%20passing-3E9E66?style=flat-square" />
  <img alt="Real Chrome e2e" src="https://img.shields.io/badge/real%20Chrome%20e2e-31%2F31-3E9E66?style=flat-square" />
  <img alt="Network requests" src="https://img.shields.io/badge/network%20requests-none-FF725E?style=flat-square" />
  <img alt="License" src="https://img.shields.io/badge/license-not%20chosen-8A8792?style=flat-square" />
</p>

<p>
  <a href="#install"><strong>Install</strong></a> &nbsp;·&nbsp;
  <a href="https://shambhavicode.github.io/tabtidy/"><strong>Website</strong></a> &nbsp;·&nbsp;
  <a href="https://shambhavicode.github.io/tabtidy/#try"><strong>Try the live demo</strong></a> &nbsp;·&nbsp;
  <a href="#run-locally"><strong>Run it locally</strong></a>
</p>

<br/>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/readme/hero-dark.png" />
  <img src="assets/readme/hero-light.png" width="100%" alt="TabTidy's workspace page showing tabs sorted into Development, Shopping and Learning groups, with the TabTidy popup in front" />
</picture>

<sub>The workspace page after a tidy, with the popup in front. Sample tabs from the built-in demo.</sub>

</div>

<br/>

> [!NOTE]
> **Early release, v0.1.0.** TabTidy isn't on the Chrome Web Store yet, and no GitHub release has been published. Build it from source in a minute: see [Try it in 60 seconds](#install).

<br/>

## 😵‍💫 The problem

You open a tab to check one thing. Then a doc, a pull request, two product pages, a lecture you'll "watch later". By Thursday there are 40 tabs, each a sliver of favicon, and the one you need is somewhere in the middle.

Closing them feels risky because each tab is a bit of unfinished work. Keeping them costs focus every time you hunt for one. And tools that "save" tabs by closing them into a list, or moving them into a cloud dashboard, ask you to trust that nothing gets lost.

TabTidy keeps your tabs where they are, in Chrome's own tab strip, and makes them make sense.

<br/>

## ✨ What TabTidy does

<table>
<tr>
<td width="50%" valign="top">

### 🗂️ Smart tab organization
Sorts tabs into collections like **Development, Work, Research, Learning, Shopping** and turns them into real Chrome tab groups. Pinned tabs and groups you made yourself are left alone.

</td>
<td width="50%" valign="top">

### 🧹 Duplicate detection
Finds the same page open twice even when tracking codes, `#anchors` or trailing slashes differ. Keeps the copy you're using and closes the rest **only after you confirm**.

</td>
</tr>
<tr>
<td valign="top">

### ⌨️ Keyboard-first search
Press <kbd>/</kbd> in the popup or <kbd>Ctrl</kbd>/<kbd>⌘</kbd>+<kbd>K</kbd> on the workspace page. Fuzzy, ranked and highlighted across open tabs, workspaces, saved sessions and favorites. <kbd>Enter</kbd> jumps straight there.

</td>
<td valign="top">

### 🪟 Workspaces
Save a window as a named workspace, like "Thesis" or "Job hunt". Open it in its own window later, or switch to it if it's already open.

</td>
</tr>
<tr>
<td valign="top">

### ♻️ Sessions and restore
Snapshot every window with its groups and pins. Restoring skips tabs that are already open, and a restore that gets cut off finishes without duplicates. After Chrome restarts, what you had open is kept as a session.

</td>
<td valign="top">

### 🔒 Private by design
No network requests, no account, no analytics, no cloud AI. Sorting runs on rules on your computer, and everything is stored in Chrome's local extension storage.

</td>
</tr>
</table>

<br/>

## 🖼️ Product showcase

<p align="center"><b>The popup: tidy in one click, or look first</b></p>

<table>
<tr>
<td align="center" width="33%"><img src="assets/readme/popup-preview.png" width="260" alt="Preview listing proposed groups with checkboxes" /></td>
<td align="center" width="33%"><img src="assets/readme/popup-tidied.png" width="260" alt="Success card reading 16 tabs now live in 4 groups, with an Undo button" /></td>
<td align="center" width="33%"><img src="assets/readme/popup-duplicates.png" width="260" alt="Duplicate pages, each with the copy being kept and the copy that will close" /></td>
</tr>
<tr>
<td valign="top"><sub><b>Preview.</b> Every proposed group, with a checkbox for the group and for each tab. Untick the Shopping group and it won't be created.</sub></td>
<td valign="top"><sub><b>Tidied.</b> The count of tabs moved, the number of groups, and an Undo button that restores the exact original order.</sub></td>
<td valign="top"><sub><b>Duplicates.</b> The Amazon page matched even though one copy had a tracking parameter. The copy you used last is kept.</sub></td>
</tr>
<tr>
<td align="center"><img src="assets/readme/popup-confirm.png" width="260" alt="Confirmation dialog: Close 2 duplicate tabs?" /></td>
<td align="center"><img src="assets/readme/popup-search.png" width="260" alt="Search for gossip highlighting a Coursera lecture tab" /></td>
<td align="center"><img src="assets/readme/popup-dark.png" width="260" alt="The popup in dark mode" /></td>
</tr>
<tr>
<td valign="top"><sub><b>Nothing closes silently.</b> Closing tabs always asks first, and the toast that follows offers Reopen.</sub></td>
<td valign="top"><sub><b>Search.</b> Typing “gossip” finds the lecture tab; Enter switches to it.</sub></td>
<td valign="top"><sub><b>Dark mode.</b> Follows your system, or set it in Settings.</sub></td>
</tr>
</table>

<sub>The six popup images were captured in a real Chrome during the end-to-end test run, against locally served copies of real sites.</sub>

<br/>

<p align="center"><b>The workspace page: every reason on show</b></p>
<p align="center"><sub>Captured in demo mode with sample tabs, except command search, which comes from the real-Chrome run.</sub></p>

<p align="center"><img src="assets/readme/preview-dialog.png" width="760" alt="Preview organization dialog listing tabs with explanations such as github.com is a known development site and confidence percentages" /></p>
<p align="center"><sub>Each tab shows <b>why</b> it was placed and how confident TabTidy is: “github.com is a known development site; address looks like a code repository page — 99%”.</sub></p>

<table>
<tr>
<td width="50%"><img src="assets/readme/workspaces-dark.png" alt="Workspaces page in dark mode with three workspace cards" /></td>
<td width="50%"><img src="assets/readme/search-workspace.png" alt="Command search on the workspace page matching a workspace and several tabs" /></td>
</tr>
<tr>
<td valign="top"><sub><b>Workspaces.</b> Folder-tab cards with an accent color. Drag to reorder (or <kbd>Alt</kbd>+arrows), expand to see the saved tabs, open or switch in one click.</sub></td>
<td valign="top"><sub><b>Command search.</b> One query matches a saved workspace and the open tabs that belong to it.</sub></td>
</tr>
</table>

<p align="center"><img src="assets/readme/all-tabs-grouped.png" width="760" alt="All tabs page showing pinned tabs and Development, Shopping and Learning groups" /></p>
<p align="center"><sub><b>All tabs</b>, by window and group, after tidying. Right-click any tab for Copy address, Add to favorites, Add to a workspace or Close.</sub></p>

<br/>

<a id="landing-page-and-live-demo"></a>

## 🌐 Landing page and live demo

**Live at https://shambhavicode.github.io/tabtidy/** ([jump to the demo](https://shambhavicode.github.io/tabtidy/#try))

The landing page in [`landing/`](landing/index.html) embeds a **working demo**: TabTidy's real interface inside a sample browser with 38 tabs and a live tab strip. Press Tidy and the strip turns into coloured groups; Undo, search, duplicates, workspaces and sessions all work.

- **Hosting:** [`.github/workflows/pages.yml`](.github/workflows/pages.yml) runs the tests, builds the extension and the landing site, and deploys to GitHub Pages on every push to `main`.
- **Locally:** `npm run build && npm run site`, then serve `site/` (for example `python3 -m http.server --directory site`). The demo alone is at `demo.html` under `npm run dev`.

<p align="center"><img src="landing/og.png" width="760" alt="The TabTidy landing page hero: oversized condensed headline over stacked tab-shaped folders with the popup" /></p>

<br/>

<a id="install"></a>

## ⚡ Try it in 60 seconds

There is **no published release yet**, so build the extension from source (Node 20 or newer):

```bash
git clone https://github.com/ShambhaviCode/tabtidy.git
cd tabtidy
npm install
npm run build          # writes the extension to dist/
```

Then load it into Chrome:

1. Open `chrome://extensions`.
2. Switch on **Developer mode** (top right).
3. Click **Load unpacked** and choose the **`dist`** folder.
4. Pin TabTidy from the puzzle-piece menu in the toolbar.
5. With a few tabs open, click the TabTidy icon (or press <kbd>Alt</kbd>+<kbd>Shift</kbd>+<kbd>T</kbd>) and press **Preview**, then **Group**.
6. Changed your mind? Press **Undo**.

Want a zip to share instead? `npm run zip` writes `release/tabtidy-0.1.0.zip`; unzip it and load the folder the same way.

<br/>

## 🔍 Feature details

<details open>
<summary><b>Preview, apply and undo</b></summary>

<br/>

1. **Plan.** TabTidy reads the tabs in the current window (or all windows, in Settings) and builds a plan. Pinned tabs, empty new tabs, private windows and groups you named yourself are left out, each with a stated reason. Kinds with fewer than 3 tabs stay ungrouped (adjustable to 2 or 4).
2. **Preview.** Untick whole groups or single tabs. Each tab shows its explanation and a confidence score.
3. **Apply.** An undo point is saved *before* anything changes. Every tab is re-checked (closed? moved to another window? pinned?) and problems are reported rather than failing the whole run. Running Tidy again reuses the groups TabTidy made instead of duplicating them.
4. **Undo.** Only tabs that changed group are released, the original left-to-right order is restored exactly, and your own groups are re-formed, recreated with their title and color if Chrome had removed them.

**Tidy my tabs** runs steps 1 and 3 together. It is still undoable.

</details>

<details>
<summary><b>How tabs are classified</b></summary>

<br/>

A deterministic, explainable engine in `src/features/classification`. Signals vote for a category:

| Signal | Example |
|---|---|
| Your rules (always win) | Site ends with `acme.internal` → Work |
| Known sites (about 420 domains) | `github.com` → Development, `amazon.*` → Shopping |
| Address shape | `/pull/12`, `/cart`, `localhost:5173`, `docs.` subdomains |
| Title keywords | “tutorial”, “lecture” → Learning |
| Your existing Chrome group | a group named “Study” → Learning |
| Workspace context | the URL is saved in a mostly-Research workspace |

Multi-purpose sites (YouTube, Reddit, Google) get a weaker vote, so “React Full Course for Beginners” on YouTube lands in Learning. Three or more tabs from a site TabTidy doesn't know are grouped under the site's name. Add and test rules live in **Settings → Your rules**.

</details>

<details>
<summary><b>Duplicate detection</b></summary>

<br/>

URLs are normalized before comparing: host case and `www.`, default ports, trailing slashes and in-page `#anchors` are ignored; hash routes such as `#/inbox` are kept; tracking parameters (`utm_*`, `fbclid`, `gclid` and others, plus site-specific ones like YouTube's `si`) are removed; remaining parameters are sorted. `youtu.be` links and Amazon `ref=` paths are canonicalized. `http` and `https` stay distinct, and so do pages that differ by a real parameter (`?v=`, `?page=`).

The copy to keep is the active tab, then a pinned one, then a grouped one, then the most recently used. You choose what closes, confirm in a dialog, and can Reopen from the toast or from **Recently closed**.

</details>

<details>
<summary><b>Sessions, workspaces and restoration</b></summary>

<br/>

- **Save all windows** stores tabs, pins and groups. Private windows are never saved.
- **Restore** opens a new window per saved window (or uses the current one). With *Skip tabs that are already open* on (the default), nothing you already have open is duplicated.
- **Idempotent.** A journal maps each saved window to the window it was restored into. Every run compares that window's real tabs against the saved list and creates only what's missing. Restoring twice, or resuming after the service worker was stopped mid-restore, doesn't double anything.
- **Honest reporting.** Addresses that can't or shouldn't be reopened (`javascript:`, `data:`, `file:`, other extensions' pages) are skipped and listed with a reason, and per-tab browser errors are reported.
- **Restart recovery.** The background worker keeps a local snapshot as you browse. On a new browser session it is kept as a “Before restart” session, unless at least 80% of it is still open. The last 10 are kept.
- **Workspaces** remember which window they're open in, so **Open** becomes **Switch to** while that window exists.

</details>

<br/>

## 🧭 Architecture

```mermaid
flowchart TB
  subgraph UI["Extension pages · React"]
    direction LR
    P["Popup<br/>src/app/popup"]
    W["Workspace page<br/>src/app/workspace"]
  end

  subgraph State["Per-page state"]
    direction LR
    TS["TabStore<br/>batched events + reconciliation"]
    DS["DataStore<br/>live via storage.onChanged"]
  end

  subgraph Core["Pure core · src/features"]
    direction LR
    PL["organize/plan"] --> CL["classification<br/>engine + rules"]
    DU["duplicates"]
    SE["search index"]
  end

  subgraph SW["Service worker · src/background"]
    OPS["Operations<br/>apply · undo · restore<br/>snapshots · restore journal"]
  end

  subgraph Svc["Services"]
    direction LR
    BA["BrowserApi<br/>chrome | fake"]
    RE["Repository<br/>+ migrations"]
  end

  subgraph Chrome["Chrome APIs"]
    direction LR
    CT["tabs · tabGroups · windows"]
    CX["sessions · runtime · commands · _favicon"]
    CS["storage.local · storage.session"]
  end

  UI --> State
  UI -- "plan preview · search · duplicates" --> Core
  UI -- "runtime.sendMessage<br/>apply · undo · restore · open workspace" --> SW
  OPS -. uses .-> Core
  TS --> BA
  DS --> RE
  OPS --> BA
  OPS --> RE
  BA --> CT
  BA --> CX
  RE --> CS
```

| Module | Role |
|---|---|
| `src/services/browser` | `BrowserApi`, the only code that touches `chrome.*`. A Chrome implementation for the extension and an in-memory fake for tests and the demo. |
| `src/features/tabs` | `TabStore`, the single source of truth for open tabs in each page. Applies events in one batch per frame and reconciles with Chrome after bursts, on unknown ids and when the page regains focus. |
| `src/features/*` | Pure, synchronous logic: classification, plan building, duplicates, search. No browser dependency. |
| `src/services/ops` | `Operations`, every state change (apply, undo, save, restore, workspaces). In the extension, the long ones run in the service worker so closing the popup can't interrupt them. |
| `src/services/persistence` | `Repository` over `chrome.storage.local`, versioned migrations, validated import/export. |
| `src/background` | Message handler (own extension only), debounced restart snapshots, startup recovery, keyboard commands. |
| `src/services/entitlements.ts` | Plan and limit seam for a possible paid tier. Limits are not enforced. |

More detail: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) · [docs/DESIGN.md](docs/DESIGN.md)

<br/>

## 🔐 Privacy and security

Checked against the source:

| Question | Answer |
|---|---|
| Network requests? | **None.** No `fetch`, `XMLHttpRequest`, `WebSocket` or beacons in `src/`. Fonts and icons are bundled; site icons come from Chrome's local favicon cache. The only outbound link is the feedback link in Settings, which opens only when you click it. |
| Accounts? | **None.** |
| Analytics or tracking? | **None.** Opt-in metrics are designed in [docs/STRATEGY.md](docs/STRATEGY.md) but not built. |
| AI services? | **None.** Classification is rule-based and runs locally. |
| What stays local? | Workspaces, sessions, restart snapshots, rules, favorites, settings, undo history and the restore journal, all in `chrome.storage.local` on your computer. Export or delete them from Settings. |
| Page content? | Never read. No content scripts and no host permissions. |
| Private windows? | Never organized or saved. |

**Permissions** (from `public/manifest.json`):

| Permission | Why |
|---|---|
| `tabs` | Read titles and addresses of open tabs to sort, search and save them. Chrome shows this as “Read your browsing history”. |
| `tabGroups` | Create, name and color groups; restore them on undo and restore. |
| `storage` | Keep your data on this computer. |
| `sessions` | List and restore recently closed tabs and windows. |
| `favicon` | Show site icons from Chrome's own cache, so no icon request goes to any website. |

The Content Security Policy is `script-src 'self'; object-src 'self'; base-uri 'none'; form-action 'none'`, and the build fails if remote scripts or `eval` appear in the bundle. The worker only accepts messages from TabTidy's own pages. Names, rules and imports are length-capped and sanitized, and imported URLs are re-validated.

Full details: [docs/PERMISSIONS.md](docs/PERMISSIONS.md) · [privacy policy draft](docs/PRIVACY.md)

<br/>

<a id="run-locally"></a>

## 🛠️ Run locally

```bash
npm install
npm run dev          # Vite dev server: open http://localhost:5173/demo.html (mini browser), /popup.html or /workspace.html
```

Outside the extension, the same UI runs in **demo mode** against an in-memory browser with sample tabs. `demo.html` wraps it in a working mini browser with a live tab strip, so you can see groups appear as you tidy. It's what the landing page embeds, and it isn't included in the extension zip.

| Command | What it does |
|---|---|
| `npm run dev` | Dev server in demo mode |
| `npm run typecheck` | TypeScript check |
| `npm test` | Unit and integration tests (Vitest, mocked Chrome) |
| `npm run test:watch` | Tests in watch mode |
| `npm run build` | Typecheck, production build to `dist/`, bundle checks |
| `npm run zip` | Package `dist/` as `release/tabtidy-<version>.zip` |
| `npm run bench` | Benchmarks, written to `docs/benchmark-results.json` |
| `npm run site` | Landing page plus live demo in `site/` (run `npm run build` first) |
| `npm run e2e` | Real-Chrome end-to-end run: needs Python Playwright and Chrome for Testing, and binds port 443 (see below) |

<br/>

## 📁 Project structure

```text
tabtidy/
├── popup.html · workspace.html      extension pages (demo.html: landing demo)
├── public/
│   ├── manifest.json                MV3 manifest, permissions, commands, CSP
│   └── icons/                       16 / 32 / 48 / 128 px icons
├── src/
│   ├── app/
│   │   ├── demo/                    mini-browser demo (landing page, dev)
│   │   ├── popup/                   popup UI and its views
│   │   ├── workspace/               workspace page and views/
│   │   ├── env.ts                   wires Chrome or demo mode
│   │   └── Providers.tsx            toasts and dialogs
│   ├── background/                  MV3 service worker
│   ├── components/                  shared UI, ui/ primitives, illustrations
│   ├── features/
│   │   ├── classification/          categories, rules, engine
│   │   ├── organize/                plan building and the tidy flow hook
│   │   ├── duplicates/  search/     detection and local search index
│   │   └── tabs/                    tab-state reducer and TabStore
│   ├── services/
│   │   ├── browser/                 BrowserApi: chrome, fake, demo data
│   │   ├── persistence/             storage, repository, migrations, import/export
│   │   ├── ops/                     operations and worker messaging
│   │   └── entitlements.ts          plan seam (not enforced)
│   ├── hooks/  types/  styles/  utils/
├── tests/                           7 Vitest suites, benchmarks, e2e/ (Playwright)
├── landing/                         landing page source (editorial site + embedded demo)
├── launch/                          screenshots and social image
├── assets/readme/                   images used in this README
├── docs/                            architecture, privacy, research, testing, status
├── scripts/                         post-build checks, zip, landing build, icons, demo-video recorder
└── .github/                         CI and Pages deploy workflows, issue templates
```

<br/>

## ✅ Quality and testing

**Automated, mocked Chrome:** 95 tests in 7 suites, all passing. They cover URL normalization, classification, duplicates, search, plan building, the tab-state reducer and reconciliation, organize/undo, sessions (including interrupted restores and restart snapshots), workspaces, persistence migrations and import.

**Real Chrome:** `tests/e2e/run_e2e.py` loads `dist/` into Chrome for Testing 158, serves realistic pages for real hostnames from a local HTTPS server (nothing reaches the internet), and drives the actual UI with Playwright, asserting on real `chrome.tabs` and `chrome.tabGroups` state. It also restarts the browser on the same profile. Latest run: **31 of 31 checks passed** ([report](docs/e2e-report.json)). The run found and fixed two real bugs: a restore could open its first tab twice, and the welcome page didn't open on install.

**Performance** (measured on a 2-core cloud VM; [details](docs/PERFORMANCE.md)):

| | Median | p95 |
|---|---|---|
| Search, per query, 5,000 items | 1.35 ms | 1.67 ms |
| Plan for 1,000 tabs | 7.5 ms | 8.3 ms |
| Duplicates across 5,000 tabs | 5.6 ms | 9.1 ms |
| Popup ready (31-tab window, headless Chrome) | 81–146 ms across runs | |

**Known limitations**

- Tested in headless Chrome only. Not yet tried by a person on Windows or macOS from the toolbar, keyboard-only, or with a screen reader. The checklist is in [docs/TESTING.md](docs/TESTING.md).
- Chromium browsers only. Edge and Brave are untested.
- Category colors share Chrome's nine group colors, so a few categories look alike (Design and Social are both pink).
- Not yet published to the Chrome Web Store.

<br/>

## 🗺️ Roadmap

- [ ] Manual accessibility and cross-platform QA pass
- [ ] First GitHub release with the packaged zip
- [ ] Chrome Web Store submission
- [ ] Optional end-to-end-encrypted sync between devices (opt-in, off by default)
- [ ] Automation: tidy on a schedule, park idle tabs into a workspace
- [ ] Richer rules: regex, per-window rules, shareable rule packs
- [ ] Opt-in, privacy-preserving usage counters ([designed](docs/STRATEGY.md), not built)

Research behind these choices: [docs/COMPETITIVE_RESEARCH.md](docs/COMPETITIVE_RESEARCH.md). What's complete and what isn't: [docs/LAUNCH_STATUS.md](docs/LAUNCH_STATUS.md).

<br/>

## 🤝 Contributing

Bug reports and ideas are welcome: [open an issue](https://github.com/ShambhaviCode/tabtidy/issues/new/choose). Please describe sites by kind (“a company wiki”) rather than pasting private URLs.

For code changes:

1. Fork, then branch from `main`.
2. `npm install`, then `npm test` and `npm run build` must pass.
3. Keep `chrome.*` calls inside `src/services/browser`, and keep `src/features` pure.
4. Add tests for behavior changes. Anything that changes tabs should be covered in `tests/operations.test.ts` against the fake browser.
5. Open a pull request describing what changed and how you tested it.

<br/>

## 📄 License

**No license has been chosen yet.** Until the owner adds one, all rights are reserved and the code isn't licensed for reuse.

<br/>

<div align="center">
<img src="public/icons/icon-48.png" width="28" alt="" /><br/>
<sub><b>TabTidy</b> · Less chaos. More clarity.</sub>
</div>

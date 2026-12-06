# Launch status (v0.1.0)

## Acceptance criteria

| # | Criterion | Status | Evidence |
|---|---|---|---|
| 1 | Extension builds | ✅ | `npm run build` (typecheck, Vite, bundle checks) |
| 2 | Installs and loads in Chrome | ✅ | e2e: loaded unpacked in Chrome for Testing 158 |
| 3 | Retrieves actual open tabs | ✅ | e2e: popup count equals `chrome.tabs.query` |
| 4 | Classifies tabs | ✅ | unit + e2e |
| 5 | Previews organization | ✅ | e2e: preview groups and exclusions |
| 6 | Groups approved tabs correctly | ✅ | e2e: approved created, unticked not created, contiguous, pins kept |
| 7 | Detects duplicates | ✅ | unit + e2e |
| 8 | Saves workspaces | ✅ | e2e: stored with pins and groups |
| 9 | Restores sessions reliably | ✅ | unit: interrupted/resumed; e2e: missing-only, idempotent |
| 10 | Search works | ✅ | unit + e2e |
| 11 | Destructive operations protected | ✅ | confirm dialogs for closing tabs, deleting workspaces/sessions/all data; undo toasts |
| 12 | Interface polished | ✅ (headless review) | screenshots in `launch/screenshots`; needs a human pass on real hardware |
| 13 | Core workflows pass tests | ✅ | 95 unit, 31/31 e2e |
| 14 | Permissions documented | ✅ | docs/PERMISSIONS.md, Settings page |
| 15 | README and launch assets | ✅ | README, landing page + live demo, screenshots, 21 s demo video (kept out of the repo; recorded with `scripts/record_video.py`), privacy policy draft, issue templates |

## Complete

Popup (home, preview, success, empty, loading, error, duplicates, save, restore, search), workspace page (all tabs, workspaces, saved sessions, recently closed, favorites, settings), classification engine with user rules, organize/apply/undo, duplicate detection, command search, workspaces (create, rename, recolor, reorder by drag and keyboard, expand, delete with undo, open/switch, update from window, add tab), sessions (save, rename, delete, restore into new or current window, idempotent, interrupted-resume, restart recovery), theme and reduced motion, export/import/delete data, keyboard shortcuts, context menus, toasts, confirmation dialogs.

## Published

- **Source:** https://github.com/ShambhaviCode/tabtidy (`main`). CI runs tests, build and zip on every push.
- **Website:** https://shambhavicode.github.io/tabtidy/, deployed by `.github/workflows/pages.yml` on every push to `main`. Checked live on desktop and at phone width: all sections, images and fonts load, the demo tidies and undoes, no console errors, no third-party requests.

## Incomplete

- **Manual QA on real hardware:** toolbar popup on Windows and macOS, screen readers, keyboard-only pass, very large real profiles. See the checklist in TESTING.md.
- **Chrome Web Store:** not submitted (needs the owner's developer account and explicit go-ahead).
- **License:** not chosen.

## Deferred (by design)

- Payments and enforced plan limits (seam exists, see STRATEGY.md).
- Cross-device sync, AI suggestions (would be opt-in, with disclosure and the deterministic fallback).
- Opt-in analytics (schema designed in STRATEGY.md).
- Firefox/Safari ports.
- Framer Motion: not used. CSS transitions and keyframes covered every animation, saving bundle size in the popup.

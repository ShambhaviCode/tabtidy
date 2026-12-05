# Permissions

TabTidy asks Chrome for five permissions and no host permissions. It never injects scripts into pages and makes no network requests.

| Permission | Why it's needed | What Chrome shows at install |
|---|---|---|
| `tabs` | Read titles and addresses of open tabs to classify, search, detect duplicates and save them. Without it, extensions only see tab ids. | "Read your browsing history" (Chrome's wording for reading tab URLs). TabTidy reads only currently open tabs, and recently closed ones via `sessions`. |
| `tabGroups` | Create, title and color Chrome tab groups; restore them on undo and when restoring sessions. | None beyond `tabs`. |
| `storage` | Keep workspaces, sessions, rules, favorites, settings, the undo stack and the restore journal in `chrome.storage.local`; a per-browser-session flag in `chrome.storage.session`. | None. |
| `sessions` | List and restore recently closed tabs and windows (Recently closed page). | Covered by the browsing-history warning. |
| `favicon` | Show site icons via `chrome-extension://<id>/_favicon/`, served from Chrome's own cache. Avoids loading icons from websites or third-party favicon services. | None. |

Not requested, deliberately:

- **Host permissions / `<all_urls>` / content scripts.** TabTidy never reads page content.
- **`history`, `bookmarks`.** Not needed; history isn't searched.
- **`alarms`.** Snapshots are event-driven and debounced inside the worker's normal lifetime.
- **`identity`, network access.** No account, no sync, no analytics in the MVP.

Keyboard commands (`commands` in the manifest) don't need a permission.

## Content Security Policy

```
script-src 'self'; object-src 'self'; base-uri 'none'; form-action 'none'
```

No remote code, no `wasm-unsafe-eval`. The build fails if remote scripts or `eval` appear in the bundle (`scripts/postbuild.mjs`).

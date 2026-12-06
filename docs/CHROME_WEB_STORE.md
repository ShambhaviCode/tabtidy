# Chrome Web Store submission

Everything needed to publish TabTidy publicly. Copy each field into the [developer dashboard](https://chrome.google.com/webstore/devconsole). Images are in [`store-assets/`](../store-assets/).

## Package

- **File:** `release/tabtidy-0.1.0.zip`, made by `npm run build && npm run zip`. The manifest is at the top level of the zip, and the demo files are left out.
- **Version:** 0.1.0, Manifest V3, Chrome 120 or later.
- **Checked:** 95 unit tests and 31 checks in real Chrome, run against the unzipped release package.

## Store listing tab

**Name** (from the manifest): TabTidy

**Summary** (from the manifest, 117 of 132 characters):
Less chaos. More clarity. Group, search and save your tabs. Private by design: everything stays on your computer.

**Description:**

```
TabTidy turns a crowded tab bar into tidy groups, and keeps the tabs you need easy to find and easy to bring back.

TIDY IN ONE CLICK
Click Tidy my tabs and TabTidy sorts the tabs in your window into named, coloured Chrome tab groups such as Work, Development, Research, Learning and Shopping. Press Preview first to see every group before anything changes, and untick any group you'd rather leave alone. Tidying never closes a tab, and Undo puts every tab back exactly where it was.

FIND ANY TAB
Type a few letters of a title or site name and press Enter to jump straight to the tab. Press / in the popup to start searching.

CLOSE DUPLICATES
TabTidy spots pages you've opened more than once, keeps the copy you used last, and closes the extras after you confirm.

WORKSPACES AND SESSIONS
Save a window as a named workspace and open it again whenever you need it. Save sessions of your open windows, and get back what was open before Chrome restarted or crashed. Reopen recently closed tabs and windows, and keep favourite pages one click away.

ONE CALM PAGE
The TabTidy page shows all your tabs, workspaces, saved sessions, recently closed tabs and favourites in one place.

YOUR RULES
Tell TabTidy which group a site belongs in, and it remembers. Sorting happens on your computer using site names and simple rules, with no AI service involved.

PRIVATE BY DESIGN
TabTidy makes no network requests. Your tabs never leave your computer. There is no account, no analytics and no advertising. Tabs in private (incognito) windows are never grouped or saved. You can download a backup or delete everything TabTidy stored from Settings at any time.

KEYBOARD SHORTCUTS
Alt+Shift+T opens TabTidy. Alt+Shift+W opens the TabTidy page. You can change both in Chrome's extension shortcut settings.
```

**Category:** Productivity → Workflow & Planning (or Tools, if Workflow & Planning isn't offered).

**Language:** English.

**Graphic assets:**
- **Store icon (128x128):** `public/icons/icon-128.png`. It's also inside the zip.
- **Screenshots (1280x800), in this order:**
  1. `store-assets/screenshot-1-popup.png`: the popup counting 32 loose tabs.
  2. `store-assets/screenshot-2-preview.png`: the preview of suggested groups.
  3. `store-assets/screenshot-3-grouped.png`: the tab bar after tidying.
  4. `store-assets/screenshot-4-search.png`: searching tabs.
  5. `store-assets/screenshot-5-workspaces.png`: saved workspaces on the TabTidy page.
- **Small promo tile (440x280, required):** `store-assets/promo-small-440x280.png`.
- **Marquee promo tile (1400x560, optional):** `store-assets/promo-marquee-1400x560.png`.
- **Promotional video (optional):** leave this empty unless the demo video is uploaded to YouTube.

The screenshots show the real TabTidy interface, filled with the sample tabs from the website's demo.

**Additional fields:**
- **Official URL:** none. This is only for verified site owners, so leave it blank.
- **Homepage URL:** https://shambhavicode.github.io/tabtidy/
- **Support URL:** https://github.com/ShambhaviCode/tabtidy/issues
- **Mature content:** No.

## Privacy practices tab

**Single purpose:**

```
TabTidy organizes the tabs in your Chrome windows. It groups them into tab groups, finds and closes duplicates, searches them, and saves and restores them as workspaces and sessions.
```

**Permission justifications:**

| Permission | Justification |
|---|---|
| `tabs` | Reads the titles and URLs of open tabs to sort them into groups, search them, find duplicates and save them in workspaces and sessions. Creates, moves, focuses and closes tabs when the user tidies, restores a workspace or session, or confirms closing duplicates. |
| `tabGroups` | Creates, names and colours tab groups when the user tidies. Reads existing groups so they are kept as they are, and recreates groups when a workspace or session is restored. |
| `storage` | Saves the user's workspaces, sessions, sorting rules, favourites, settings and undo history in the extension's local storage on their computer. |
| `sessions` | Shows the user's recently closed tabs and windows on the Recently closed page, and reopens them when the user asks. |
| `favicon` | Shows site icons next to tabs in the popup and on the TabTidy page, using Chrome's own icon cache, so no network request is made. |

There are no host permissions and no content scripts.

**Remote code:** No, I am not using remote code. All JavaScript is in the package, and the CSP is `script-src 'self'`.

**Data usage.** Google requires extensions to disclose user data they handle, even when it only stays on the user's device. TabTidy reads the titles and URLs of open tabs and stores them locally in saved workspaces and sessions. Tick only:
- **Web history**

Leave all the other data types unticked. TabTidy doesn't read page content, keystrokes, location, accounts or anything else.

Tick all three certifications. Each is true: the data is not sold or transferred to third parties, not used for anything unrelated to the extension's single purpose, and not used for creditworthiness or lending.

**Privacy policy URL:** https://shambhavicode.github.io/tabtidy/privacy.html

## Distribution tab

- **Payments:** Free of charge. There are no in-app purchases.
- **Visibility:** Public.
- **Regions:** All regions.

## Test instructions tab (optional)

```
No account or setup is needed. Open several tabs on different sites (for example GitHub, YouTube, Google Docs, Amazon), click the TabTidy toolbar icon, then press Preview or Tidy my tabs. Undo restores the original order. The grid icon in the popup opens the full TabTidy page.
```

## Submit

Press **Submit for review**. In the confirmation dialog, keep automatic publishing on, so the item goes live as soon as it passes review. Don't choose to publish it manually later. Google says most items are reviewed within a few days. The result arrives by email.

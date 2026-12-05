# Strategy: pricing, metrics and validation

## Free tier (what ships)

Everything in the MVP is free: smart grouping, preview and undo, duplicates, search, workspaces, sessions, restart recovery, rules, local persistence. The spec's hypothesis of "three saved workspaces" on the free tier is **encoded but not enforced** (`src/services/entitlements.ts`, `ENFORCE_LIMITS = false`): with no way to upgrade, a cap would only make the free product worse.

## Possible Pro features (hypotheses, not validated demand)

| Feature | Why someone might pay | How to test before building |
|---|---|---|
| Cross-device sync (end-to-end encrypted) | Workspaces on laptop and desktop | Waitlist button in Settings; count clicks locally, ask in interviews |
| Unlimited workspaces | Power users with many projects | See how many workspaces active users actually keep (opt-in counter) |
| Automation: tidy on a schedule, auto-park idle tabs into a workspace | Saves the click | Fake-door toggle labelled "coming soon" |
| Extended session history (beyond 10 automatic) | Recover something from weeks ago | Count restores of the oldest automatic session |
| Advanced rules (regex, per-window rules, import/export rule packs) | Developers, teams | Rule usage counts |

A credible, testable reason to pay: **sync and automation**. Both cost money to run or build and can't be given away indefinitely; neither requires degrading the free core.

Payment architecture (later, no rewrite needed): a license token stored locally and verified offline (signed), feeding `currentEntitlements()`. No browsing data is involved in licensing.

## Privacy-conscious metrics (designed, not implemented)

The MVP has **no analytics**. If metrics are added, they must be opt-in, off by default, and never include page titles, URLs, hostnames or browsing history.

Proposed event schema (counts and booleans only):

| Event | Properties | Answers |
|---|---|---|
| `tidy_applied` | `groups`, `tabs_moved` (bucketed: 1–5, 6–20, 21–50, 50+), `from_preview` | First successful organization; repeat organization |
| `tidy_undone` | — | Trust in suggestions |
| `preview_cancelled` | `groups_unticked` | Quality of suggestions |
| `workspace_created` / `workspace_opened` | `tab_bucket` | Workspace adoption |
| `session_restored` | `source` (manual, before-restart), `failed_bucket` | **Does TabTidy help people return to unfinished work?** |
| `duplicates_closed` | `count_bucket` | Feature adoption |
| `pro_interest` | `feature` | Upgrade interest |
| `weekly_active` | — | Weekly active usage (one ping per week, no id beyond a random install id that can be reset) |

Primary retention signal: share of weekly active users who restore a workspace or session at least once a week.

Implementation guardrails if built: a separate optional permission request for the endpoint; a visible "what we send" panel showing the literal payloads; local queue with a delete button.

## Validation plan (next 4 weeks)

1. Put the landing page live with the demo; collect waitlist interest for sync (email only, separate from the extension).
2. Five to eight 30-minute sessions with students and developers who keep 30+ tabs: install, tidy, preview, undo, save a workspace, restart Chrome. Watch for confusion and for where they'd expect TabTidy to remember things.
3. Reach out to people who left public reviews about losing tabs in other tools; ask whether restart recovery and idempotent restore would have helped.
4. Publish to the Chrome Web Store (after the manual checklist in TESTING.md), then decide on opt-in metrics.

# Competitive research

Researched December 6, 2026. **Verified** means read on the vendor's own page or help docs (or Chrome's), linked below. **Reported** means from a third-party site and not confirmed with the vendor. **Assumption** is our reading, to be tested. Prices change; re-check before quoting.

## Products compared

| | OneTab | Toby | Workona | Chrome tab groups + Tab organizer | TabTidy (this MVP) |
|---|---|---|---|---|---|
| Core idea | Collapse tabs into a list page to save memory | Visual collections on the new-tab page | Workspaces for projects across cloud apps | Native groups; optional AI grouping | Group tabs in place, preview + undo, workspaces, sessions |
| Price | Free (verified [1]) | Free Starter; paid from $6/member/month (Productivity) (reported [5]) | Free plus paid Pro/Team/Enterprise; prices not shown on the plans page (verified [3]); $6–$12/user/month (reported [4]) | Free | Free; no paid tier yet |
| Free-tier limits | None stated | Up to 60 saved tabs per workspace (verified [2]) | Pro adds unlimited spaces and 90-day session backups (verified [3]); free limits not stated there | n/a | None enforced |
| Where data lives | On your computer (verified [1]) | Cloud account (reported [6]) | Cloud account; cross-device sync (reported [7]) | Google account sync for saved groups [8]; Tab organizer sends titles, URLs and group data of the active window to Google (verified [9]) | On your computer only; no network requests |
| Groups tabs automatically | No (moves tabs into a list) | No | No | Tab organizer suggests groups; requires sign-in, 18+, US, "experimental AI" (verified [9]) | Yes, deterministic and local, with reasons |
| Preview / undo | No undo for deletions (reported by an alternative's listing [10]) | n/a | Session backups (Pro) [3] | One suggested group at a time [9] | Full preview; one-click undo restoring exact order |
| Users / rating | 2,000,000 users, 4.5★ on Chrome Web Store (verified [11]) | n/a | n/a | Built in | n/a |

## Common user complaints (verified from public reviews)

- **OneTab: lost tabs.** Many 1★ reviews on Mozilla's add-on site report saved tabs disappearing after updates or crashes, sometimes repeatedly [12]. The developer responded that a Firefox prompt can wipe add-on storage and that they're working on cloud sync [13].
- **OneTab: the button sends all tabs.** Users report clicking the icon closes every tab when they wanted to stash a few [14].
- **OneTab: performance with big lists** (high memory with large saved lists, slow restore of hundreds of tabs) [15].
- **Toby: free cap.** Free plan is capped at 60 saved tabs per workspace [2]; alternatives market themselves explicitly against the cap and the account requirement [6].
- **Chrome Tab organizer:** privacy trade-off (titles and URLs sent to Google, possible human review) and availability limits (US, 18+, signed in) [9].

## Differentiation opportunity

Verified gap: the market leaders either **close tabs into a list** (OneTab) or **move tabs into a cloud dashboard** (Toby, Workona), and the native AI organizer **sends tab data to Google** with eligibility limits. Separately, OneTab's most visible complaint is **losing saved tabs**.

TabTidy's position, built from those facts:

1. **Organize in place, inside Chrome's own tab strip.** Nothing is closed or hidden in another app.
2. **Trust as the feature:** preview with reasons, one-click exact undo, idempotent restore, restart recovery, nothing sent off the computer.
3. **Local intelligence that explains itself:** deterministic rules plus user rules, no account or eligibility gate.

**Assumptions to test (not facts):**

- People who lost tabs to another tool value "never lose your context" enough to switch. Test: landing-page message A/B, interviews with OneTab reviewers.
- Grouping in place beats moving tabs to a dashboard for students and developers. Test: 5–8 usability sessions, compare with Toby.
- Explanations increase trust and the rate at which people apply a tidy instead of cancelling the preview. Test: opt-in local counters (see STRATEGY.md).
- The space is crowded: many small "AI tab organizer" and local grouping extensions exist on the Chrome Web Store [16]. Execution, reliability and design must carry the difference; a unique feature alone won't.

No market-size statistics are claimed here.

## Sources

1. OneTab website: https://one-tab.com
2. Toby help, Starter plan: https://help.gettoby.com/support/solutions/articles/66000519429-free-plan
3. Workona plans page: https://workona.com/plans
4. TrustRadius, Workona pricing: https://www.trustradius.com/products/workona/pricing ; Workona billing help: https://www.workona.com/help/subscriptions-billing/
5. Toolradar, Toby pricing (verified by them Nov 2026): https://toolradar.com/tools/toby/pricing
6. Independent alternative's comparison page: https://elouarzaziomar-lab.github.io/session-manager-privacy/toby-alternative/
7. SupaSidebar comparison: https://supasidebar.com/blog/toby-vs-onetab-vs-supasidebar
8. Google blog, Chrome tab group sync (Sept 2024): https://blog.google/products-and-platforms/products/chrome/google-chrome-update-september-2024/
9. Chrome Help, Tab organizer: https://support.google.com/chrome/answer/14519765 ; admin data page: https://support.google.com/chrome/a/answer/14534722
10. TheTab listing: https://addons.mozilla.org/firefox/addon/thetab-onetab-alternative
11. OneTab on Chrome Web Store: https://chrome.google.com/webstore/detail/onetab/chphlpgkkbolifaimnlloiipkdnihall
12. OneTab 1★ reviews (Firefox): https://addons.mozilla.org/en-US/firefox/addon/onetab/reviews/?score=1
13. OneTab developer response: https://addons.mozilla.org/en-GB/firefox/addon/onetab/reviews/2528869/
14. OneTab 2★ reviews: https://addons.mozilla.org/en-US/firefox/addon/onetab/reviews/?score=2
15. OneTab review on memory use: https://addons.mozilla.org/en-GB/firefox/addon/onetab/reviews/2518803/
16. e.g. https://chromewebstore.google.com/detail/balfedbffogihlkfffhngojhmjpjfpcf and https://chromewebstore.google.com/detail/jkainmmmikpplcgoldknljjekkickecl

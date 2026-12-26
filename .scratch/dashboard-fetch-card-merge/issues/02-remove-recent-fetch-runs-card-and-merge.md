# 02: Remove Recent Fetch Runs card and merge into Quick-Fetch

**What to build:** The Recent Fetch Runs card and its "View Feed History" link are removed from the Dashboard; Quick-Fetch becomes the single full-width card with its existing recent-runs summary and Manage Feeds link intact and its desktop viewport-fill, pinned-header, scrollable-list layout preserved. Failed latest Fetch Runs show their error message beneath the Feed metadata in a destructive, bordered, three-line-clamped block with the full message on hover, suppressed when live failed progress for the same Feed already shows that error inline. The deleted card's duration-formatting test is dropped; remaining Dashboard behavior is preserved.

**Blocked by:** 01 — Show each Feed's latest Fetch Run badges in Quick-Fetch

**Status:** ready-for-agent

- [ ] Recent Fetch Runs card and its "View Feed History" link are absent from the Dashboard; Quick-Fetch is the only fetch-related card and spans the full bottom row
- [ ] Quick-Fetch's header summary, Manage Feeds link, Feed rows, Fetch Now controls, empty states, and desktop pinned-header/scrollable-list layout remain intact
- [ ] Failed latest Fetch Runs render the persisted error block with full text on hover; live failed progress for the same Feed suppresses the duplicate persisted block while keeping the inline live error
- [ ] Dashboard route tests assert single full-width card, badges, persisted error block, suppression rule, removed card/link, refreshed data, and empty states; duration-formatting test is removed
- [ ] Typecheck and full test suite pass

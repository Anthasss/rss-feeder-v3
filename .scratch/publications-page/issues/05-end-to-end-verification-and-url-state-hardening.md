# 05: End-to-end verification and URL-state hardening

**What to build:** The final pass that proves the Publications page works end to end. Malformed or stale URLs (unknown title language, non-numeric year, unknown sort column, page beyond the last page) open a sensible default view instead of crashing. The full test suite and typecheck pass, and the demo checklist below is verified against the running app.

**Blocked by:** 03, 04

**Status:** ready-for-agent

- [ ] Invalid or stale URL params open the page with defaults and no error state
- [ ] Full vitest suite passes and `tsc --noEmit` is clean
- [ ] Manual checklist verified: browse, search, filter by department and year, change sort, toggle Title Language, change page, reload keeps the same view
- [ ] Ticket statuses in this feature folder are updated to reflect completion

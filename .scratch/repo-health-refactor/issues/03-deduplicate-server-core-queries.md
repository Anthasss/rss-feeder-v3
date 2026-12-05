# 03: Deduplicate server core queries and parameter validation

**What to build:** Extract shared server-core helpers for the three server duplication groups: the **Fetch Run** select-and-join base shared between dashboard and history cores, the positive-integer `page` and optional `feedId` validator shared between history and **Saran** cores (parameterized by domain error factory), and the repeated **Saran** list join-and-filter query chain.

**Blocked by:** None (can start immediately)

**Status:** ready-for-agent

- [ ] Dashboard and history cores share a single **Fetch Run** select-and-join base helper with identical projected fields.
- [ ] History and **Saran** cores share a single `page` and `feedId` validation helper while continuing to throw `HistoryValidationError` and `SaranValidationError` respectively.
- [ ] The Drizzle **Saran** list repository uses a shared helper for its `saran -> articles -> feeds` join and `where` predicates across both row and count queries.
- [ ] All server unit tests and typechecking pass.

# 02: Keep pagination correct when a page empties

**What to build:** After deleting a Manual Saran, the operator stays on the current page when other rows remain. When the deleted row was the only item on a page beyond the first, the page loads the previous page instead of showing an empty table, with the header count and pagination footer staying consistent. Active filters and the search query remain applied in both cases.

**Blocked by:** 01

**Status:** ready-for-agent

- [ ] Deleting the only row on a page greater than 1 loads the previous page.
- [ ] Deleting a row while other rows remain on the page reloads the same page.
- [ ] Filters and search remain applied in both cases.
- [ ] Route tests cover both cases.
- [ ] `pnpm test` and `pnpm typecheck` pass.

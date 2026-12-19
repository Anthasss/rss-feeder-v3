# 03: Select-all with indeterminate state

**What to build:** The Manual Saran table header has a checkbox that selects or clears every row on the current page and shows an indeterminate state when only some rows are selected. It stays in sync as rows are toggled, selection is cleared, or the page changes.

**Blocked by:** 02

**Status:** ready-for-agent

- [ ] The header checkbox selects all Manual Saran on the current page when unchecked or indeterminate.
- [ ] The header checkbox clears the selection when all rows are checked.
- [ ] It renders indeterminate when some, but not all, rows are checked.
- [ ] It stays in sync with row toggles, Clear, post-delete clearing, and page changes.
- [ ] It has an accessible label and is disabled while deletion is pending.
- [ ] Table tests cover the above.
- [ ] `pnpm test` and `pnpm typecheck` pass.

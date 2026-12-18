# 01: Delete a Manual Saran end-to-end

**What to build:** In the Manual scope of the Saran page, every row has a Delete action that opens a confirmation dialog showing the Saran text and a permanent-deletion warning. Confirming calls a new authenticated server function which deletes the `saran` row only when it has no Generated Saran metadata, then reloads the list with the active filters. Invalid ids are rejected with a validation error; unknown or Generated Saran ids return a not-found error; a failed delete shows inline in the dialog. The Generated scope is untouched.

**Blocked by:** None (can start immediately)

**Status:** ready-for-agent

- [ ] Manual scope rows show a Delete action; Generated scope rows do not.
- [ ] Delete opens a confirmation dialog showing the Saran text and a permanent-deletion warning; Cancel closes it without changes.
- [ ] Confirm shows a deleting state and calls the delete server function with the row id.
- [ ] The server function is authenticated, validates a positive integer id, and returns `{ ok: true, id }`.
- [ ] The core use case deletes only a Saran with no Generated Saran metadata; unknown or Generated Saran ids raise a 404 error; invalid ids raise a validation error.
- [ ] After a successful delete, the list reloads with the active filters and the header count updates.
- [ ] A failed delete shows the error inside the dialog and keeps it open.
- [ ] The Delete button has an accessible label.
- [ ] Core tests (in-memory repo) and route tests (mocked server functions) cover the above.
- [ ] `pnpm test` and `pnpm typecheck` pass.

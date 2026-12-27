# 04: Delete a Persona

**What to build:** A row-level Delete action on `/personas` that opens a confirmation dialog explaining that deletion only removes the Persona from future Saran generation and leaves existing Generated Saran unchanged. Confirming removes the Persona end-to-end through an authenticated server function and updates the list immediately; a missing id reports a not-found error.

**Blocked by:** 01: View the seeded Persona catalog on /personas

**Status:** ready-for-agent

- [ ] Each Persona row offers a Delete action that opens a confirmation dialog showing the description and the historical-data-unaffected notice.
- [ ] Cancel and Escape close the dialog without changes; dismissal is blocked while deletion is in flight.
- [ ] Confirm calls an authenticated delete server function and core use case; unauthenticated access is rejected.
- [ ] A stale or missing id reports a not-found error; other failures keep the dialog open with clear error feedback.
- [ ] Successful delete closes the dialog and removes the Persona from the list immediately.
- [ ] Existing Generated Saran, their recorded persona text, and the `/saran` Persona filter remain unchanged.
- [ ] Core tests (in-memory repository) and route tests (mocked server functions) cover confirmation, not-found, error, and success flows.
- [ ] `pnpm test` and `pnpm typecheck` pass.

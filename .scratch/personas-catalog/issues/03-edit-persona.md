# 03: Edit a Persona

**What to build:** A row-level Edit action on `/personas` that opens a dialog pre-filled with the current Persona description and saves changes end-to-end through an authenticated server function. The same validation and case-insensitive uniqueness rules apply (excluding the Persona being edited), a stale or missing id reports a not-found error, and a successful edit updates the row immediately.

**Blocked by:** 01: View the seeded Persona catalog on /personas, 02: Create a Persona

**Status:** ready-for-agent

- [ ] Each Persona row offers an Edit action that opens a dialog pre-filled with its current description.
- [ ] Submit calls an authenticated update server function and core use case; unauthenticated access is rejected.
- [ ] Validation (trim, required, max 500 characters) and case-insensitive uniqueness apply, excluding the Persona being edited.
- [ ] Editing or deleting a Persona that no longer exists reports a not-found error cleanly.
- [ ] Validation, duplicate, not-found, and server errors surface clearly and keep the dialog open; dismissal is blocked while submitting.
- [ ] Successful edit closes the dialog and updates the row in the list immediately.
- [ ] Core tests (in-memory repository) and route tests (mocked server functions) cover validation, uniqueness, not-found, error, and success flows.
- [ ] `pnpm test` and `pnpm typecheck` pass.

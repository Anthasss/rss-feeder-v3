# 02: Create a Persona

**What to build:** An "Add Persona" action on `/personas` that opens a dialog for entering a new Indonesian writing-style description and saves it end-to-end through an authenticated server function into the Persona catalog. On success the dialog closes and the new Persona appears in the list immediately; invalid or duplicate input produces clear error feedback without losing the dialog.

**Blocked by:** 01: View the seeded Persona catalog on /personas

**Status:** ready-for-agent

- [ ] "Add Persona" button opens a dialog with a description input and Cancel/Submit actions.
- [ ] Submit calls an authenticated create server function and core use case; unauthenticated access is rejected.
- [ ] Description is trimmed, required, at most 500 characters, and unique case-insensitively (enforced in core and by the database index).
- [ ] Validation, duplicate, and server errors surface clearly and keep the dialog open.
- [ ] Cancel and Escape close the dialog without changes, and dismissal is blocked while a submission is in flight.
- [ ] Successful create closes the dialog and adds the new Persona to the list immediately.
- [ ] Core tests (in-memory repository) and route tests (mocked server functions) cover validation, duplicate, error, and success flows.
- [ ] `pnpm test` and `pnpm typecheck` pass.

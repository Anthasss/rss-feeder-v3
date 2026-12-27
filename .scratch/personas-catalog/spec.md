# Spec: Persona Catalog CRUD and DB-Driven Saran Generation

**Status:** ready-for-agent

## Problem Statement

The writer personas used to generate **Generated Saran** are 14 hardcoded Indonesian style descriptions in the Saran core module. To add a new writer style, reword one, or retire one, a developer must edit code and redeploy; there is no UI for curating them. As a result, the dataset's stylistic diversity is frozen in source code, and the prompts that generate Saran never reflect the current catalog the team wants.

## Solution

Introduce a database-backed **Persona** catalog seeded with the 14 existing styles, plus a `/personas` CRUD page in the sidebar (between Feed History and Saran) where authenticated users can list, create, edit, and delete Personas with validation and clear error feedback. Saran generation loads Personas from the database before building the Gemini prompt, keeping deterministic URL-seeded selection of 1–10 distinct Personas bounded by catalog size, and failing fast if the catalog is empty. Existing **Generated Saran** keep their recorded persona text snapshot, and the **Saran** page's Persona filter continues to reflect historical values, so curating the catalog never alters or removes generated dataset rows.

## User Stories

1. As a dataset curator, I want a **Personas** page in the primary navigation between Feed History and Saran, so that I can find writer styles alongside the Saran workflow.
2. As a dataset curator, I want the page title to read "Personas" when I am on that route, so that the top bar matches the nav label.
3. As a dataset curator, I want to see the full list of saved Personas with their description text, so that I can review the styles used for generation.
4. As a dataset curator, I want the list to show creation and last-updated timestamps, so that I can tell when a style was last changed.
5. As a dataset curator, I want the 14 existing styles to be present immediately after deploying the migration, so that generation behaves the same as before until I deliberately change the catalog.
6. As a dataset curator, I want to add a new Persona by entering its Indonesian style description, so that I can expand the range of voices in the dataset.
7. As a dataset curator, I want an "Add Persona" button that opens a dialog, so that creating a style does not navigate away from the list.
8. As a dataset curator, I want empty or whitespace-only descriptions rejected with a clear validation error, so that blank styles cannot enter the prompt.
9. As a dataset curator, I want descriptions longer than 500 characters rejected with a clear validation error, so that a single `Penulis` entry stays concise.
10. As a dataset curator, I want duplicate descriptions rejected case-insensitively with a clear error, so that a single prompt never receives two identical writer styles.
11. As a dataset curator, I want leading and trailing whitespace trimmed on save, so that descriptions are stored cleanly.
12. As a dataset curator, I want a successful create to close the dialog and show the new Persona in the list immediately, so that I can confirm the change without reloading.
13. As a dataset curator, I want to edit an existing Persona's description from a row action dialog pre-filled with the current text, so that I can refine a style in place.
14. As a dataset curator, I want edits to enforce the same validation and uniqueness rules as creates (excluding the Persona being edited), so that an edit cannot introduce an invalid or duplicate style.
15. As a dataset curator, I want a successful edit to close the dialog and update the row immediately, so that I can see the new wording right away.
16. As a dataset curator, I want to delete a Persona through a confirmation dialog, so that I do not remove a style by accident.
17. As a dataset curator, I want the delete dialog to state that deletion only removes the Persona from future generation and leaves existing Saran unchanged, so that I understand there is no historical data loss.
18. As a dataset curator, I want Cancel and Escape to close dialogs without changes, and dismissal to be blocked while a submission is in flight, so that I cannot submit twice or lose an in-progress save.
19. As a dataset curator, I want server failures (including validation, duplicate, and not-found errors) surfaced as a clear error toast or inline error message, so that I know why an action failed.
20. As a dataset curator, I want all Persona read and write operations to require an authenticated session, so that anonymous users cannot modify the catalog.
21. As a dataset curator, I want stale or invalid ids rejected cleanly, so that deleting or editing a Persona removed by someone else reports a not-found error instead of crashing.
22. As a dataset curator, I want an empty state when no Personas exist, so that I know to add one before generating Saran.
23. As a Saran generator, I want generation (single-article, batch, and cron) to load the current Persona catalog from the database before building the prompt, so that my edits take effect without a code deploy.
24. As a Saran generator, I want the URL-seeded deterministic selection of 1–10 distinct Personas to continue within a given catalog state, so that results stay reproducible for a fixed catalog.
25. As a Saran generator, I want `n` capped to the number of available Personas when fewer than 10 exist, so that generation still succeeds with distinct styles instead of repeating one.
26. As a Saran generator, I want generation to fail fast with an actionable error when zero Personas exist, without marking the Article as errored, so that the Article remains pending and retryable once I add a Persona.
27. As a dataset reviewer, I want existing **Generated Saran** to keep the exact persona text recorded when they were generated, so that past exports and dataset provenance stay stable after catalog edits or deletes.
28. As a dataset reviewer, I want the **Saran** page's Persona filter to keep offering distinct persona values from generated rows, so that I can still filter historical Saran by retired or reworded personas.
29. As a developer, I want the Persona catalog's rules and snapshot semantics documented in the glossary and Gemini Saran spec, so that future changes do not accidentally turn the snapshot into a live link or reintroduce hardcoded personas.

## Implementation Decisions

- **Domain model:** Add **Persona** to the glossary as a saved Indonesian writing-style description in the catalog, used as one `Penulis` when generating **Generated Saran**. Clarify that the persona on a **Generated Saran** is a text snapshot at generation time, not a live reference.
- **Schema:** New `personas` table with serial primary key, non-null `description` text, `createdAt`, and `updatedAt` (`$onUpdate`), plus a case-insensitive unique index on lowercased description. `generated_saran.persona` stays a plain text column with no foreign key, so historical rows and the existing `AFTER DELETE` trigger behavior are untouched.
- **Migration:** One Drizzle migration creates `personas` and seeds it with the 14 existing style descriptions via SQL `INSERT`. Remove the hardcoded runtime persona array from the Saran core module once the catalog is live; the migration is the single seed source.
- **Persona core module:** Repository interface (`list`, `create`, `update`, `delete`) with a Drizzle implementation taking an injectable database; core use cases validate input (trim, non-empty, max 500 characters, case-insensitive uniqueness, positive integer id) and raise typed `PersonaValidationError` (400), `DuplicatePersonaError` (409), and `PersonaNotFoundError` (404) errors. List is ordered by ascending id so seeded order is stable.
- **Persona server functions:** `listPersonas` (GET), `createPersona`, `updatePersona`, and `deletePersona` (POST), all behind session auth middleware with handwritten validator guards matching the Feeds convention.
- **Saran generation integration:** Extend `SaranRepository` with `listPersonas(): Promise<string[]>` returning descriptions in ascending id order; the Drizzle implementation reads the `personas` table, and the cron repository composition inherits it automatically. Parameterize `planSaranForArticle(url, personas)` so it keeps the existing URL-seeded PRNG, shuffles a copy of the supplied catalog, and returns `min(plannedN, personas.length)` distinct entries. `invokeSaranGenerator` calls `listPersonas()` before the Gemini try/catch; an empty catalog raises `SaranValidationError` without changing the Article's `saran_status`. The Gemini prompt builder, system instruction, quote verification, deduplication, and persistence of the persona string on **Generated Saran** remain unchanged.
- **Saran listing unchanged:** `listSaranPersonas` continues to select distinct non-empty `generated_saran.persona` values for the Saran page filter.
- **Navigation and UI:** Add a "Personas" entry to primary navigation immediately between "Feed History" and "Saran", using a distinct icon. Route loader fetches the catalog through `listPersonasFn` and renders a thin page component. A hook manages local catalog state synced from the loader plus dialog state and optimistic create/update/delete updates. Feature components: list card with table, Add/Edit/Delete dialogs built on the shared `DialogShell`, with consistent error toasts, submitting guards, and the deletion-impact notice. Generated route tree is refreshed.
- **Documentation:** Update the Gemini Saran spec to describe DB-backed personas, catalog-state-dependent determinism, `n` capping, and empty-catalog failure.

## Testing Decisions

- **Testing philosophy:** Test external behavior — validation and error types returned by core use cases, the payloads passed to the Gemini generator seam, and what is rendered or submitted in the DOM — not internal component state, CSS classes, or repository SQL details.
- **Modules to test:**
  - Persona core with an in-memory repository: list ordering, create/edit/delete, trimming, empty and over-length rejection, case-insensitive duplicate rejection, not-found for missing ids, and validation errors for invalid ids.
  - Saran core with an in-memory `SaranRepository` implementing `listPersonas` and the existing `generateSaran` seam: deterministic selection from supplied personas, `n` capped below 10, empty-catalog error that leaves Article status untouched, and exact persona list forwarded into the generator input.
  - Personas route component with mocked Persona server functions: rendering the list and timestamps, add/edit/delete dialog flows, validation and server-error toasts, Escape/backdrop/submission guards, and optimistic list updates.
  - AppShell ordered-navigation test: "Personas" between "Feed History" and "Saran" and matching page title.
- **Prior art:** Feeds core tests (in-memory repository CRUD and validation), Saran core tests (in-memory repository plus injected `generateSaran`), Feeds route component tests (mocked server functions and dialog guards), and AppShell navigation order test.

## Out of Scope

- Replacing `generated_saran.persona` with a foreign key to the Persona catalog, backfilling historical rows, or cascading edits/deletes into existing Saran.
- Changing the **Saran** page's Persona filter source or CSV/JSONL export schema.
- Adding an `isActive` flag, a separate name/label field, soft-delete, or bulk Persona operations.
- Persisting per-Article persona plans to freeze selection across future catalog changes.
- Automatic re-seeding of deleted default personas, or a standalone seed script beyond the migration.
- Writing a new ADR for the snapshot-vs-foreign-key trade-off (can be added separately if desired).

## Further Notes

- Determinism is now relative to catalog state: the same Article URL selects the same Personas while the catalog (contents and id order) is unchanged, but selections may change after catalog edits.
- The migration's SQL seed is the only copy of the original 14 descriptions once the hardcoded constant is retired; review the generated migration carefully before applying.
- Test seams: Persona core with in-memory repository, Saran core with in-memory `SaranRepository` plus injected `generateSaran`, and Personas route component with mocked server functions; no new seam for `createServerFn` wrappers or migrations.

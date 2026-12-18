# Spec: Delete Manual Saran

## Problem Statement

Manual Saran submitted from the kotak saran app can be viewed on the Saran page, but an operator has no way to remove one. Bad, spam, test, or mistakenly submitted entries stay in the dataset forever, skewing counts, topic modeling, and the dashboard. The only way to remove them today is direct database access.

## Solution

Each Manual Saran row on the Saran page gets a Delete action. Clicking it opens a confirmation dialog showing the Saran text and a warning that deletion is permanent. Confirming permanently deletes the Saran, then refreshes the list with the active filters, stepping back one page if the deleted row was the last item on the page. The endpoint only ever deletes Manual Saran: a Saran with Generated Saran metadata is rejected even if the UI is bypassed. The public kotak saran submission API is unchanged.

## User Stories

1. As a dataset operator, I want a Delete action on every Manual Saran row, so that spam, test, or mistaken entries can be removed from the dataset.
2. As a dataset operator, I want the Delete action to appear only in the Manual scope, so that Generated Saran is never at risk from a misclick.
3. As a dataset operator, I want the confirmation dialog to show the Saran text, so that I can verify I am deleting the right record.
4. As a dataset operator, I want the dialog to warn that deletion cannot be undone, so that I make an informed choice.
5. As a dataset operator, I want to cancel the dialog, so that nothing changes when I change my mind.
6. As a dataset operator, I want the confirm button to show a deleting state, so that I know the request is in flight and cannot double-submit it.
7. As a dataset operator, I want an inline error in the dialog when deletion fails, so that I can retry without losing context.
8. As a dataset operator, I want the Manual Saran list to refresh after a deletion, so that rows, total count, and pagination reflect reality.
9. As a dataset operator, I want my active keyword and date filters to survive that refresh, so that I can keep deleting within the same filtered view.
10. As a dataset operator, I want to land on the previous page when I delete the last row of a page, so that I never end up on an empty page.
11. As a dataset operator, I want the header total count to drop after a deletion, so that the page heading stays trustworthy.
12. As a dataset operator, I want the Delete button to have an accessible label, so that screen-reader and keyboard users know which Saran it deletes.
13. As a dataset operator, I want the dialog to be keyboard-operable, so that I can delete without a mouse.
14. As a dataset operator, I want deleted Saran to disappear from the Dashboard's Manual count as well, so that every surface reports the same number.
15. As a backend developer, I want the delete endpoint to reject a Saran id that has Generated Saran metadata, so that the manual-only guarantee holds even if the UI is bypassed.
16. As a backend developer, I want a 404 when the Saran does not exist, so that stale UI state produces a clear error.
17. As a backend developer, I want a 400 for invalid ids, so that malformed payloads fail fast with a clear message.
18. As a backend developer, I want the delete endpoint behind the same auth middleware as the page, so that only an authenticated operator can delete.
19. As a developer, I want core-level tests over an in-memory repository, so that the delete rules are verified without a database.
20. As a developer, I want route-level tests with mocked server functions, so that the dialog, refresh, and step-back behavior are covered.
21. As a developer, I want no schema change or migration, so that the feature ships safely.
22. As the kotak saran integrator, I want the public submission API to stay unchanged, so that the external app keeps working.

## Implementation Decisions

**Domain**
- Manual Saran is a Saran without Generated Saran metadata (ADR 0005). Deleting a Manual Saran deletes its `saran` row; nothing else references it. The manual-only guard is part of the DELETE statement's WHERE clause (no `generated_saran` child exists for that id), not a separate read-then-delete, so it cannot race.

**Core (`saran-core`)**
- New `deleteManualSaran(id, deps)` use case with a small `SaranDeleteRepository` interface exposing `deleteManualSaran(id): Promise<boolean>`; a Drizzle implementation is provided alongside the existing repository factories.
- Invalid id (non-integer or `<= 0`) throws the existing `SaranValidationError`.
- Unknown id, or a Saran with Generated Saran metadata, throws a new 404 error (for example `SaranRecordNotFoundError`) whose message does not claim the id belongs to an Article.

**Server function (`saran`)**
- New `deleteSaranFn` as a `POST` server function with `authMiddleware` and a validator requiring `{ id: positive integer }`, returning `{ ok: true, id }` on success. It mirrors the existing Feed delete server function.

**UI**
- New `DeleteSaranDialog` component following the existing Delete Feed dialog: shows the Saran text, a permanent-deletion warning, an inline error, and Cancel / Delete Saran buttons with a deleting state.
- `SaranTable` gains an "Actions" column only for the Manual scope and an `onDeleteSaran` callback; the row button is the existing outline, small, `Trash2` + "Delete" style with an aria-label. The Generated scope renders exactly as today.
- The Saran page owns the selected Saran state, renders the dialog, and after a successful delete reloads with the current filters. If the deleted row was the only item on a page greater than 1, it loads the previous page instead.

**Data**
- No schema change, no migration, no change to the kotak saran API.

## Testing Decisions

- Good tests assert external behavior only: returned rows and totals, thrown error classes, rendered rows, the dialog's visible state, and calls at the server-function boundary. They never assert internal SQL builders or private helpers.
- Two existing seams, no new ones:
  - Core seam: `saran-core` delete tested with an in-memory repository, the same pattern as the existing Saran list tests.
  - Route seam: the Saran page tested with `@/server/saran` mocked, the same pattern the Feeds route tests use for the delete dialog.
- Core cases: a Manual Saran is deleted; a Generated Saran id is refused with the 404 error and the row survives; an unknown id returns the 404 error; zero, negative, and non-integer ids throw `SaranValidationError`.
- Route cases: the Delete action renders only in the Manual scope; cancel closes the dialog without calling the server function; confirm calls it with the row id; the list reloads with the active filters; deleting the last row on page 2 loads page 1; a rejected delete shows the error inside the dialog; the delete button carries an accessible label.
- Prior art: `src/server/saran.test.ts` (list behavior with in-memory repos) and `src/routes/-feeds.test.tsx` (delete dialog flow with mocked server functions).

## Out of Scope

- Deleting Generated Saran, or any Saran that carries generation metadata, from the UI.
- Soft delete, undo, restore, or an audit trail.
- Bulk delete or row selection.
- Editing a Manual Saran.
- A delete endpoint in the public kotak saran API.
- Changes to Dashboard counts (they already reflect hard deletes), and real-time push to other open tabs.

## Further Notes

- The endpoint's "manual only" rule is not an extra restriction; it is the Manual Saran definition from ADR 0005 enforced at the write path.
- Because deletion is permanent, the confirmation dialog is the only safety net; it should be hard to dismiss accidentally while a delete is in flight.

# Spec: Batch Delete Manual Saran

## Problem Statement

Manual Saran can only be deleted one row at a time. Cleaning up spam, test, or mistaken entries means repeating the confirmation flow for every row, and there is no way to select rows at all. The single-delete path also gives no success feedback beyond the row disappearing.

## Solution

Manual Saran rows get a leading checkbox, a page-scoped select-all, and a toolbar for batch deletion. Single-row and batch deletes share one authenticated server function that accepts a list of ids, deletes only ids that are still Manual Saran, and reports which ids were deleted and which were already gone. One confirmation dialog handles one or many items. A result toast reports the outcome for both paths. Selection is page-scoped and clears after deletion or list changes. The list reloads after deletion and steps back a page when it empties.

## User Stories

1. As an operator, I want to select one or more Manual Saran rows so that I can delete them together.
2. As an operator, I want select-all for the current page with an indeterminate state so that partial selection is obvious.
3. As an operator, I want a toolbar showing how many rows are selected, with Clear and Delete selected, so that batch actions are explicit.
4. As an operator, I want the same confirmation dialog for one or many rows, showing the count, a short preview, and the irreversible warning.
5. As an operator, I want a toast after single or batch deletion telling me what was deleted and what was already gone.
6. As an operator, I want every deletion control disabled while deletion or refresh is running so that I cannot double-submit.
7. As an operator, I want selection cleared after deletion and the page stepped back when it empties.
8. As an operator, I want every checkbox to have an accessible label.
9. As a developer, I want one validated server function accepting unique positive ids.
10. As a developer, I want the manual-only guard in the DELETE statement so that Generated Saran can never be deleted.
11. As a developer, I want core tests with an in-memory repository and route tests with mocked server functions.
12. As a developer, I want no schema change or migration.

## Implementation Decisions

**Domain**
- **Manual Saran** is already defined in `GLOSSARY.md`. Batch deletion is a UI action, not a new domain term.
- A delete request is best-effort: ids that no longer exist or that are Generated Saran are reported as missing, not treated as a fatal error. A thrown request error still means the deletion failed as a whole.

**Core**
- `SaranDeleteRepository.deleteManualSaran(ids: number[]): Promise<number[]>` returns the ids actually deleted.
- The Drizzle implementation runs one guarded `DELETE ... WHERE id IN (...) AND NOT EXISTS (Generated Saran for that id) RETURNING id`.
- The use case validates a non-empty array of unique positive integers (cap 100), returns `{ deletedIds, missingIds }`, and keeps `SaranValidationError` for malformed payloads.

**Server**
- One `deleteSaranFn` POST server function with `authMiddleware`, validator `{ ids }`, returning `{ deletedIds, missingIds }`.

**UI**
- Add the shadcn Checkbox primitive.
- `SaranTable` renders a leading checkbox column only in the Manual scope, plus a header select-all with indeterminate state.
- Selection lives in the Saran page and is page-scoped: it clears on page, filter, search, or scope change, after deletion, and when a row is deleted individually.
- A toolbar above the table appears when at least one row is selected: “N selected”, Clear, and Delete selected.
- The per-row Delete action stays. Both paths open the same generalized dialog.
- While deletion or the post-delete refresh is pending, checkboxes, select-all, the batch action, and row Delete buttons are disabled.
- After deletion: clear selection, reload with active filters, and step back one page if the page empties.

**Toast**
- Match the existing toast shell: `rounded-none border border-border bg-card p-3 text-xs shadow-lg`, `pointer-events-auto`.
- Portal into the shared bottom-right stack through `useToastStackContainer()`, with a fixed bottom-right fallback outside `AppShell`.
- Auto-dismiss after about 5 seconds, plus a manual X.
- Full success uses a primary-toned icon; partial or none uses a destructive-toned icon. Same card shell for both.

## Testing Decisions

- Tests assert external behavior: returned rows and counts, rendered controls, dialog state, toast copy, and calls at the server-function boundary.
- Core seam: `saran-core` deletion tested with an in-memory repository.
- Route seam: the Saran page tested with `@/server/saran` mocked.
- Core cases: valid Manual Saran ids are deleted; Generated and unknown ids are reported missing while valid ones still delete; malformed ids throw `SaranValidationError`.
- Table cases: checkboxes render only in Manual scope; select-all and indeterminate state; disabled while pending.
- Route cases: selection, toolbar, single and batch confirm, success and partial toasts, request-failure error in the dialog, pending disables, selection clearing, and page step-back.
- Toast cases: success and partial messages, tone, auto-dismiss, manual dismiss, and fallback placement.
- `pnpm test` and `pnpm typecheck` pass.

## Out of Scope

- Cross-page selection or select-all across the whole filtered result.
- Soft delete, undo, restore, or an audit trail.
- Editing a Manual Saran.
- Schema changes or migrations.
- Changes to the public kotak saran submission API.

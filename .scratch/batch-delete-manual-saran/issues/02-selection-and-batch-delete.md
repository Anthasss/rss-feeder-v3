# 02: Manual Saran selection and batch deletion

**What to build:** Every Manual Saran row has a leading checkbox, selection is page-scoped, and a toolbar above the table offers Clear and Delete selected when at least one row is checked. Batch confirmation reuses the unified dialog and toast from ticket 01. Selection clears after deletion or a page/filter/search change, and the list reloads with the existing page step-back rule. All selection and delete controls are disabled while deletion or refresh is pending. The Generated scope is untouched.

**Blocked by:** 01

**Status:** ready-for-agent

- [ ] The shadcn Checkbox primitive is added and used.
- [ ] Manual Saran rows have labelled checkboxes; Generated Saran rows have none.
- [ ] Selection is page-scoped and clears on page, filter, search, or scope change and after deletion.
- [ ] Deleting a row individually removes it from the selection.
- [ ] A toolbar appears when at least one row is selected, showing “N selected”, Clear, and Delete selected.
- [ ] Batch confirm calls the unified delete function with the selected ids, shows the result toast, reloads with active filters, and steps back when the page empties.
- [ ] Checkboxes, batch action, and row Delete buttons are disabled while deletion or refresh is pending.
- [ ] Table and route tests cover the above.
- [ ] `pnpm test` and `pnpm typecheck` pass.

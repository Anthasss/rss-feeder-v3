# 03: Import CSV Modal Component

**What to build:** Create a reusable modal dialog for uploading and importing CSV files, using the shared `DialogShell` component.

**Blocked by:** 02-server-functions

**Status:** ready-for-agent

- [ ] Create `src/components/sinta-authors/import-dialog.tsx`
- [ ] Props: `open`, `onClose`, `onImported` (callback with import result)
- [ ] File input with `accept=".csv"` and `disabled` during import
- [ ] Submit button calls `importSintaAuthorsFn` with selected file
- [ ] Loading state during import (button shows "Importing...")
- [ ] Error state displayed via inline alert (reuse pattern from `AddFeedDialog`)
- [ ] Success triggers `onImported` callback and closes modal
- [ ] No preview, no template download (per spec)
- [ ] Integration test: file selection, submission, success/error handling
# 01: Add Generate Saran Button to Dashboard Header

**What to build:** Renders a primary "Generate Saran" button in the Dashboard header alongside the "Fetch All Active Feeds" button, allowing users to trigger batch Saran generation for pending articles directly from the dashboard overview.

**Blocked by:** None (can start immediately)

**Status:** done

- [x] "Generate Saran" button appears in the Dashboard header next to "Fetch All Active Feeds" with primary visual styling (`variant="default"`).
- [x] Clicking "Generate Saran" initiates batch Saran generation via `useSaranBatch()`.
- [x] Button displays loading/pulsing state ("Generating Saran...") and is disabled while batch generation is active.
- [x] Reuses the global progress banner and toast notifications in `app-shell.tsx` for real-time batch feedback.

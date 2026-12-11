# 04: Import Publications Toolbar Button & Import Dialog

**What to build:**
Rename the existing "Import CSV" button to "Import Authors" and place a new "Import Publications" button alongside it in the SINTA Authors toolbar. Create the `ImportPublicationsDialog` modal component allowing users to upload a publications CSV file, showing loading state, displaying errors, and refreshing data upon successful import.

**Blocked by:** 02: SINTA Publications CSV Import Engine & Server API, 03: Publications Sheet Component & Author Row Click Interactivity

**Status:** ready-for-agent

- [ ] "Import CSV" button in `src/routes/sinta-authors.tsx` renamed to "Import Authors".
- [ ] New "Import Publications" button placed directly beside "Import Authors".
- [ ] `ImportPublicationsDialog` opens on clicking "Import Publications".
- [ ] Uploading a CSV triggers `importSintaPublicationsFn`, shows feedback, and refreshes view state on completion.
- [ ] Component tests pass verifying button rendering, modal open/close, and import submission.

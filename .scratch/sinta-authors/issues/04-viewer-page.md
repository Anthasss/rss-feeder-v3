# 04: SINTA Authors Viewer Page Route

**What to build:** Create the `/sinta-authors` route with loader, page component, paginated table, search, filter, sort, and import button.

**Blocked by:** 02-server-functions, 03-import-modal

**Status:** ready-for-agent

- [ ] Create `src/routes/sinta-authors.tsx` with:
  - Loader: fetches initial page (page 1) via `listSintaAuthorsFn` + last import via `getLastImportFn`
  - Page component: manages search, department filter, sort, pagination via `useSearch`
  - Table columns: Name, Department, SINTA ID (all sortable)
  - Search input: debounced name search (ILIKE)
  - Department filter: select dropdown with unique departments from data
  - Pagination: page size matching `FETCH_RUNS_PAGE_SIZE`, page navigation
  - "Import CSV" button opens `ImportDialog`
  - Import metadata display: "Last imported: X rows at Y time" (from loader data)
  - Empty state when no authors
  - Loading/error states
- [ ] Integration tests: search, filter, sort, pagination, import flow
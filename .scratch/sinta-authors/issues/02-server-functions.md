# 02: Server Functions for SINTA Authors

**What to build:** Create TanStack Start server functions for listing authors (paginated, searchable, filterable), importing CSV (truncate + bulk insert), and fetching last import metadata.

**Blocked by:** 01-db-schema

**Status:** ready-for-agent

- [ ] Create `src/server/sinta-authors.ts` with:
  - `listSintaAuthorsFn` — GET, accepts page, pageSize, search (name ILIKE), department filter, sortBy, sortOrder; returns { items, totalCount, page, pageSize, totalPages }
  - `importSintaAuthorsFn` — POST, accepts File, parses with papaparse, truncates `sinta_authors`, bulk inserts rows in transaction, records import log in `sinta_imports`, returns { importedCount, importId }
  - `getLastImportFn` — GET, returns latest `sinta_imports` record or null
- [ ] All functions use `authMiddleware`
- [ ] Add CSV parsing utility using `papaparse` with header row validation
- [ ] Import runs in single transaction for atomicity
- [ ] Unit tests for all three functions (pagination, search, filter, sort, import parsing, import log creation)
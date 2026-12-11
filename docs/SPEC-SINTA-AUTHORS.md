## Problem Statement

The user needs a page to view and manage SINTA author data (Indonesian research database) that currently exists only as a static CSV file at `public/sinta_authors_487.csv`. The CSV contains 487 rows with columns: `name`, `department`, `sinta_id`. Users need to import this data into the database, view it in a paginated/searchable table, and track import history.

## Solution

Create a new route `/sinta-authors` with:
1. A viewer page displaying authors in a paginated, searchable, filterable table
2. An "Import CSV" modal to upload and parse CSV files, replacing all existing data (truncate + insert)
3. Import audit logging to track when imports happened and how many rows were imported
4. Navigation entry in the main sidebar

## User Stories

1. As a researcher, I want to view SINTA authors in a paginated table, so that I can browse the full dataset without overwhelming the browser.
2. As a researcher, I want to search authors by name, so that I can quickly find specific people.
3. As a researcher, I want to filter authors by department, so that I can focus on a specific faculty or program.
4. As a researcher, I want to sort the table by any column, so that I can organize the data as needed.
5. As an admin, I want to import a new CSV file via a modal, so that I can update the author database when SINTA publishes new data.
6. As an admin, I want the import to replace all existing data, so that the database exactly matches the latest CSV.
7. As an admin, I want to see when the last import happened and how many rows were imported, so that I can verify the data is current.
8. As a user, I want to access the SINTA Authors page from the main navigation, so that I can find it easily.

## Implementation Decisions

### Database Schema
- New table `sinta_authors`: `id` (serial PK), `name` (text, not null), `department` (text, not null), `sinta_id` (integer, unique, not null), `created_at`, `updated_at`
- New table `sinta_imports`: `id` (serial PK), `imported_at` (timestamp, default now), `row_count` (integer), `status` (enum: 'success' | 'error'), `error_message` (text, nullable)
- Indexes: unique on `sinta_id`, index on `department`
- Relations defined for both tables

### Server Functions (TanStack Start)
- `listSintaAuthorsFn` — GET, paginated, supports search (name ILIKE), department filter, sorting
- `importSintaAuthorsFn` — POST, accepts File, parses with papaparse, truncates `sinta_authors`, bulk inserts, records import log
- `getLastImportFn` — GET, returns latest `sinta_imports` record
- All functions use `authMiddleware` for authentication

### Route Page (`/sinta-authors`)
- Loader fetches initial page (page 1, default page size) + last import metadata
- Component manages search, filter, sort, pagination via `useSearch` (TanStack Router)
- Table displays: Name, Department, SINTA ID
- "Import CSV" button opens modal
- Shows import metadata: "Last imported: X rows at Y time"

### Import Modal
- Uses shared `DialogShell` component
- File input with `accept=".csv"`
- No preview (per user decision)
- Confirm button triggers `importSintaAuthorsFn`
- Success/error toast via existing toast system

### Navigation
- Add to `NAV_ITEMS` in `app-shell.tsx`: `{ to: '/sinta-authors', label: 'SINTA Authors', icon: Users }`

### Dependencies
- Add `papaparse` and `@types/papaparse` to package.json

### CSV Parsing
- Uses `papaparse` for robust handling of quoted fields, commas in names
- Expected columns: `name`, `department`, `sinta_id` (header row required)
- No row validation beyond parsing (per user decision — invalid rows will cause DB errors)

### Import Strategy
- Truncate `sinta_authors` table, then bulk insert all parsed rows
- Single transaction for atomicity
- Record import log in `sinta_imports` with row count and status

## Testing Decisions

### Unit Tests
- `listSintaAuthorsFn` — test pagination, search, filter, sort parameters
- `importSintaAuthorsFn` — test CSV parsing, truncate+insert, import log creation
- `getLastImportFn` — test returns latest import record
- CSV parsing utility — test various CSV formats (quoted fields, commas, empty lines)

### Integration Tests
- Route loader — test initial data load
- Page component — test search, filter, sort, pagination interactions
- Import modal — test file selection, submission, success/error handling

### Prior Art
- Follow patterns from `src/server/feeds.ts` (server functions with authMiddleware)
- Follow patterns from `src/routes/history.tsx` (paginated table with search/filter)
- Follow patterns from `src/components/feeds/add-feed-dialog.tsx` (DialogShell modal with form submission)
- Follow patterns from `src/components/history/fetch-run-table.tsx` (paginated data table)

## Out of Scope

- CSV preview before import (user declined)
- CSV template download (user declined)
- Row-level validation with error reporting (user declined — DB constraints will catch issues)
- Incremental/upsert import (user chose full replace)
- Export to CSV (not requested)
- Multiple import batches tracked per-row (only aggregate import log)
- Authentication/authorization beyond existing authMiddleware

## Further Notes

- The existing CSV at `public/sinta_authors_487.csv` has 487 rows and includes quoted names like `"IR. FIDELIS KLAU, M.SI"` — papaparse handles this correctly.
- Page size should match existing conventions (e.g., `FETCH_RUNS_PAGE_SIZE` from `lib/page-sizes.ts`).
- The import is fast enough for 487 rows that no progress indicator is needed.
- After implementation, run `pnpm db:generate` and `pnpm db:migrate` to create tables.
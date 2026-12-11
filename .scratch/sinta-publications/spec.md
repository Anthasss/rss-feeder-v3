# Feature Spec: SINTA Author Publications & CSV Import

## Problem Statement

Users managing SINTA author records currently cannot view or import academic publications associated with each author. When inspecting authors in the SINTA authors page, there is no way to view an author's scholarly works, citations, venues, or publication links, nor is there a mechanism to bulk-import publication data while ensuring publications are strictly linked to authors already recorded in the system database.

## Solution

Extend the SINTA Authors feature by adding:
1. A database schema for storing SINTA publications with a foreign key referencing existing SINTA author records.
2. An import mechanism for publication CSV datasets that filters out publication entries without a corresponding author record in the database and imports matched records in batched chunks.
3. A toolbar button labeled **"Import Publications"** placed next to the renamed **"Import Authors"** button.
4. An interactive drawer (**Shadcn Sheet**) that slides out from the right when an author's row is clicked in the SINTA Authors table, displaying the author's publications as interactive cards that open external links in new browser tabs.

---

## User Stories

1. As a research workspace administrator, I want to view an author's list of publications when I click on their row in the SINTA Authors table, so that I can easily review their scholarly background.
2. As a research workspace administrator, I want to import a CSV file of SINTA publications, so that publication records are populated in the database.
3. As a research workspace administrator, I want publication CSV imports to automatically reject publication records that do not match an existing author in the authors database table, so that orphan publication data is never created.
4. As a research workspace administrator, I want the import process to handle large publication CSV datasets (~50,000 rows) smoothly without timing out serverless execution, so that imports complete reliably.
5. As a research workspace administrator, I want existing publication records to be truncated and replaced when a new publication CSV is imported, so that the publications database reflects the latest import dataset.
6. As a research workspace administrator, I want the toolbar to have distinct **"Import Authors"** and **"Import Publications"** buttons, so that I can clearly distinguish between the two import workflows.
7. As a research workspace administrator, I want to see an author's publications presented inside a side drawer (Sheet) as individual cards containing title, year, venue, quartile badge, citation count, and link, so that the publication information is readable and structured.
8. As a research workspace administrator, I want clicking a publication card to open its target URL in a new browser tab (`target="_blank"`), so that I can view the original article or scholar entry without losing my place in the application.
9. As a research workspace administrator, I want to easily close the publications drawer via an overlay backdrop click or close button, so that I can quickly return to browsing the authors list.
10. As a research workspace administrator, I want an empty state message within the publications drawer when an author has no associated publication records, so that I know no data was found for that author.

---

## Implementation Decisions

### 1. Database Schema (`src/db/schema.ts`)
- **Table `sinta_publications`**:
  - `id`: `serial().primaryKey()`
  - `authorId`: `integer('author_id').notNull().references(() => sintaAuthors.id, { onDelete: 'cascade' })`
  - `sintaId`: `integer('sinta_id').notNull()`
  - `authorName`: `text('author_name').notNull()`
  - `department`: `text('department')`
  - `source`: `text('source')`
  - `title`: `text('title').notNull()`
  - `year`: `integer('year')`
  - `venue`: `text('venue')`
  - `cited`: `text('cited')`
  - `quartile`: `text('quartile')`
  - `url`: `text('url')`
  - `meta`: `text('meta')`
  - `page`: `integer('page')`
  - `createdAt`, `updatedAt` timestamps.
- **Table `sinta_publication_imports`**:
  - Audit logging table tracking publication import timestamps, row counts, and status.
- **Indices & Foreign Keys**:
  - Index on `sinta_publications.author_id` for fast query lookup.
  - Foreign key cascade deletion when an author is removed.

### 2. CSV Parsing & Author ID Matching Logic
- CSV Parser (`parseSintaPublicationsCsv`): Reads headers `sinta_id,author,department,source,title,year,venue,cited,quartile,url,meta,page`.
- Matched Foreign Key Lookup:
  - Fetches existing `sinta_authors` map from the database (`sintaId -> id`).
  - Iterates publication rows, parsing data fields.
  - Discards rows where `sinta_id` is not present in the authors database map.
  - Maps matched `sinta_id` to `authorId`.

### 3. Bulk Insert & Serverless Optimization
- `importSintaPublications`:
  - Truncates `sinta_publications`.
  - Inserts valid mapped publications in chunks of 1,000 rows (`db.insert().values(chunk)`).
  - Designed to execute well within Vercel serverless function execution timeout limits (~60s).

### 4. Server API Functions (`src/server/sinta-authors.ts`)
- `listSintaPublicationsFn`: Server function taking `{ authorId, page, pageSize }` and returning paginated publication cards.
- `importSintaPublicationsFn`: Server function receiving CSV `FormData` and processing the bulk import.
- `getLastPublicationImportFn`: Fetches the latest audit log entry for publication imports.

### 5. UI & Component Architecture
- **Shadcn Sheet (`src/components/ui/sheet.tsx`)**: Installed via Shadcn CLI, configured with `@/lib/utils` `cn`.
- **Publications Sheet Component (`src/components/sinta-authors/publications-sheet.tsx`)**:
  - Slide-over drawer displaying author header and list of publication **Cards**.
  - Each publication card presents: Title, Year, Venue, Quartile badge (e.g. Q1, Q2), Citation count, and external link (`target="_blank" rel="noopener noreferrer"`).
- **Import Publications Dialog (`src/components/sinta-authors/import-publications-dialog.tsx`)**:
  - Modal dialog with file input accepting `.csv` files for publication data.
- **SINTA Authors Route (`src/routes/sinta-authors.tsx`)**:
  - Toolbar buttons: **"Import Authors"** and **"Import Publications"**.
  - Table row `onClick` opens `PublicationsSheet` for the clicked author.

---

## Testing Decisions

### Behavioral Focus
- Tests verify end-to-end output contracts and UI responses, avoiding internal implementation detail testing.
- Database tests verify correct filtering out of unmatched author IDs, cascade constraints, and pagination ordering.
- UI tests verify user interactions: clicking an author row triggers sheet display, clicking a card opens the correct external URL in a new tab.

### Tested Modules & Components
1. `sinta-authors-core.test.ts`:
   - Unit tests for CSV parser with missing/unmatched author IDs.
   - Unit tests for chunking and bulk insertion repository operations.
2. `sinta-authors.test.ts`:
   - Integration tests for server functions (`listSintaPublicationsFn`, `importSintaPublicationsFn`).
3. `src/routes/sinta-authors.test.tsx` / `publications-sheet.test.tsx`:
   - React component tests for sheet opening, publication card rendering, external link targeting, and import modal triggering.

---

## Out of Scope

- Editing or manually adding/deleting individual publication records via UI.
- Searching or filtering publications inside the author's publications sheet.
- Exporting publication records to CSV/JSON.

---

## Further Notes

- `GLOSSARY.md` will be updated with the domain term **SINTA Publication**.
- The existing CSV file in `public/sinta_publications_487.csv` (~49.6k rows, 27MB) serves as reference test data for validating matched author imports against `public/sinta_authors_487.csv`.

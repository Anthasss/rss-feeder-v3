# Spec: Streamline Saran Table Columns & Filter Bar

**Status:** ready-for-agent

## Problem Statement

The `/saran` page currently displays seven columns (**Feed**, **Article**, **Persona**, **Masalah**, **Saran**, **Bukti Kutipan**, and **Created**) along with **From**/**To** date filters and a **Sort Order** selector. For reviewing and curating **Saran** records, the **Article** title and **Created** timestamp columns add visual clutter, and the **From**, **To**, and **Sort Order** controls are unnecessary. Users want a cleaner table focused on the **Saran** content itself, ordered with the most useful fields first, while still being able to click through to the source **Article** via **Bukti Kutipan**.

## Solution

Streamline the `/saran` page table to 5 columns in the order **`Saran | Masalah | Bukti Kutipan | Persona | Feed`**, removing the **Article** and **Created** columns. Make **Bukti Kutipan** a clickable external link to the **Article** URL when available, and remove the **From**, **To**, and **Sort Order** controls from the `/saran` filter bar and its export links while keeping rows sorted newest first (`createdAt` descending) and preserving the existing backend APIs and export dataset schema.

## User Stories

1. As a dataset reviewer, I want the `/saran` table to show **Saran**, **Masalah**, **Bukti Kutipan**, **Persona**, and **Feed** in that exact column order, so that I can read the suggestion and its context first without scanning past metadata.
2. As a dataset reviewer, I want the **Article** column removed from the `/saran` table, so that the table has less horizontal clutter.
3. As a dataset reviewer, I want the **Created** column removed from the `/saran` table, so that I am not distracted by timestamps while reviewing **Saran** quality.
4. As a dataset reviewer, I want to click on **Bukti Kutipan** to open the source **Article** URL in a new tab when a URL exists, so that I can verify the quote against the original **Article** without needing a separate **Article** column.
5. As a dataset reviewer, I want **Bukti Kutipan** to render as plain italic text when the **Article** has no URL, so that I am not presented with a broken or dead link.
6. As a dataset reviewer, I want **Saran**, **Masalah**, and **Bukti Kutipan** to continue wrapping naturally across lines, so that full entries remain readable without truncation.
7. As a dataset reviewer, I want the **From**, **To**, and **Sort Order** controls removed from the `/saran` filter bar, so that the filter bar only contains the controls I actually use (search, **Feed**, and **Persona**).
8. As a dataset reviewer, I want `/saran` to continue sorting results newest first by default, so that newly generated **Saran** records appear at the top without needing a sort dropdown.
9. As a dataset reviewer, I want **Clear filters** to appear only when the search query, **Feed** filter, or **Persona** filter differs from defaults, so that the reset button reflects the active filter controls.
10. As a dataset reviewer, I want **Export CSV** and **Export JSONL** on `/saran` to pass only the active `scope=saran` parameters (`query`, `feedId`, `persona`) without `from`, `to`, or `sortOrder`, while keeping the exported dataset schema (`article_url`, `masalah`, `saran`, `bukti_kutipan`, `persona`) unchanged.

## Implementation Decisions

- **Table structure (`/saran` route):**
  - Reduce the table from 7 columns to 5 columns in the exact header and cell order: **Saran**, **Masalah**, **Bukti Kutipan**, **Persona**, **Feed**.
  - Remove the **Article** and **Created** table headers and cells.
  - Move the external link rendering (`target="_blank"`, `rel="noopener noreferrer"`, external-link icon, and hover underline styling) from the removed **Article** cell onto the **Bukti Kutipan** cell when `articleUrl` is present; render plain italic text when `articleUrl` is absent.
- **Filter bar & state (`/saran` route):**
  - Remove `from`, `to`, and `sortOrder` from the UI filter state, filter bar inputs, `hasActiveFilters` check, `Clear filters` reset logic, and **Export CSV** / **Export JSONL** URL query parameters.
  - Retain the searchbar (searching `masalah`, `saran`, `buktiKutipan`), **Feed** dropdown, **Persona** dropdown, and **Clear filters** button.
  - Keep pagination at 25 items per page with newest-first ordering (`createdAt` descending, the server default).
- **Backend & Export API:**
  - Keep the **Saran** listing server module (`listSaran` / `listSaranFn`) and `/api/saran/export` (`scope=saran`) backend parameters (`from`, `to`, `sortOrder`) and default descending sort intact so existing backend contracts and tests remain valid.
  - Keep the CSV and JSONL export payload schema (`article_url`, `masalah`, `saran`, `bukti_kutipan`, `persona`) unchanged.

## Testing Decisions

- **Testing philosophy:** Test external behavior rendered in the DOM and the payloads/URLs passed across the server-function and export-link boundaries, rather than internal component state or CSS class names.
- **Modules to test:**
  - The `/saran` UI route component test suite (existing seam, mocking `listSaranFn`, `listSaranPersonasFn`, and `listFeedsFn`):
    - Verify the 5-column header order (`Saran`, `Masalah`, `Bukti Kutipan`, `Persona`, `Feed`) and absence of `Article` and `Created` headers.
    - Verify **Bukti Kutipan** renders as an external link to `articleUrl` when present and plain text when absent.
    - Verify **From**, **To**, and **Sort Order** inputs are not rendered, and that search, **Feed**, **Persona**, **Clear filters**, and **Export CSV** / **Export JSONL** URLs work with only `scope=saran`, `query`, `feedId`, and `persona`.
- **Prior art:** The existing `/saran` route tests (`SaranPage` with mocked server functions). Backend listing and export core test suites remain untouched and passing.

## Out of Scope

- Removing `from`, `to`, or `sortOrder` support from the backend `listSaran` query or `/api/saran/export` endpoint.
- Changing the CSV/JSONL export columns or format.
- Modifying the **Articles** page or **History** page.

## Further Notes

- Domain terms (**Saran**, **Article**, **Feed**) align with `GLOSSARY.md`. No new glossary terms or ADRs are required.

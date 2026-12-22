# SINTA Publications Browser

## Problem Statement

A SINTA Publication can only be seen one SINTA Author at a time, inside the publications sheet on the SINTA Authors page. There is no way to browse, search, or compare the whole imported corpus (tens of thousands of records), and there is no way to read a publication's Indonesian or English title even though those are stored. Anyone wanting to find a publication has to guess which author owns it, click that author, and scroll the sheet.

## Solution

A dedicated Publications page that lists every SINTA Publication in a paginated table, with a full filter bar (search across all title variants and author name, department, year, sort) and a page-level Title Language toggle (Original / Indonesian / English). When the chosen translation is missing or empty, the original title is shown instead. Every control lives in the URL, so a view can be bookmarked, shared, and restored across reloads. The page is reachable from a new "Publications" entry in the sidebar.

## User Stories

1. As a research workspace administrator, I want to browse all imported SINTA Publications on a single page, so that I can review the corpus without opening each SINTA Author individually.
2. As a research workspace administrator, I want a search box that matches a publication's original, Indonesian, and English titles at once, so that I can find a publication regardless of which title variant I remember.
3. As a research workspace administrator, I want the same search box to match the author name, so that I can locate a person's publications without knowing the exact title.
4. As a research workspace administrator, I want to filter by department, so that I can focus on publications from one unit.
5. As a research workspace administrator, I want the department filter to list every department present in the publication data, so that no department is hidden just because it is not on the current page.
6. As a research workspace administrator, I want to filter by year, so that I can inspect a specific period.
7. As a research workspace administrator, I want the year filter to offer only years that actually occur in the data, so that I never pick a year that returns nothing.
8. As a research workspace administrator, I want to sort by author, year, or department in ascending or descending order, so that I can scan the list in the order that suits my question.
9. As a research workspace administrator, I want a toggle that switches every visible title between Original, Indonesian, and English, so that I can read titles in the language I prefer.
10. As a research workspace administrator, I want a publication with no Indonesian or English title to keep showing its original title when I select that language, so that rows never go blank or show a placeholder.
11. As a research workspace administrator, I want the title toggle to be instantaneous, without a loading spinner or refetch, so that switching languages feels like changing a view and not querying again.
12. As a research workspace administrator, I want to page through results, so that I can reach records beyond the first page without loading the entire corpus.
13. As a research workspace administrator, I want the page, filters, sort, and title language to be encoded in the URL, so that reloading keeps my view and I can send the link to a colleague.
14. As a research workspace administrator, I want an invalid or stale URL (bad year, bad sort, deleted department) to degrade gracefully instead of crashing, so that old links still open something sensible.
15. As a research workspace administrator, I want to see the total number of matching publications in the page header, so that I know how much data my filters select.
16. As a research workspace administrator, I want to clear all filters with one action, so that I can return to the default view quickly.
17. As a research workspace administrator, I want a publication's title to link to its external URL in a new tab when one exists, so that I can open the source without losing my place.
18. As a research workspace administrator, I want each row to show author, department, year, venue, quartile, and citation count, so that I can judge relevance at a glance.
19. As a research workspace administrator, I want a clear empty state when nothing matches, so that I know the filters are too narrow rather than the page being broken.
20. As a research workspace administrator, I want a loading indication while a new page or filter result is being fetched, so that I don't act on stale rows.
21. As a research workspace administrator, I want a "Publications" entry in the sidebar, so that the page is discoverable next to SINTA Authors.
22. As a research workspace administrator, I want the default view to show original titles sorted by author name, so that the first thing I see is a predictable, complete list.
23. As a research workspace administrator, I want the title language choice to be remembered per URL, so that two open tabs can show different languages at the same time.
24. As a developer, I want the title-selection rule to have exactly one implementation shared with the Similarity feature, so that the two views never disagree about which title to display.

## Implementation Decisions

- **New route and navigation**: a standalone Publications route with a sidebar entry "Publications" placed after SINTA Authors. Page header reads "SINTA Publications" and shows the matching count, mirroring the SINTA Authors page.
- **URL as the single source of page state**: the route validates search params for title language (default original), search text, department, year, sort column (default author), sort order (default ascending), and page. The title language is a display preference and never triggers a server request; the row payload already carries all three title columns.
- **Title resolution**: the existing resolution rule (prefer the requested translation, treat null/empty as missing, fall back to the original) moves out of the server-only Similarity core into a browser-safe shared module together with the Title Language type. The Similarity core imports it from there; the Publications page uses the same function. No duplicated logic.
- **Server API**: two new authenticated server functions in the SINTA authors server module: one listing all SINTA Publications with filters, sort, and pagination, and one returning the filter options (distinct departments and distinct years). The existing per-author listing stays untouched.
- **Core listing behavior**: search is case-insensitive and matches original title, Indonesian title, English title, or author name. Department and year are exact matches. Sort is restricted to author, year, and department with a stable tiebreaker so pagination never repeats or skips rows. Citations and quartile are text columns and are not sortable.
- **Repository seam**: the Drizzle publications repository gains methods for the filtered listing with a total count, distinct departments, and distinct years. The in-memory repository used by tests implements the same interface.
- **UI composition**: feature components live under a publications feature folder: a filter bar (search form, department select, year select, sort select, title toggle), a publications table with the pagination footer, and the toggle itself built from the shadcn toggle-group component (installed through the shadcn CLI). A page hook mirrors the SINTA Authors page hook.
- **Pagination**: a new SINTA publications page-size constant (25) in the shared browser-safe page-size module, following the existing per-feature constant convention.
- **Default empty-state and loading behavior**: reuse the conventions of the SINTA Authors table (inline loading text, inline empty text, pagination footer only when more than one page).

## Testing Decisions

- Good tests assert externally observable behavior: what a query returns for given inputs, and what the user sees after an interaction. They do not reach into component state or assert private helpers.
- **Seams** (highest existing seam first):
  1. Core listing over the in-memory publications repository, in the SINTA authors core test suite: filtering by search text across each title variant and author name, department, year, sorting per column and direction, pagination boundaries, and total count. Prior art: the existing author listing tests in the same suite.
  2. Route component test for the Publications page, mocking the server functions: title toggle switches displayed titles and falls back to the original when a translation is absent, search submission updates the listing, pagination requests the next page, empty and loading states render. Prior art: the SINTA Authors route test.
  3. Shared title-resolution helper unit test: original/Indonesian/English selection, null and empty-string fallbacks. Prior art: the Similarity core tests that currently cover this behavior (their assertions move with the function).
- The app shell test is extended for the new sidebar entry.
- No new test seam is introduced: all three are existing seams.

## Out of Scope

- Populating or importing Indonesian/English titles. The CSV import path carries no translation columns today; this page only displays what the database holds.
- Translating titles at runtime or via a model.
- Editing, deleting, or manually adding publication records.
- Sorting by citation count or quartile.
- Exporting publications.
- Changes to the per-author publications sheet beyond sharing the title-resolution helper.

## Further Notes

- Glossary: add **Title Language** as the language variant of a **SINTA Publication** title shown to a reader (original, Indonesian, English), noting that a missing translation falls back to the original.
- Because translations are currently never populated by the app's import path, the Indonesian and English modes will look identical to Original until something fills those columns.
- The generated route tree is regenerated by the dev server or build after the route file is added.

## Status

ready-for-agent

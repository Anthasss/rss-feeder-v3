# UI & GMT+8 Timezone Refinements Specification

## Problem Statement

While using the RSS Feed Collector, four usability and consistency issues slow down daily workflows:

1. Clicking a navigation link in the header gives no loading feedback while the target route's server loader runs, making page transitions feel unresponsive.
2. All displayed timestamps and date-only filter boundaries use UTC instead of the workspace's GMT+8 timezone, requiring mental offset conversion.
3. The Feeds page leads with a full-width "Add Feed" card above the **Feed** list, pushing the primary **Feed** management controls further down the page.
4. Both the Articles and History pages place a separate filter card above the list card, adding vertical clutter instead of keeping filters compact and inline with the list header.

## Solution

Refine the application shell, timezone handling, and page layouts across Dashboard, Feeds, Articles, and History:

1. Show a loading spinner on the pending navigation link and a centered loading spinner in the main content area (replacing outgoing page content) until the target route finishes loading.
2. Standardize timestamp display across all four pages to a fixed `GMT+8` (`+08:00`) format (`YYYY-MM-DD HH:mm GMT+8`) and interpret `YYYY-MM-DD` `From` / `To` date filter boundaries in `GMT+8` (`00:00:00+08:00` to `23:59:59.999+08:00`).
3. Move the "Add Feed" form on the Feeds page into a modal dialog opened from an "Add Feed" button in the `Configured Feeds` header.
4. Remove the standalone filter cards on the Articles and History pages and place compact, wrapping inline filter controls in each list card's header alongside the title (`Articles` / `Fetch Runs`).

## User Stories

1. As a workspace user, I want to see a spinning indicator on the navigation link I clicked while the destination page is loading, so that I know my click was registered.
2. As a workspace user, I want the main content area to display a centered spinner while a route transition is pending, so that I have clear feedback until the new page's data is ready.
3. As a workspace user, I want all timestamps on Dashboard, Feeds, Articles (list, detail drawer), and History to be formatted in `GMT+8`, so that I can read times directly in my local timezone without converting from UTC.
4. As a workspace user, I want `From` and `To` date-only filters on Articles and History to match `GMT+8` calendar days, so that filtering by a date matches the `GMT+8` timestamps shown in the list.
5. As a workspace user, I want the Feeds page to show the `Configured Feeds` list immediately without a permanent "Add Feed" form card above it, so that the page stays clean and focused.
6. As a workspace user, I want an "Add Feed" button in the `Configured Feeds` header that opens a modal dialog for entering a **Feed** URL, optional title, and optional description, so that I can still add **Feeds** quickly from anywhere on the page.
7. As a workspace user, I want the "Add Feed" modal to reset and close automatically after a **Feed** is successfully added, and to remain open with inline validation/server errors if submission fails, so that I can fix mistakes without losing input.
8. As a workspace user, I want the Articles page filters (keyword search, **Feed** selector, `From` date, `To` date, `Sort By`, `Sort Order`, and conditional `Clear filters`) to live inline in the `Articles` list card header, so that the page is cleaner and more compact.
9. As a workspace user, I want the History page filters (**Feed** selector, status selector, `From` date, `To` date, and conditional `Clear filters`) to live inline in the `Fetch Runs` list card header, so that the page is cleaner and more compact.
10. As a workspace user, I want the inline filter controls on Articles and History to wrap gracefully on narrower viewports without overflowing horizontally, so that filtering remains usable on both desktop and mobile screens.

## Implementation Decisions

- **Navigation Loading Feedback**: The application shell subscribes to the router's pending navigation state. When a route transition is in progress, the matching desktop/mobile navigation link swaps its icon for a spinner and indicates a pending state, while the main content container renders a centered loading spinner instead of the outgoing route's children until navigation settles.
- **Shared GMT+8 Timezone Formatting & Date Boundaries**:
  - A shared client-side timestamp formatter converts `Date` or ISO date strings into a fixed `+08:00` offset (`YYYY-MM-DD HH:mm GMT+8`), replacing the separate per-route UTC formatters on Dashboard, Feeds, Articles, and History.
  - A shared server-side date-boundary helper parses `YYYY-MM-DD` date-only strings for `from` and `to` filters as `GMT+8` day boundaries (`T00:00:00.000+08:00` for `from`, `T23:59:59.999+08:00` for `to`), while preserving full ISO-8601 timestamps with explicit offsets when passed directly.
- **Add Feed Modal**: The Feeds page removes the top-level "Add Feed" card and places an "Add Feed" trigger button in the `Configured Feeds` card header next to `Fetch All Active Feeds`. Clicking it opens a modal dialog styled consistently with the existing `Edit Feed` and `Delete Feed` dialogs, supporting Escape/backdrop dismissal when not submitting and resetting form state on close or successful creation.
- **Inline List Header Filters**: Both the Articles and History pages remove their standalone top filter cards and place compact, wrapping filter toolbars inside the list card header alongside the card title and item count. Controls use accessible labels and compact sizing, with `Clear filters` appearing inline whenever any filter differs from its default.

## Testing Decisions

- **Testing Philosophy**: Tests verify observable user-facing behavior (rendered text, ARIA roles/labels, dialog open/close/submit flows, router pending state rendering, and server query filtering results) rather than internal component state or CSS class names.
- **Primary Test Seams**:
  - **Application Shell**: Render the shell with mocked router state (idle vs pending transition to a target path) to verify navigation button spinner feedback and the centered main-area spinner.
  - **UI Route Pages**: Render `DashboardPage`, `FeedsPage`, `ArticlesPage`, and `HistoryPage` with initial loader props and mocked server functions to verify `GMT+8` timestamp formatting, the `Add Feed` modal lifecycle, and inline filter interactions.
  - **Server Query Cores**: Exercise `listArticles` and `listFetchRuns` through their existing in-memory repository seams to verify `YYYY-MM-DD` `from`/`to` boundary filtering in `GMT+8`.
- **Prior Art**: Existing Vitest + Testing Library suites for the application shell, route pages, and server query cores.

## Out of Scope

- Per-user configurable timezone preferences or browser-local timezone auto-detection (the workspace is fixed to `GMT+8`).
- Changes to the database schema, RSS/Atom parsing, deduplication logic, or daily Cron schedule (`0 0 * * *` UTC).
- URL query-string synchronization for Articles or History filters.

## Further Notes

- No external issue tracker is configured in this repository; this specification is stored locally at `docs/SPEC-UI-TIMEZONE-REFINEMENTS.md`.

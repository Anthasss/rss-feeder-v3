# Dashboard Viewport Lock & Bulk Fetch Progress Toast Specification

## Problem Statement

On the **Dashboard**, the **Quick-Fetch Feeds** and **Recent Fetch Runs** cards expand vertically to fit all **Feeds** and **Fetch Runs**, causing the entire page to scroll when there are many entries. Additionally, triggering **Fetch All Active Feeds** inserts an inline **Bulk Fetch Progress** section above the two-column grid, pushing the cards further down the page.

## Solution

1. Lock the **Dashboard** to the viewport height on desktop (`lg:` and up) so the page itself does not scroll, while stretching **Quick-Fetch Feeds** and **Recent Fetch Runs** equally to fill the remaining vertical space with pinned headers and independently scrollable list bodies. Preserve normal page scrolling on `< lg` viewports and on all other routes (**Feeds**, **Articles**, **History**).
2. Move **Bulk Fetch Progress** out of the **Dashboard** page flow into a floating bottom-right toast styled like the **Saran** batch progress toast, with **Minimize / Expand** and **Dismiss** controls and a capped scrollable list of per-**Feed** progress.
3. Coordinate **Bulk Fetch Progress** and the **Saran** batch progress toast in a shared bottom-right stack so they stack vertically without overlapping when both are active on the **Dashboard**.

## User Stories

1. As a workspace user on a desktop screen, I want the **Dashboard** page itself not to scroll, so that the page header, metric cards, and card headers always remain in view.
2. As a workspace user, I want the **Quick-Fetch Feeds** card list to scroll independently inside its card, so that I can browse and trigger **Fetch Now** on any **Feed** without scrolling the whole page.
3. As a workspace user, I want the **Recent Fetch Runs** card list to scroll independently inside its card, so that I can inspect recent **Fetch Runs** without scrolling the whole page.
4. As a workspace user, I want the **Quick-Fetch Feeds** and **Recent Fetch Runs** card headers (titles, descriptions, and navigation links) to stay pinned while their lists scroll, so that I always have context and quick links to **Manage Feeds** and **View History**.
5. As a workspace user, I want **Quick-Fetch Feeds** and **Recent Fetch Runs** to stretch to equal height on desktop regardless of how few items each contains, so that the **Dashboard** layout stays balanced.
6. As a workspace user on a mobile or narrow screen (`< lg`), I want the **Dashboard** to keep normal vertical page scrolling, so that stacked cards are never crushed into an unusable height.
7. As a workspace user, I want triggering **Fetch All Active Feeds** to display **Bulk Fetch Progress** as a floating bottom-right toast instead of an inline banner, so that the two main cards are never squeezed or pushed down.
8. As a workspace user, I want to minimize the **Bulk Fetch Progress** toast to a compact summary (`Fetch: X / Y`) and expand it again, so that I can keep it out of the way while monitoring progress.
9. As a workspace user, I want to dismiss the **Bulk Fetch Progress** toast once fetching completes (while keeping **Dismiss** hidden or disabled during active fetching), so that I can clear it when I am done reviewing results.
10. As a workspace user, I want the expanded **Bulk Fetch Progress** toast to scroll its per-**Feed** list internally when many **Feeds** are being fetched, so that the toast stays compact.
11. As a workspace user, I want the **Bulk Fetch Progress** toast and the **Saran** batch progress toast to stack cleanly in the bottom-right corner if both are active at the same time, so that neither toast covers the other.

## Implementation Decisions

- **Route-Scoped Desktop Viewport Lock**: The application shell applies viewport-height locking (`overflow-hidden`) on `lg:` and above only when rendering the **Dashboard** route, leaving **Feeds**, **Articles**, **History**, and `< lg` viewports with standard scrolling.
- **Scrollable Card Structure**: On `lg:` and above, the **Dashboard** root container uses a flex-column layout filling the available main height, with the two-column grid taking `flex-1 min-h-0`. Both **Quick-Fetch Feeds** and **Recent Fetch Runs** cards use `flex flex-col min-h-0` with pinned `CardHeader` elements and `CardContent` containers set to `flex-1 min-h-0 overflow-y-auto`.
- **Floating Bulk Fetch Progress Toast**: Extract **Bulk Fetch Progress** into a dedicated toast component matching the **Saran** batch progress toast's compact card styling (`24rem` max width when expanded, auto width when minimized, `Minimize2` / `Maximize2` toggle showing `Fetch: X / Y`, `Dismiss` button when idle, and a `max-h-56 overflow-y-auto` list for per-**Feed** statuses).
- **Shared Bottom-Right Toast Stack**: The application shell hosts a shared `fixed bottom-4 right-4 z-40 flex flex-col items-end gap-2` container (or portal target) so the **Dashboard**'s **Bulk Fetch Progress** toast and the global **Saran** batch progress toast stack vertically without overlapping.

## Testing Decisions

- **Dashboard Page Seam**: Test via the **Dashboard** page component tests using mocked server functions (`getDashboardDataFn`, `collectFeedFn`). Verify desktop viewport-lock / scrollable card structure, and verify **Bulk Fetch Progress** toast appearance, per-**Feed** progress updates, **Minimize / Expand** toggling (`Fetch: X / Y`), and **Dismiss** behavior.
- **Application Shell Seam**: Test via the application shell component tests with mocked router state and `SaranBatchProvider`. Verify route-conditional viewport locking (`/` vs. other routes) and simultaneous vertical stacking of **Bulk Fetch Progress** and the **Saran** batch progress toast in the bottom-right stack.

## Out of Scope

- Making **Bulk Fetch Progress** persist globally across route navigation (it remains scoped to the **Dashboard**).
- Changing pagination, limits, or data-fetching behavior for **Feeds** or **Recent Fetch Runs**.
- Modifying layouts on **Feeds**, **Articles**, or **History**.

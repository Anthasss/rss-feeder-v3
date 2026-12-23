# Spec: Page titles in the top bar, actions relocated to their destinations

## Problem Statement

Every page repeats its own header block inside the content area: a large title, a description, and a row of counts and buttons. The top bar, meanwhile, has empty space on the left. This wastes vertical room, shows the same page identity twice once the top bar gets a title, and separates actions from the thing they act on. Counts like "26 Saran recorded" sit far from the search that changes them, and while a page is loading the table still shows stale rows instead of saying it is busy.

## Solution

The top bar shows the current page title. Content headers disappear. Counts become a small primary-colored numeric badge immediately left of each search field, with a hover tooltip spelling out what the number means. Actions move next to what they affect: Dashboard batch buttons onto their summary cards, run-browser Refresh into the sidebar next to the history/metadata toggle, and the Articles batch button is simply removed. While a table is loading, it is replaced by a spinner.

## User Stories

1. As a reader, I want the current page title in the top bar, so that I always know where I am without a second header taking up content space.
2. As a reader, I want the top-bar title to match the page actually rendered, so that it never claims a destination the content isn't showing yet.
3. As a reader, I want exactly one level-one heading per page, so that screen-reader navigation stays unambiguous.
4. As a reader on a narrow screen, I want a long title to truncate instead of pushing the theme and Logout controls off the bar.
5. As a reader, I want the Feeds page to start directly with the feed list, so that an empty header with no actions doesn't waste space.
6. As a reader, I want no page to show its title twice, so that the top bar is the single source of page identity.
7. As an operator, I want the Fetch All Active Feeds control on the Total Feeds card, so that the action sits with the number it changes.
8. As an operator, I want that control disabled when there are no active Feeds, so that I can't start a pointless fetch.
9. As an operator, I want the control to show a spinning icon while fetching, so that I know the fetch is running.
10. As an operator, I want the Generate Saran control on the Generated Saran Collected card, so that batch generation sits next to its result count.
11. As an operator, I want both dashboard controls to stay icon-only with accessible labels and hover tooltips, so that the summary cards remain readable.
12. As a reader, I want the total count as a numeric badge left of each search field, so that I can see how many records exist without reading a sentence.
13. As a reader, I want the badge to show only the number, so that the filter row stays compact.
14. As a reader, I want hovering the badge to explain what it counts (Articles matched, Fetch Runs recorded, Publications, Authors, Saran recorded), so that the bare number is never ambiguous.
15. As a reader, I want the badge count to reflect the current filtered total from the server, not the rows on this page, so that the number is trustworthy.
16. As a reader, I want the badge on the Articles, Feed History, SINTA Publications, SINTA Authors, and Saran pages, so that the pattern is consistent everywhere it used to appear as text.
17. As a reader, I want the Saran badge placed after the Generated/Manual scope switch but before the search field, so that it reads in context.
18. As a reader, I want a loading table replaced by a spinner, so that I never mistake stale rows for fresh results.
19. As a reader, I want the spinner to be announced as a status for assistive technology, so that loading is not silent.
20. As a reader, I want pagination hidden while loading, so that I can't page through a table that is being replaced.
21. As a reader, I want empty states to remain distinct from loading states, so that "no results" is never shown as a spinner.
22. As a reader browsing Topic Runs or Similarity Analysis, I want the Refresh control next to the history/metadata toggle in the sidebar, so that refresh lives with the run list it refreshes.
23. As a reader, I want Refresh disabled when the current run cannot be refreshed, so that the control reflects what is possible.
24. As a reader, I want the Refresh icon to spin while a run is loading, so that I get feedback without a separate "Loading..." label in the content area.
25. As a reader, I want the main content column of the run browser to start with the run detail, so that the removed header gives the content more room.
26. As a reader on the Articles page, I want the batch Generate Saran button gone, since I never used it there, so that the page has one fewer irrelevant control.
27. As a reader, I want the description sentences removed everywhere, so that the interface only shows information I still need.
28. As a maintainer, I want the shared page-header module and its wrappers retired, so that there is one owner of page identity instead of several.

## Implementation Decisions

- **Top bar owns page identity.** The App Shell holds a static pathname-to-title mapping resolved by longest matching prefix, so a nested or similarly named path can never resolve to the wrong title. The title uses the resolved pathname when available and the pending pathname otherwise. Unknown paths render no title.
- **One heading.** The title is a single truncating level-one heading styled small and semibold to fit the compact bar. The existing right-hand theme toggle and Logout are unchanged.
- **Header modules retired.** The shared Page Header module, the Articles header wrapper, the Saran header wrapper, and the Dashboard header-actions module are deleted. The Feeds page header is removed outright. The run-browser layout keeps only its two-column structure: main content and sidebar. The run-browser title and description props disappear.
- **Descriptions are deleted, not relocated.** No description string survives anywhere.
- **Dashboard actions move into the summary cards.** The summary-cards module gains the fetch and generation callbacks plus their loading/active-feed inputs. Both controls are icon-only buttons positioned at the top-right of their respective cards, preserving today's disabled conditions, spinning icons, accessible names, and hover tooltips.
- **A shared count badge.** A small shared component renders a primary Badge containing only the number, wrapped in the existing Tooltip. It takes a count and an explanatory label. It provides its own tooltip provider so it works outside the sidebar shell.
- **Filter bars accept a total.** Each of the five filter bars (Articles, Fetch Run history, SINTA Publications, SINTA Authors, Saran) gains a `totalCount` input and renders the badge immediately before its search field. Counts are the server-reported totals already held by each page.
- **Tables own their loading state.** Each table/list module returns a centered spinner when loading, instead of rows and pagination. The spinner carries a status role and screen-reader-only loading text. A small shared spinner module avoids five copies. Empty states are unchanged for non-loading renders.
- **Refresh moves to the sidebar.** Both run-browser sidebars gain refreshable, loading, and refresh-callback inputs and render an icon button beside the history/metadata toggle: spinner icon while loading, disabled when not refreshable, labeled and tooltipped.
- **No new dependencies.** The work reuses the existing Badge, Button, Tooltip, and Loader2 pieces.
- **No data-layer changes.** No server function, query, or schema is touched; counts are values the pages already receive.
- **Batch entry point changes.** The Articles page no longer starts batch Saran generation; the Dashboard card is the entry point.

## Testing Decisions

A good test here renders a component or page through its public interface and asserts what a user can observe: accessible roles, names, visible numbers, disabled states, spinner presence, and that the old header text is gone. It does not assert internal state, prop names beyond what fixtures need, or implementation structure. Tests that merely restate markup are avoided.

Seams, all existing:
1. **App Shell with a mocked router state** (the existing shell suite): assert the top-bar heading follows the mocked pathname, including pending versus resolved.
2. **Route page components with initial loader data** (the existing Dashboard, Articles, Saran, Topic Runs, Similarity suites): assert relocated buttons and counts are reachable and behave, and that removed header text is absent.
3. **Isolated component suites** for the filter bars, summary cards, tables, and sidebars: assert badge number plus tooltip, button disabled/spinning states, spinner replacing rows, and refresh beside the history toggle.

Modules tested: App Shell, Dashboard Summary Cards, the five filter bars, the five table/list modules, both run-browser sidebars, and the affected route pages.

Prior art: the App Shell suite for router-state mocking, the Saran and Topic Runs route suites for data-driven page rendering, the Dashboard Summary Cards suite for card-scoped queries, and the Fetch Run filter-bar suite for filter interactions.

Tests retired or retargeted:
- The Articles header wrapper suite is deleted with its subject.
- Three Articles batch tests depend on the removed header button; they are retargeted to the Dashboard where the button now lives, or deleted if they cannot express the same behavior there.
- Count-text assertions in the Saran and other route suites become badge assertions.
- Filter-bar and summary-card suites gain the new required inputs.

## Out of Scope

- Redesigning the top bar beyond the title (no sidebar trigger, breadcrumbs, or responsive menu changes).
- Moving descriptions somewhere else; they are simply deleted.
- Any change to authentication, theme switching, or Logout.
- Any change to the feed import, SINTA import dialogs, or bulk fetch progress toasts.
- Reworking filter layouts beyond inserting the badge.
- Server functions, database schema, or query changes.
- The per-Article Generate Saran action in the detail drawer, which stays.

## Further Notes

- No glossary change is warranted: no new domain term is introduced, and "top bar" or "count badge" are interface details, not domain language.
- No ADR is warranted: the decision is reversible and carries no surprising trade-off beyond layout preference.
- The batch Saran behavior still needs coverage somewhere after retargeting; the provider suite is the natural home if the Dashboard cannot reproduce the unmount scenario.

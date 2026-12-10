# Topic Run Viewer Specification

## Problem Statement

The topic-modeling notebook writes every successful execution to Postgres as one **Topic Run** plus its 30 **Topics**, but nothing in the app can read them back. A researcher who wants to see what a saved run produced has to open a SQL client or the notebook file, remember which run id belongs to which experiment, and manually regroup the 30 topic rows by method. There is no page that lists saved runs, no page that shows a run's metadata or hyperparameters, and no way to share a link to a specific run with someone else.

## Solution

Add a read-only **Topic Run** viewer at `/topics`:

- A sidebar lists saved **Topic Runs**, newest first, each as a compact one-line entry (date, **Saran** count, topic count), with a "Load more" control for older runs.
- The main content area shows the selected run: a metadata card (created time, **Saran** count, topic count, top-word count, LLM model, hyperparameters) followed by the run's **Topics** grouped into three stacked method sections - LDA, LDA + GA, Full LLM - each rendered as a compact table with topic index, label, interpretation, keywords, coherence score, and document count.
- The selected run lives in the URL as `?run=<id>`, so a run view is deep-linkable, survives refresh, and works with browser back/forward. When no run is selected, the newest run is auto-selected.
- The page is reachable from a new "Topics" entry in the primary navigation, between Saran and History.

## User Stories

1. As a thesis researcher, I want a "Topics" page in the primary navigation, so that saved **Topic Runs** are discoverable without a SQL client.
2. As a thesis researcher, I want a sidebar listing every saved **Topic Run** newest first, so that the most recent experiment is always at the top.
3. As a thesis researcher, I want each sidebar entry to show the run's creation time, **Saran** count, and topic count, so that I can tell runs apart without opening them.
4. As a thesis researcher, I want the selected run highlighted in the sidebar, so that I always know which run the main area is showing.
5. As a thesis researcher, I want a "Load more" control in the sidebar, so that older runs stay reachable as the list grows.
6. As a thesis researcher, I want the selected run encoded in the URL as `?run=<id>`, so that I can bookmark or share a specific run.
7. As a thesis researcher, I want the URL selection to survive a page refresh, so that reloading keeps me on the same run.
8. As a thesis researcher, I want browser back/forward to move between previously selected runs, so that navigation behaves like normal history.
9. As a thesis researcher, I want the newest run auto-selected when the URL has no `run` parameter, so that the page always opens with content.
10. As a thesis researcher, I want a clear not-found state when the URL points at a run that doesn't exist, so that a stale link fails visibly instead of silently showing a different run.
11. As a thesis researcher, I want a metadata card with created time, **Saran** count, topic count, top-word count, and LLM model, so that I can recognize the experiment settings at a glance.
12. As a thesis researcher, I want the run's hyperparameters shown as a readable key/value grid, so that I can check the LDA and GA settings without opening the notebook.
13. As a thesis researcher, I want unknown hyperparameter keys shown with their raw values, so that future notebook settings still appear without a code change.
14. As a thesis researcher, I want the 30 **Topics** grouped into LDA, LDA + GA, and Full LLM sections in that order, so that methods are compared the same way every time.
15. As a thesis researcher, I want each section's table to show topic index, label, interpretation, keywords, coherence score, and document count, so that everything saved for a **Topic** is visible in one row.
16. As a thesis researcher, I want keywords rendered as badges, so that a topic's vocabulary is scannable.
17. As a thesis researcher, I want the interpretation rendered as plain text with its whitespace preserved, so that the LLM's wording is shown verbatim.
18. As a thesis researcher, I want Full LLM rows to show "—" for coherence and document count, so that missing metrics are honest instead of fake zeros.
19. As a thesis researcher, I want a refresh button that re-fetches the selected run, so that I can see data written by a notebook run while the page is open.
20. As a thesis researcher, I want an empty state when no **Topic Run** has been saved yet, so that the page explains what to do instead of looking broken.
21. As a thesis researcher, I want clicking a sidebar entry to fetch that run's contents, so that browsing runs stays fast even with many runs.
22. As a workspace user, I want the page behind the existing login gate, so that topic data is only visible to authenticated users.
23. As a workspace user, I want the page to follow the existing stone/yellow, square-cornered design system, so that it looks native to the app.
24. As a workspace user, I want the two-column layout to stack on small screens, so that the viewer is usable on a phone.
25. As a developer, I want the list and detail queries behind one testable server core with an in-memory repository in tests, so that ordering, pagination, and grouping can't regress silently.
26. As a developer, I want a route-level test that mocks the server functions, so that URL selection, auto-selection, load more, refresh, and empty states are covered without a database.
27. As a developer, I want no schema changes and no new dependencies, so that this feature is a pure read path over existing data.

## Implementation Decisions

- **Domain vocabulary**: the feature is called **Topic Run** everywhere in the UI, matching `GLOSSARY.md`. Sidebar entries are runs (one notebook execution), not methods.
- **Route**: new `/topics` route file exporting `TopicsPage`, titled "Topic Runs". Add "Topics" to the primary nav between Saran and History. Auth comes from the existing root `beforeLoad` gate.
- **Search param**: the route validates an optional `run` search param as a positive integer. A present value wins over auto-selection; an invalid or non-existent id shows a not-found message in the main area rather than silently redirecting.
- **Server core**: new `topic-runs-core.ts` with `TOPIC_RUNS_PAGE_SIZE = 25`, a `TopicRunsRepository` interface (`listTopicRuns`, `getTopicRun`), a Drizzle implementation, a `TopicRunsValidationError`, and pure functions:
  - `listTopicRuns({ page? }, { repo })` returns `{ items, totalCount, page, pageSize, totalPages }` where items are run summaries (`id`, `createdAt`, `saranCount`, `numTopics`, `nTopWords`, `llmModel`) ordered by `createdAt` descending then `id` descending.
  - `getTopicRun({ runId }, { repo })` returns the run plus its topics, or `null` when the id does not exist.
- **Topic ordering**: topics are grouped by method in the fixed order `lda`, `lda_ga`, `full_llm` and sorted by `topicIndex` ascending within each method, independent of database row order.
- **Server functions**: `listTopicRunsFn` and `getTopicRunFn` in a new `src/server/topic-runs.ts`, both `GET` with `authMiddleware` and validators (page and run id must be positive integers), delegating to the core functions with the Drizzle repository - the same shape as `listFetchRunsFn` in `src/server/history.ts`.
- **Data fetching**: the route loader fetches the first page of runs (and the selected run's detail when `?run=` is present); client-side selection, "Load more", and refresh call the same server functions and update local state, following the existing no-query-cache convention.
- **UI components**: under `src/components/topics/` - a run sidebar, a run metadata card, and a method section/table component. Keep `TopicsPage` in the route file as the coordination owner.
- **Layout**: two-column grid inside the existing page shell (sidebar left, content right), stacking to a single column on small screens. Use existing `Card`, `Badge`, and `Button` primitives; no new shadcn primitive is needed.
- **Rendering**: interpretation is plain text (no markdown renderer exists in the project and none is added); coherence is formatted to three decimals or "—"; document count is an integer or "—"; keywords are `Badge`s.
- **Hyperparameters**: render known keys with humanized labels (`jumlah_topik`, `alpha`, `beta`, `n_top_words`, `n_iter`, `ukuran_populasi`, `probabilitas_crossover`, `probabilitas_mutasi`, `max_generasi`, `patience`) and unknown keys with their raw name; fall back to a `<pre>` of the JSON when the value is not a plain object.
- **Time formatting**: timestamps use the existing GMT+8 date-time helpers in `src/lib/date-time.ts`, consistent with the rest of the UI.
- **No writes**: the feature is read-only - no delete, rename, export, or edit actions, and no live subscription.

## Testing Decisions

A good test asserts externally visible behavior through a public seam, never private implementation details: for the server core, that means calling `listTopicRuns` / `getTopicRun` against an in-memory repository and asserting returned data; for the page, that means rendering `TopicsPage` with mocked server functions and asserting what the user sees and what gets called.

- **Server core seam** (`src/server/topic-runs.test.ts`, prior art `src/server/history.test.ts`): in-memory `TopicRunsRepository` covering newest-first ordering with id tie-break, 25-per-page pagination metadata, empty list, topic grouping/ordering by method and index, `null` for a missing run, and validation errors for `page < 1` / non-integer run ids.
- **Route seam** (`src/routes/-topics.test.tsx`, prior art `src/routes/-history.test.tsx`): mock `@tanstack/react-router`'s `createFileRoute` and the two server functions. Cover: sidebar renders runs with date/**Saran**/topic counts; newest run auto-selected when no `run` param; `?run=` selects that run; clicking an entry fetches and shows it; "Load more" appends the next page; refresh re-fetches the selected run; empty state; not-found run; the three method sections; "—" metrics for `full_llm`; metadata and hyperparameters rendering.
- **No component-level tests** are added unless a component grows logic of its own; presentational pieces stay covered through the route test.

## Out of Scope

- Persisting or displaying notebook cell outputs, images, HTML widgets, or execution errors (not stored in the database).
- Editing, deleting, renaming, or exporting **Topic Runs** or **Topics**.
- Live updates or subscriptions when a new run is saved.
- Searching, filtering, or sorting runs in the sidebar beyond newest-first ordering.
- Comparing two runs side by side, charts, or per-method average coherence summaries.
- Markdown rendering or syntax highlighting of interpretations.
- Database schema changes, notebook changes, or new dependencies.

## Further Notes

- Only successful notebook executions exist in the database - `topic_runs` has no status or error columns - so the viewer never needs to represent failed runs.
- `full_llm` topics have `NULL` coherence and document count by design (`docs/adr/0004-topic-run-persistence.md`); the viewer displays them as "—".
- Average coherence per method remains derivable by grouping `topics.coherence_score`; the viewer displays per-topic values only.
- No glossary update is needed: **Topic Run** and **Topic** are already defined. No ADR is proposed because this is an easily reversible read-only UI addition.

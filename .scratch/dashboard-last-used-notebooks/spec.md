# Spec: Dashboard Last Used Notebooks

**Status:** ready-for-agent

## Problem Statement

As a thesis researcher using the Dashboard, I cannot tell which notebook produced the latest saved **Topic Run** and **Similarity Run** without leaving the Dashboard, opening the Topics and Similarity pages one at a time, and reading the notebook name and URL from each selected run's metadata card. Because a notebook is recorded as free text on each run rather than as a browsable entity, and because the current topic-modeling notebook does not populate `notebook` at all (leaving newer and older **Topic Runs** unnamed), there is no quick way to see which notebook was last used for each analysis or to jump straight to the run it produced.

## Solution

Add a **Last Used Notebooks** section to the Dashboard showing two fixed slots — one for **Topics** and one for **Similarity** — derived from the newest **Topic Run** and newest **Similarity Run** in each table. Each populated slot shows the source label, the notebook name (falling back to `Topic Run #<id>` or `Similarity Run #<id>` when unrecorded), the run's creation time in GMT+8, a link to the recorded notebook URL (or `No URL`), and a link to the corresponding run viewer (`/topics?run=<id>` or `/similarity?run=<id>`). When a source has no runs, its slot shows a muted "No Topic Runs yet." or "No Similarity Runs yet." line. On desktop the section sits in a narrower right-hand column beside the Quick-Fetch Feeds card, with both columns scrolling independently inside the existing viewport-locked shell; on small screens it stacks below the Quick-Fetch Feeds card.

## User Stories

1. As a thesis researcher, I want a **Last Used Notebooks** section on the Dashboard, so that I can see which notebook produced the latest saved results without navigating away.
2. As a thesis researcher, I want one slot for **Topics** and one for **Similarity**, so that the two analysis workflows are distinguishable at a glance.
3. As a thesis researcher, I want the Topics slot to reflect the newest **Topic Run** by creation time, so that it answers "what was last used" consistently with the Topics page's default selection.
4. As a thesis researcher, I want the Similarity slot to reflect the newest **Similarity Run** by creation time, so that it answers "what was last used" consistently with the Similarity page's default selection.
5. As a thesis researcher, I want runs ordered by creation time with run id as a tie-break, so that two runs created at the same instant resolve deterministically.
6. As a thesis researcher, I want the recorded notebook name shown as the slot heading, so that I can recognize the notebook file immediately.
7. As a thesis researcher, I want the run-id fallback (`Topic Run #<id>` or `Similarity Run #<id>`) when the notebook name is empty, so that a **Topic Run** written by a notebook that does not record its name still has a meaningful heading.
8. As a thesis researcher, I want the fallback to use the newest run even when an older run has a recorded notebook name, so that the section never silently skips a newer result.
9. As a thesis researcher, I want the run's creation time shown in GMT+8, so that timestamps match the rest of the application.
10. As a thesis researcher, I want the recorded external notebook URL shown as a link that opens in a new tab, so that I can open the notebook itself directly.
11. As a thesis researcher, I want `No URL` shown when no notebook URL was recorded, so that a missing link is explicit rather than blank.
12. As a thesis researcher, I want the slot to link to `/topics?run=<id>` or `/similarity?run=<id>`, so that I can open the exact run behind that notebook in one click.
13. As a thesis researcher, I want the two slots always rendered even when one source has no runs, so that the card layout stays stable.
14. As a thesis researcher, I want a muted "No Topic Runs yet." or "No Similarity Runs yet." message in an empty slot, so that I know which workflow has not produced data.
15. As a thesis researcher, I want the empty slot to have no run link, so that I am not sent to a broken destination.
16. As a workspace user, I want the section to read from the same authenticated dashboard loader as the existing summary cards, so that it works behind the existing login gate with no extra request.
17. As a workspace user, I want the section to refresh whenever the Dashboard data refreshes (for example after a bulk **Fetch Run** action), so that newly saved runs appear without a manual reload.
18. As a workspace user, I want the section to follow the existing stone/yellow, square-cornered design system and existing card primitives, so that it looks native to the app.
19. As a workspace user, I want the Quick-Fetch Feeds card to keep the wider left column on desktop and the notebook section in a narrower right column, so that the primary feed workload stays prominent.
20. As a workspace user, I want both desktop columns to scroll independently, so that neither long feed lists nor long notebook names break the viewport-locked desktop shell.
21. As a mobile user, I want the notebook section to stack below the Quick-Fetch Feeds card, so that both sections remain readable on a narrow screen.
22. As a thesis researcher, I want the section to be read-only, so that browsing the Dashboard cannot mutate **Topic Runs**, **Similarity Runs**, or notebooks.
23. As a developer, I want the newest-run notebook values to come from narrow queries that select only the needed columns, so that unrelated run metadata is not fetched onto the Dashboard.
24. As a developer, I want the notebook queries to reuse the existing `created_at` indexes on both run tables, so that the extra reads stay cheap as run history grows.
25. As a developer, I want **Notebook** and **Similarity Run** defined in `GLOSSARY.md`, so that UI copy and code use canonical domain terms.
26. As a developer, I want no schema changes, no migrations, and no new dependencies, so that this is a reversible addition over existing data.
27. As a developer, I want no changes to the run-viewer summary payloads (which intentionally omit notebook fields), so that existing viewer tests and contracts stay intact.
28. As a developer, I want the new section covered by the existing server-core and route-level test seams, so that ordering and empty-state behavior cannot regress silently.

## Implementation Decisions

- **Domain model**: "Notebook" is the named notebook file and URL recorded as attributes on a **Topic Run** or **Similarity Run** by the external notebook that produced that run; it is not a stored entity with an ID and there is no "last used" tracking separate from run history. Add **Notebook** and **Similarity Run** definitions to `GLOSSARY.md`, keeping **Topic Run** and ADR 0004 ("One Topic Run per Notebook Execution") unchanged. The UI heading is "Last Used Notebooks" and code uses `lastUsedNotebooks` terminology.
- **Data contract**: extend the dashboard payload with a fixed two-key object (the sources are a fixed pair, so no generic array iteration). Prototype-derived type shape:

```ts
interface LatestRunNotebook {
  id: number
  notebook: string
  notebookUrl: string
  createdAt: Date
}
interface LastUsedNotebooks {
  topic: LatestRunNotebook | null
  similarity: LatestRunNotebook | null
}
```

- **Server core**: add two repository methods for the newest **Topic Run** and newest **Similarity Run**, each selecting only `id`, `notebook`, `notebookUrl`, and `createdAt`, ordered by `createdAt` descending then `id` descending, limited to one row. Assemble `lastUsedNotebooks` inside the existing parallel data-assembly function so the Dashboard loader remains one server round-trip. Only the repository implementation and its in-memory test fake change; no schema or migration changes.
- **UI composition**: extract the section into a dedicated dashboard component composed by the Dashboard route (keeping the route as a layout composer). Reuse the existing shared notebook-URL link component (which already renders `No URL` for an empty URL), the existing GMT+8 date-time helper, and the existing shadcn card primitives. Render the run's creation time and source label alongside the notebook name heading; make the entry link to the run viewer with `?run=<id>` and the external notebook URL link separate and open in a new tab.
- **Layout**: wrap the Quick-Fetch Feeds card and the new notebook card in a two-column desktop grid with the feed card in the wider left column (`minmax(0, 1fr)`) and the notebook card in a ~320px right column; both cards get `min-h-0` with internally scrollable content to preserve the route's `lg:h-svh lg:overflow-hidden` viewport lock. On smaller screens the grid collapses to one column with the notebook card below the feed card.
- **Fallback rules**: an empty `notebook` string falls back to `Topic Run #<id>` / `Similarity Run #<id>` (matching the existing **Topic Run** metadata card); an empty `notebookUrl` renders `No URL`; a source with no runs shows a muted "No Topic Runs yet." / "No Similarity Runs yet." line with no link.
- **Terminology conflict resolved**: "last used" in this feature means "the notebook recorded on the newest run of each source", not a notebook the user last opened or viewed. No client-side `localStorage`, cookie, or new database column is introduced.

## Testing Decisions

A good test asserts externally visible behavior through a public seam — what data the dashboard assembly returns for a given set of runs, and what the user sees and can click on the rendered Dashboard — never private implementation details or internal query construction.

- **Server-core seam (existing)**: extend the in-memory-repository `getDashboardData` test to cover newest-run selection by `createdAt` with `id` tie-break for both sources, empty `notebook` and `notebookUrl` values, and `null` when either run table is empty. Prior art: the existing dashboard core test with its in-memory `DashboardRepository` fake.
- **Route-level UI seam (existing, highest UI point)**: extend the `DashboardPage` test with a `DashboardData` fixture and mocked `getDashboardDataFn` to cover both populated slots (notebook name, fallback run-id heading, GMT+8 timestamp, external URL link and `No URL`, deep link to `?run=<id>`), empty slots, and the two-column desktop structure. Prior art: the existing route test for `DashboardPage`.
- No new test seams, no component-level unit tests for presentational pieces, and no database-dependent integration tests.

## Out of Scope

- Persisting a separate "last used"/"recently opened" notebook in `localStorage`, cookies, or Postgres.
- A notebook entity, notebook registry, deduplication of distinct notebook names, or grouping runs by notebook.
- Changing the notebooks themselves, including making the topic-modeling notebook start writing `notebook`/`notebook_url`.
- Editing, deleting, renaming, exporting, or running notebooks from the Dashboard.
- Changing the **Topic Run** or **Similarity Run** viewer summary payloads, sidebar lists, or metadata cards.
- Live updates or subscriptions when a new **Topic Run** or **Similarity Run** is saved.
- Showing notebook cell outputs, versions, execution errors, or charts on the Dashboard.
- ADR creation (this is a reversible, additive read path; ADR 0004 already covers one run per notebook execution).

## Further Notes

- Real data today: `Pemodelan_Topik_Saran_v2_Basa_DB.ipynb` inserts **Topic Runs** without `notebook`/`notebook_url` (both default to `''`), while `Pemetaan_Author_Topic_v10_qwen.ipynb` writes `NOTEBOOK_NAME` and `NOTEBOOK_URL` into `similarity_runs`. The fallback and `No URL` rules are therefore common cases, not rare edge cases.
- Both `topic_runs` and `similarity_runs` already have `created_at` indexes, and both core modules already use `orderBy(desc(createdAt), desc(id))` for newest-first selection, so the dashboard queries follow the existing convention.
- `docs/SPEC-DASHBOARD-SCROLL-AND-FETCH-TOAST.md` describes an older two-column Quick-Fetch + Recent Fetch Runs layout; it is historical context and does not describe the current single-card layout.
- No ADR is proposed; **Notebook** and **Similarity Run** glossary definitions are the only documentation additions.

## Follow-up: Stale Analysis Notification Bells

### Problem Statement

The Dashboard's **Last Used Notebooks** card shows the newest **Topic Run** and **Similarity Run**, but gives no signal when the underlying **Saran** dataset has grown since the newest **Topic Run**, or when the newest **Similarity Run** was produced from an older **Topic Run** than the current latest one.

### Solution

Each of the two panels gets a status-only notification bell at its top-right when its own condition holds:

- **Topics**: `metrics.saran.generated + metrics.saran.manual > topic.saranCount` (strictly higher; equal shows no bell).
- **Similarity**: `topic !== null && similarity !== null && similarity.topicRunId !== topic.id`.

An empty panel never shows a bell. Both bells are independent and can appear at the same time.

The bell is a small `Bell` icon in the panel's existing foreground color (`text-background`), placed at the top-right with `z-10` above the panel's full-area notebook-URL link overlay. Hovering or keyboard-focusing the bell itself reveals an explanatory tooltip (not hovering the rest of the panel); clicks on the bell are forwarded to that link overlay so they still open the notebook URL. The bell exposes an accessible label (`role="img"` + `aria-label`) with concrete figures:

- Topics: `New Saran since Topic Run #<id>: <current> recorded vs <runSaranCount> used`
- Similarity: `Similarity Run #<id> uses Topic Run #<topicRunId>; latest is Topic Run #<latestId>`

### Data Contract

`LatestRunNotebook` stays the shared base (`id`, `notebook`, `notebookUrl`, `createdAt`); `LatestTopicRunNotebook` adds `saranCount`, and `LatestSimilarityRunNotebook` adds `topicRunId`. Both newest-run queries stay narrow at five columns each (`created_at DESC, id DESC LIMIT 1`, reusing existing `created_at` indexes) inside the single `Promise.all` round-trip. `LastUsedNotebooksCard` receives `saran` from `metrics.saran` and derives both bell conditions; there are no extra payload flags, no schema or migration changes, no new dependencies, and no changes to `GLOSSARY.md` (the bell is a derived UI indicator over existing canonical terms).

### Manual Saran Caveat (deliberate)

"Current saran count" is **all Saran** (`generated + manual`), while `Pemodelan_Topik_Saran_v2_Basa_DB.ipynb` defaults to `INCLUDE_MANUAL = False` and `INNER JOIN generated_saran`, so `topic_runs.saran_count` reflects non-empty **Generated Saran** only. Adding only **Manual Saran** can therefore raise the Topics bell even though re-running the current notebook would produce the same count. This divergence is accepted intentionally; neither the count definition nor the notebook is changed.

### Testing Decision (follow-up)

No new or updated tests for this follow-up, as requested. Existing `DashboardData` fixtures in `src/routes/-index.test.tsx` were updated only with the two new required fields so `pnpm typecheck` remains clean.

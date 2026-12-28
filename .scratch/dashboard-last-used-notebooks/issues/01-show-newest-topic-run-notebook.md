# 01: Show the newest Topic Run's Notebook on the Dashboard

**What to build:** The Dashboard gains a "Last Used Notebooks" card beside the Quick-Fetch Feeds card, with a Topics slot that displays the notebook recorded on the newest **Topic Run** (by creation time, breaking ties by newest id): the notebook name as heading, falling back to `Topic Run #<id>` when unrecorded, the GMT+8 creation time, a link to the recorded external notebook URL or `No URL`, and a link to `/topics?run=<id>` to open that exact run. When no **Topic Run** exists, the slot shows a muted "No Topic Runs yet." line with no link. On desktop the Quick-Fetch Feeds card keeps the wider left column and the notebook card occupies a narrower right column, both scrolling independently inside the viewport-locked shell; on small screens the notebook card stacks below the feed card. The dashboard payload carries the newest **Topic Run**'s notebook fields from a narrow indexed query in the same authenticated loader round-trip, `GLOSSARY.md` defines **Notebook**, and both existing test seams cover the behavior.

**Blocked by:** None (can start immediately)

**Status:** done

- [x] Dashboard data includes the newest **Topic Run**'s id, notebook name, notebook URL, and creation time, ordered by creation time descending with id tie-break, from a narrow query reusing the existing creation-time index; it is `null` when no **Topic Run** exists
- [x] Dashboard loader continues to assemble all data in a single authenticated server round-trip
- [x] Dashboard renders a "Last Used Notebooks" card in a two-column desktop layout beside Quick-Fetch Feeds (feed card wider left, notebook card ~320px right, both independently scrollable) that stacks below the feed card on small screens
- [x] Topics slot shows the notebook name (or `Topic Run #<id>` fallback when empty), GMT+8 creation time, the shared external notebook URL link (or `No URL`), and a link to `/topics?run=<id>`
- [x] Topics slot shows a muted "No Topic Runs yet." line with no link when no **Topic Run** exists
- [x] `GLOSSARY.md` adds **Notebook** without changing **Topic Run** or ADR 0004
- [x] Dashboard core tests with an in-memory repository cover newest **Topic Run** selection, id tie-break, empty notebook/URL, and empty table; Dashboard page route tests cover the rendered slot, links, fallbacks, empty slot, and layout
- [x] `pnpm test` and `pnpm typecheck` pass

Refinement follow-up: the notebook card no longer scrolls internally — it fills the parent height with two fixed bordered panels, the title truncates with an ellipsis, and the external notebook URL is rendered as a right-aligned icon button (`No URL` when absent).

# 02: Show the newest Similarity Run's Notebook beside Topics

**What to build:** The "Last Used Notebooks" card's second slot displays the notebook recorded on the newest **Similarity Run** (by creation time, breaking ties by newest id): the notebook name as heading, falling back to `Similarity Run #<id>` when unrecorded, the GMT+8 creation time, a link to the recorded external notebook URL or `No URL`, and a link to `/similarity?run=<id>` to open that exact run. When no **Similarity Run** exists, the slot shows a muted "No Similarity Runs yet." line with no link. The Dashboard payload gains the second narrow indexed newest-run query alongside the Topics one in the same server round-trip, `GLOSSARY.md` defines **Similarity Run**, and both existing test seams cover both slots together.

**Blocked by:** 01: Show the newest Topic Run's Notebook on the Dashboard

**Status:** ready-for-agent

- [ ] Dashboard data includes the newest **Similarity Run**'s id, notebook name, notebook URL, and creation time, ordered by creation time descending with id tie-break, from a narrow query reusing the existing creation-time index; it is `null` when no **Similarity Run** exists
- [ ] Both Topics and Similarity slots are always rendered, each populated or showing its own muted empty line, with no layout jump when one source is empty
- [ ] Similarity slot shows the notebook name (or `Similarity Run #<id>` fallback when empty), GMT+8 creation time, the shared external notebook URL link (or `No URL`), and a link to `/similarity?run=<id>`
- [ ] Similarity slot shows a muted "No Similarity Runs yet." line with no link when no **Similarity Run** exists
- [ ] `GLOSSARY.md` adds **Similarity Run** linked to **Topic Run** and the similarity analysis notebook
- [ ] Dashboard core tests cover newest **Similarity Run** selection, tie-break, empty notebook/URL, and empty table alongside Topics; Dashboard page route tests cover both populated slots, fallbacks, and empty slots
- [ ] `pnpm test` and `pnpm typecheck` pass

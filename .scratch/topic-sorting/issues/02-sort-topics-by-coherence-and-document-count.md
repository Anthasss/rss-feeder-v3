# 02: Sort Topics by coherence score and document count

**What to build:** Clicking `Coherence` or `Docs` sorts every method section highest-first on the first click, lowest-first on the second, and back to the default on the third. Topics with a missing coherence score or document count always sit last, and equal values keep topic-number order.

**Blocked by:** 01-shared-topic-sorting-and-number-header

**Status:** ready-for-agent

- [ ] First click on `Coherence` sorts descending; second ascending; third restores the default
- [ ] `Docs` behaves identically for document count
- [ ] Topics with null coherence or null document count stay last in both directions
- [ ] Ties (including all-null groups) break by `#` ascending
- [ ] Icons and `aria-sort` agree across every section, and Label/Interpretation/Keywords stay non-sortable
- [ ] Component tests cover the shared sort, cycle, null placement and tie-break; `pnpm test` and `pnpm typecheck` pass

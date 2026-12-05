# 04: Deduplicate shared UI components and bulk-progress helper

**What to build:** Extract small, focused shared UI components and helpers for the four UI duplication groups: the per-**Feed** bulk fetch progress list item, the `bulkProgressItems` derivation helper, the **Feed** filter `<select>` control, and the empty-state + data-table card shell—preserving all existing markup, accessibility attributes, and test selectors.

**Blocked by:** None (can start immediately)

**Status:** ready-for-agent

- [ ] The bulk fetch progress toast and **Feeds** page render the same shared per-**Feed** progress list component (`pending`, `fetching`, `succeeded`, `failed`).
- [ ] The **Feeds** page and Dashboard page use a shared helper to derive `bulkProgressItems` from `bulkFeedIds` and `progressByFeedId`.
- [ ] The **Articles** page and **Saran** page use a shared **Feed** filter `<select>` component preserving existing `id`, `aria-label`, and options.
- [ ] The **History** page and **Saran** page use a shared empty-state + data-table shell component.
- [ ] All route and component tests pass with no regressions.

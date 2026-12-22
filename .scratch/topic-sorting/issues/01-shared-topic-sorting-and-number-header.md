# 01: Shared Topic sorting with a sortable # header

**What to build:** From a Topic Run view, clicking the `#` header in any method section reorders the Topics in every method section together. The click cycles ascending -> descending -> default (`#` ascending). The header looks like shadcn's Data Table header: a ghost button with a neutral up/down icon when inactive and an up/down arrow when active. The sort state is owned by the sections container, and the header is keyboard-operable with an announced sort direction.

**Blocked by:** None (can start immediately)

**Status:** ready-for-agent

- [ ] Clicking `#` in any method section reorders all method sections at once
- [ ] Clicking cycles ascending -> descending -> default
- [ ] Active header shows the matching arrow icon; inactive sortable headers show the neutral icon
- [ ] The active `th` exposes `aria-sort` and the header is a real button
- [ ] Collapsing/expanding a section keeps the current sort; counts and empty states are unaffected
- [ ] Existing expand/collapse and sticky-header tests still pass; `pnpm test` and `pnpm typecheck` pass

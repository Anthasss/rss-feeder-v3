# 11: Articles browser & detail drawer UI (/articles)

**What to build:** Build the `/articles` page for searching, filtering by **Feed** or date range, sorting, paginating (25 per page), and inspecting **Articles** in a slide-over detail drawer.

**Blocked by:** 02: TanStack Start shell, shadcn stone+yellow straight-edge theme, & navigation, 10: Articles query server function

**Status:** ready-for-agent

- [ ] Search input, **Feed** selector, date-range inputs, and sort selector update the displayed **Articles** list cleanly.
- [ ] **Article** rows display title, **Feed** name, author (when present), published date, and a plain-text excerpt.
- [ ] Pagination controls navigate 25-item pages while preserving active filters and search terms.
- [ ] Clicking an **Article** opens a straight-edged slide-over detail drawer showing sanitized HTML content, metadata, and an external link to the original URL without losing scroll or filter state.

# 06: Refactor Dashboard route into layout and feature components

**What to build:** Separate the Dashboard route into a layout and top-level coordination shell while extracting Dashboard summary cards, collection/batch-**Saran** action sections, and the recent **Fetch Run** list into feature components, adopting the shared duration and error helpers.

**Blocked by:** 01: Extract shared route utilities and Input UI primitive

**Status:** ready-for-agent

- [ ] Dashboard route file handles route config, loader wiring, layout, and top-level dashboard coordination only
- [ ] Dashboard summary cards, collection/batch-**Saran** action sections, and recent **Fetch Run** list live in feature components
- [ ] Duplicated local duration formatting and error formatting helpers are removed in favor of the shared utilities from ticket 01
- [ ] Existing Dashboard route tests, typecheck, and repo health check pass with identical UI behavior and accessibility

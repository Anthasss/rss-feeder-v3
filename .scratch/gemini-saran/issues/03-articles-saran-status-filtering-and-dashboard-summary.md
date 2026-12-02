# 03: Articles Saran-Status Filtering & Dashboard Saran Summary

**What to build:** Visibility into **Saran** dataset progress across the Articles page and Dashboard—letting users filter **Articles** by `saranStatus`, see status badges in the list, and view total **Saran** and per-status **Article** counts on the Dashboard.

**Blocked by:** 01: Single-Article Saran Generation & Detail View

**Status:** ready-for-agent

- [ ] The Articles page includes an inline `Saran Status` filter (`all`, `pending`, `completed`, `no_problem`, `error`) and renders a **Saran** status badge on each **Article** row.
- [ ] The Dashboard displays summary metrics for total **Saran** collected and **Article** counts grouped by `saranStatus` (`pending`, `completed`, `no_problem`, `error`).
- [ ] Server query and UI tests verify status filtering on Articles and accurate summary counts on Dashboard.

# 03: Browsing controls and edge states

**What to build:** The controls that make the viewer usable once there is more than one run: a "Load more" button in the sidebar that pages through older **Topic Runs**, a refresh button that re-fetches the selected run from the database, and a not-found state when `?run=` points at a run that no longer exists. All are read-only interactions.

**Blocked by:** 01: Topic Run list with selected run metadata

**Status:** ready-for-agent

- [ ] "Load more" appends the next page of runs to the sidebar and disappears (or disables) when the last page is loaded.
- [ ] A refresh control re-fetches the selected run and its topics, with the control disabled while the request is pending.
- [ ] When `?run=<id>` references a non-existent run, the main area shows a clear not-found message while the sidebar stays usable.
- [ ] Pending states for load more, refresh, and selection do not clear or duplicate the sidebar list.
- [ ] Server core tests cover page boundaries with more than one page of runs.
- [ ] Route tests cover load more, refresh, and the not-found run.
- [ ] `pnpm typecheck`, `pnpm test`, and `pnpm health` pass.

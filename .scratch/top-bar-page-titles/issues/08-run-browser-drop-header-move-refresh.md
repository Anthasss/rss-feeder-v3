# 08: Run Browser Drops Header, Refresh Moves Into Sidebars

**What to build:** Topic Runs and Similarity Analysis lose the header at the top of the main content column, along with the layout's title and description inputs. Refresh becomes an icon button beside the history/metadata toggle in both sidebars: it spins while the run is loading and is disabled when the selected run cannot be refreshed. The main column starts directly with the run detail.

**Blocked by:** 01: Top-Bar Page Title & Feeds Header Removal

**Status:** ready-for-agent

- [ ] The run-browser layout renders only the main content column and the sidebar; no header, title, description, loading text, or Refresh button remains in the main content area.
- [ ] Both sidebars show a Refresh icon button next to the history/metadata toggle, with an accessible name and tooltip.
- [ ] Refresh is disabled when the current run cannot be refreshed and spins while a run is loading.
- [ ] Clicking Refresh from either sidebar reloads the selected run as before.
- [ ] Topic Runs and Similarity Analysis route tests are updated for the new location and still cover refresh behavior.

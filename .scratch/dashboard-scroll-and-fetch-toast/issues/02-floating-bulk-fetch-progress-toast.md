# 02: Floating Bulk Fetch Progress toast with minimize, expand, and dismiss

**What to build:** Replace the inline **Bulk Fetch Progress** banner on the **Dashboard** with a floating bottom-right toast styled like the **Saran** batch progress toast. Users can trigger **Fetch All Active Feeds**, monitor per-**Feed** progress in a scrollable list, minimize the toast to a compact `Fetch: X / Y` bar, expand it back, and dismiss it once fetching completes.

**Blocked by:** None (can start immediately)

**Status:** ready-for-agent

- [ ] Triggering **Fetch All Active Feeds** displays **Bulk Fetch Progress** as a floating bottom-right toast instead of an inline section above the **Dashboard** cards.
- [ ] The expanded toast matches the **Saran** batch progress toast's compact card style and caps the per-**Feed** list height with internal scrolling.
- [ ] Clicking **Minimize** collapses the toast to a compact `Fetch: X / Y` summary with an **Expand** button that restores the full view.
- [ ] The **Dismiss** button is available only after bulk fetching finishes and clears the toast when clicked.
- [ ] External behavior is verified via **Dashboard** page tests.

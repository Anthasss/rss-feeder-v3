# 01: Persistent global Saran batch context and floating bottom-right toast

**What to build:** Lift the batch **Saran** generation state and sequential runner into a root-level context above the router outlet, and render the progress view as a global bottom-right floating toast inside the application shell. Users can start batch **Saran** generation on the Articles page, navigate to Dashboard, Feeds, or History without losing progress or UI visibility, return to Articles with the **Generate Saran** button still disabled and **Article** statuses synced, and manually dismiss the toast once finished or rate-limited.

**Blocked by:** None (can start immediately)

**Status:** ready-for-agent

- [ ] Starting batch **Saran** generation from the Articles page displays the progress toast in the bottom-right corner above page content.
- [ ] Navigating between Dashboard, Feeds, Articles, and History keeps the batch running and keeps the floating toast visible with live updates.
- [ ] Returning to the Articles page while a batch is running keeps the **Generate Saran** button disabled in its running state so duplicate concurrent batches cannot start.
- [ ] Completed **Articles** update their `saranStatus` on the Articles page list both in real time and when navigating back to the Articles page.
- [ ] The toast remains visible after completion or a `429` rate-limit pause until the user clicks **Dismiss**.
- [ ] External behavior is verified via application shell and Articles page tests.

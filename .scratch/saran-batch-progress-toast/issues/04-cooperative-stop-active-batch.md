# 04: Cooperative Stop control for active Saran batches

**What to build:** Add cooperative cancellation to the sequential **Saran** batch runner and expose a **Stop** button on the floating progress toast while a batch is running. Clicking **Stop** finishes any currently in-flight **Article** request cleanly, skips remaining **Articles** (leaving them `pending`), cancels any pending pacing delay immediately, preserves all already-saved **Saran**, and enables the **Dismiss** button.

**Blocked by:** 01: Persistent global Saran batch context and floating bottom-right toast

**Status:** ready-for-agent

- [ ] While a batch is running, the floating toast displays a **Stop** button.
- [ ] Clicking **Stop** allows any in-flight **Article** request to finish, then halts the loop without processing further **Articles**.
- [ ] If the runner is in its between-request pacing delay when **Stop** is clicked, the delay is cancelled immediately rather than waiting out the timer.
- [ ] Unprocessed **Articles** remain `pending`, already-saved **Saran** are preserved, and the toast transitions to a stopped state where **Dismiss** is enabled.
- [ ] Cooperative stop during in-flight execution and during pacing delay is verified by runner unit tests and toast interaction tests.

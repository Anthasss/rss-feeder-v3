# 03: Minimize and expand toggle for the floating progress toast

**What to build:** Add a Minimize / Expand toggle to the bottom-right floating **Saran** batch progress toast so users can collapse it into a compact summary pill (`Saran: X / Y`) when they need unobstructed access to the bottom-right corner of a page, and expand it back to the full progress view at any time.

**Blocked by:** 01: Persistent global Saran batch context and floating bottom-right toast

**Status:** ready-for-agent

- [ ] The expanded floating toast provides a Minimize button that collapses the toast into a compact pill showing the `processed / total` count.
- [ ] The minimized pill provides an Expand button that restores the full progress toast (legend, segmented bar, alerts, and actions).
- [ ] Minimized/expanded state persists across in-app route navigation while the toast is active or undismissed.
- [ ] Minimize and expand interactions are verified by component tests.

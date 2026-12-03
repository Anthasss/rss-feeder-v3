# 03: Shared bottom-right toast stack for simultaneous Bulk Fetch Progress and Saran batch progress

**What to build:** Host a shared bottom-right toast stack in the application shell so that when **Bulk Fetch Progress** on the **Dashboard** and the global **Saran** batch progress toast are both active at the same time, they stack vertically without overlapping each other.

**Blocked by:** 02: Floating Bulk Fetch Progress toast with minimize, expand, and dismiss

**Status:** ready-for-agent

- [ ] When both **Bulk Fetch Progress** and the **Saran** batch progress toast are visible on the **Dashboard**, both render inside a shared bottom-right stack container with vertical spacing and no overlap.
- [ ] Minimizing, expanding, or dismissing either toast updates the stack cleanly without affecting the other toast's state.
- [ ] When only one toast is active, it renders cleanly in the bottom-right corner on desktop and mobile viewports.
- [ ] External behavior is verified via application shell tests.

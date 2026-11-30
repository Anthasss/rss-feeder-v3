# 01: Navigation loading feedback and centered page spinner

**What to build:** Clicking any desktop or mobile navigation link in the application shell swaps that link's icon for a loading spinner while the destination route is pending and replaces the main content area with a centered loading spinner until the route finishes loading.

**Blocked by:** None (can start immediately)

**Status:** ready-for-agent

- [ ] Desktop and mobile navigation links show a spinning indicator on the pending destination link while TanStack Router is transitioning (`status === 'pending'` or `isLoading`).
- [ ] While a route transition is pending, the main content area renders a centered accessible loading spinner instead of the outgoing page's children.
- [ ] Once navigation completes, the spinner disappears, the new page renders normally, and the destination link shows its active state.
- [ ] `AppShell` tests verify both idle and pending-navigation states without relying on internal implementation details.

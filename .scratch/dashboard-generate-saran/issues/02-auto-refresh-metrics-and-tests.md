# 02: Auto-Refresh Dashboard Metrics & Route Test Coverage

**What to build:** Automatically refetches and updates Dashboard summary metrics when batch Saran generation completes, and provides comprehensive route test coverage verifying the button rendering, batch execution, and metric updates.

**Blocked by:** 01: Add Generate Saran Button to Dashboard Header

**Status:** done

- [x] Dashboard metrics (such as total and pending Saran counts) automatically refetch upon completion of batch Saran generation triggered from the Dashboard.
- [x] Tests in `src/routes/-index.test.tsx` verify the rendering and interaction with the "Generate Saran" button.
- [x] Tests verify that starting batch generation disables the button and updates the button text/icon state.
- [x] Tests verify that finishing batch generation triggers metric refetching and updates displayed counts on summary cards.

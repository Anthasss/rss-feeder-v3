# 02: Segmented 4-status solid progress bar and inline color-coded legend

**What to build:** Upgrade the floating **Saran** batch progress toast from text-only counts to a visual segmented progress bar with an inline color-coded legend. Show the `processed / total` **Article** count on the left of the header row, an inline legend beside it detailing `completed`, `no_problem`, `error`, and `remaining` counts with matching color swatches, and a sharp-edged (`0px` radius) 4-segment solid progress bar below it with small gaps between non-zero segments.

**Blocked by:** 01: Persistent global Saran batch context and floating bottom-right toast

**Status:** ready-for-agent

- [ ] The toast header displays `processed / total` (where `processed = completed + no_problem + error`) on the left.
- [ ] An inline color-coded legend next to the count displays the swatch and count for `completed` (green), `no_problem` (blue), `error` (red), and `remaining` (muted stone).
- [ ] Below the header, a solid flat-color segmented bar renders proportional segments for each non-zero status with small gaps between them, omitting zero-count segments.
- [ ] The toast and bar segments use `0px` border radius consistent with the Yellowleaves design system.
- [ ] Segment visibility, proportional counts, and legend labels are verified by component tests.

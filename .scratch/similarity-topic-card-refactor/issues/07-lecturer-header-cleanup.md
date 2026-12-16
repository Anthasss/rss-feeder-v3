# 07: Lecturer header without rank, with a primary name

**What to build:** The lecturer header line no longer repeats the rank (it lives only in the strip), and the SINTA Author's name is rendered in the primary color. Department and shrunk score remain in the header.

**Blocked by:** 06 - Lecturer card with a thin primary rank strip.

**Status:** ready-for-agent

- [ ] The `#rank` text is gone from the header line.
- [ ] The name uses the primary text color.
- [ ] Department and shrunk score still render exactly once in the header.
- [ ] A focused lecturer test asserts name, department and score are visible and no `#`-prefixed rank appears.

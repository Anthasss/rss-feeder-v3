# 02: GMT+8 timestamp formatting and date-filter boundaries

**What to build:** Standardize all displayed timestamps on Dashboard, Feeds, Articles (list and detail drawer), and History to a fixed `GMT+8` (`+08:00`) format (`YYYY-MM-DD HH:mm GMT+8`), and interpret `YYYY-MM-DD` `From` / `To` date-only filter inputs on Articles and History as `GMT+8` calendar day boundaries (`00:00:00+08:00` to `23:59:59.999+08:00`).

**Blocked by:** None (can start immediately)

**Status:** ready-for-agent

- [ ] A shared timestamp formatting helper formats valid `Date` or date-string values as `YYYY-MM-DD HH:mm GMT+8` and replaces the per-page UTC formatters on Dashboard, Feeds, Articles, and History.
- [ ] `From` and `To` `YYYY-MM-DD` date-only filter inputs in `articles` and `history` server queries are parsed as `GMT+8` day boundaries (`T00:00:00.000+08:00` and `T23:59:59.999+08:00`).
- [ ] Full ISO-8601 timestamps with explicit offsets continue to be respected.
- [ ] Route and server query tests verify `GMT+8` formatting and `GMT+8` date-boundary filtering.

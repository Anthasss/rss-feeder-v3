# 01: Narrow notebook fields to the Similarity Run detail

**What to build:** The Similarity Run summary (the shape the run list uses) stops carrying the notebook name and URL; only the detail shape keeps them. The list query stops selecting those columns, while the detail page still shows the notebook header and URL row exactly as today.

**Blocked by:** None (can start immediately)

**Status:** ready-for-agent

- [ ] The Similarity Run summary type no longer exposes notebook name or URL.
- [ ] The Similarity Run detail type still exposes both.
- [ ] The list query no longer selects the notebook columns.
- [ ] Fixtures and assertions are adjusted only where the narrowed type requires it; no user-visible behaviour changes.
- [ ] Typecheck and the Similarity core and route test suites pass.

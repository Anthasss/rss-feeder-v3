# 01: Top-Bar Page Title & Feeds Header Removal

**What to build:** The App Shell shows the current page title as the single level-one heading in the top bar, resolved from the resolved pathname (falling back to the pending pathname) through a static longest-prefix mapping that covers every current route. The Feeds page loses its actionless header, proving the full path end to end on one page while other pages still render theirs.

**Blocked by:** None (can start immediately)

**Status:** ready-for-agent

- [ ] The top bar shows Dashboard on `/`, Feeds on `/feeds`, Articles on `/articles`, Feed History on `/feed-history`, Saran on `/saran`, SINTA Authors on `/sinta-authors`, SINTA Publications on `/publications`, Topic Runs on `/topics`, and Similarity Analysis on `/similarity`.
- [ ] The title follows the resolved pathname while navigating and never resolves a similarly named path to the wrong title; unknown paths render no title.
- [ ] Exactly one level-one heading exists per page, it truncates on narrow screens, and the theme toggle and Logout controls are unchanged.
- [ ] The login route still renders without the shell.
- [ ] The Feeds page starts directly with the feed list card; its header block is gone.
- [ ] App Shell tests cover the title for at least two routes and the pending-versus-resolved behavior.

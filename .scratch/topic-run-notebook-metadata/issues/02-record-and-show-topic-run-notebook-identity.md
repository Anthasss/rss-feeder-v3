# 02: Record and show Topic Run notebook identity

**What to build:** A Topic Run records the notebook that produced it (name and URL), and its metadata card shows the notebook name as the section header with a URL row that opens in a new tab. When the name is missing the header falls back to `Topic Run #id`; when the URL is missing the row says "No URL". The card's first metadata section follows the Similarity Run card convention: one Badge header followed by label/value rows for Created, URL, Saran, Topics, Top words and LLM model. No notebook file changes; the notebook writer keeps working through column defaults.

**Blocked by:** None (can start immediately)

**Status:** ready-for-agent

- [ ] `topic_runs` stores notebook name and URL, both not null with an empty-string default, and an additive migration is generated.
- [ ] The Topic Run detail exposes notebook name and URL; the Topic Run summary is unchanged.
- [ ] The card header shows the notebook name, falling back to `Topic Run #id`.
- [ ] The URL row shows the full URL, wraps, is underlined, opens in a new tab with `rel="noreferrer"`, has a decorative external-link icon, and a screen-reader "(opens in new tab)" hint.
- [ ] An empty URL renders "No URL" with no link or icon.
- [ ] The first section lists Created, URL, Saran, Topics, Top words and LLM model as label/value rows.
- [ ] No notebook file is modified.
- [ ] The Topics page test covers header, fallback, link attributes and "No URL"; the topic-runs core and schema tests cover the new fields; typecheck and those suites pass.

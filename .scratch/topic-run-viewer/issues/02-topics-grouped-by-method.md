# 02: Topics grouped by method

**What to build:** Below the run metadata, the selected **Topic Run**'s 30 **Topics** are rendered as three stacked sections - LDA, LDA + GA, Full LLM - each a compact table showing everything saved for a topic. Methods without metrics (Full LLM) show "—" instead of fake zeros.

**Blocked by:** 01: Topic Run list with selected run metadata

**Status:** ready-for-agent

- [ ] Topics are grouped in the fixed method order `lda`, `lda_ga`, `full_llm`, each group sorted by topic index ascending, independent of database row order.
- [ ] Each section has a heading with its human label (LDA, LDA + GA, Full LLM) and renders a table with topic index, label, interpretation, keywords as badges, coherence score, and document count.
- [ ] Coherence is formatted to three decimals; document count is an integer; both render "—" for Full LLM topics whose values are null.
- [ ] Interpretations render as plain text with whitespace preserved (no markdown rendering).
- [ ] Server core tests cover method grouping and index ordering from unsorted repository rows.
- [ ] Route tests cover the three method sections, topic row contents, and the "—" metrics for Full LLM.
- [ ] `pnpm typecheck`, `pnpm test`, and `pnpm health` pass.

# 03: Trim the run metadata to what the page uses

**What to build:** The Similarity sidebar shows only the run metadata the page actually uses, and the Topic Run reference opens the Topic Run page in a new tab. The run payload no longer carries the unused parameter, metric, prior, config-hash, notes or notebook-version data, the database no longer stores four of those column groups, and the v10 notebook no longer computes or writes them.

**Blocked by:** 01 - Record and show the Notebook URL (app side); 02 - Create notebook v10 with a validated config cell.

**Status:** ready-for-agent

- [ ] The sidebar metadata card shows only Created, Notebook, Notebook URL, Method, Title language, K, `Topic Run <id>`, Saran and Topics.
- [ ] `Topic Run <id>` is an anchor to `/topics?run=<id>` with `target="_blank"` and `rel="noreferrer"`.
- [ ] The Version, Config hash and Notes items and the Parameters, Metrics and Topic Priors sections are removed.
- [ ] `SimilarityRunSummary` drops `notebookVersion`, `configHash` and `notes`; `SimilarityRunDetail` drops `params`, `metrics` and `topicPriors`; topics still receive their prior internally from the stored `topic_priors`.
- [ ] A migration drops `notebook_version`, `params`, `metrics`, `config_hash` and `notes` from `similarity_runs`; `topic_priors` is retained; the schema test is updated.
- [ ] The v10 save cell no longer computes or writes notebook version, params, metrics, config hash or notes; unused imports and the latest-import savepoint block are removed; notebook markdown references are updated to v10.
- [ ] `pnpm test`, `pnpm typecheck` and `pnpm build` pass.

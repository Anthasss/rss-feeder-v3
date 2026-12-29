# 03: Notify when a Last Used Notebook is behind the latest Saran or Topic Run

**What to build:** Each panel of the Dashboard's **Last Used Notebooks** card gains a status-only notification bell at its top-right. The Topics panel shows the bell when the current **Saran** count (`generated + manual`) is strictly higher than the `saranCount` of the newest **Topic Run**; the Similarity panel shows the bell when the newest **Topic Run**'s id differs from the `topicRunId` on the newest **Similarity Run**. Empty panels show no bell. The bell is a plain small `Bell` icon in the panel's foreground color with a tooltip that appears only when the bell itself is hovered or keyboard-focused (not when the rest of the panel is hovered), plus an accessible label containing concrete counts or run ids; clicks on the bell are forwarded to the notebook-URL link overlay. The two newest-run queries gain one narrow column each (`saranCount` for Topics, `topicRunId` for Similarity) in the same authenticated dashboard round-trip, with `GLOSSARY.md` unchanged and no schema, migration, or dependency changes. The spec records the deliberate manual-Saran caveat (all Saran are counted even though the topic notebook defaults to `INCLUDE_MANUAL = False`).

**Blocked by:** None (follows completed 01 and 02)

**Status:** done

- [x] `LatestTopicRunNotebook` adds `saranCount` and `LatestSimilarityRunNotebook` adds `topicRunId`, from five-column `createdAt DESC, id DESC LIMIT 1` queries in the single dashboard loader round-trip
- [x] Topics bell appears strictly when `generated + manual > latestTopicRun.saranCount`, with concrete counts in its tooltip and accessible label
- [x] Similarity bell appears strictly when `topic.id !== latestSimilarityRun.topicRunId`, with concrete run ids in its tooltip and accessible label
- [x] Empty panels show no bell; both bells are independent, show the tooltip only on bell hover/focus, and forward clicks to the notebook-URL overlay
- [x] `GLOSSARY.md` unchanged; scratch spec documents the two conditions, data contract, and manual-Saran caveat
- [x] `pnpm typecheck` passes (no new or updated tests, as requested; existing fixtures updated only for the new required fields)

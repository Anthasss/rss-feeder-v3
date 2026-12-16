# 06: Notebook manual-Saran flag

**What to build:** Let the researcher choose whether **Manual Saran** join the topic-modeling corpus. The notebook's data-loading cell gets an `INCLUDE_MANUAL` boolean: when false it reads only **Generated Saran**; when true it reads every Saran via a LEFT JOIN. Columns and ordering stay the same as today.

**Blocked by:** 02

**Status:** ready-for-agent

- [ ] `INCLUDE_MANUAL = False` loads only Saran that have generated metadata.
- [ ] `INCLUDE_MANUAL = True` loads all Saran, including manual rows.
- [ ] The unused `article_id` is not selected in either mode.
- [ ] Both settings run against the migrated database.

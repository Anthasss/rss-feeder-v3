# 02: Wire dynamic Gemini LLM cells for Saran and remove hardcoded DANA artifacts

**What to build:** Dynamic Gemini LLM topic extraction and interpretation in the **Saran** topic modeling notebook using `GEMINI_API_KEY` from Colab Secrets/env, **Saran**-domain prompts, dynamic wiring from the LDA, LDA+GA, and Full LLM outputs (instead of hardcoded DANA topic lists), and removal of outdated/hardcoded DANA evaluation arrays, comparison plots, and text-export cells.

**Blocked by:** 01: Duplicate notebook with PostgreSQL Saran ingestion and LDA+GA pipeline

**Status:** ready-for-agent

- [ ] All Gemini client initializations read `GEMINI_API_KEY` from Colab Secrets (with environment-variable fallback) with zero hardcoded API keys remaining.
- [ ] LDA and LDA+GA LLM interpretation cells dynamically build their topic keyword inputs from the current run's `lda_model` and GA-optimized `topics_top_words` instead of hardcoded DANA lists.
- [ ] Full LLM topic extraction cell uploads the `saran_preprocessed_nocontent` CSV and uses prompts framed around citizen-style **Saran** on Indonesian public issues/news rather than DANA app reviews.
- [ ] Full LLM interpretation cell dynamically consumes the topics extracted by the Full LLM step rather than a hardcoded topic list.
- [ ] Hardcoded DANA evaluation arrays, comparison line plots, and outdated text-export cells are removed.
- [ ] Notebook passes `nbformat` JSON validation, `ast.parse` syntax checks on every code cell, secret-hygiene checks, and a smoke check of the database query and preprocessing helper.

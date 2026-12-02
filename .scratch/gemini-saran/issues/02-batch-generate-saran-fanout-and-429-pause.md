# 02: Batch "Generate Saran" Fan-Out with Rate-Limit Pacing & 429 Pause

**What to build:** Manual batch **Saran** generation from the UI that processes all currently unprocessed (`pending`) **Articles** one at a time via client-side fan-out, paced to stay safely under the Gemini Free Tier RPM limit (~14 RPM), showing live progress and stopping cleanly if Gemini returns `429` / `RESOURCE_EXHAUSTED`.

**Blocked by:** 01: Single-Article Saran Generation & Detail View

**Status:** ready-for-agent

- [ ] Server provides an authenticated query returning the ordered list of `pending` **Article** IDs (strictly excluding `completed`, `no_problem`, and `error` **Articles**).
- [ ] UI provides a "Generate Saran" batch action (with live progress: processed/total, `completed`, `no_problem`, and `error` counts) that fans out one server call per `pending` **Article** with ~4.3s pacing (~14 RPM).
- [ ] If any request returns `429` / `RESOURCE_EXHAUSTED`, the batch stops immediately, preserves all already-saved **Saran**, leaves remaining **Articles** as `pending`, and displays a clear rate-limit pause message.
- [ ] Tests verify `pending`-only selection, sequential/paced fan-out progress, and immediate clean stop on `429`.

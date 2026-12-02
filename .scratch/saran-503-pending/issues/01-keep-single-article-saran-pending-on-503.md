# 01: Keep single-Article Saran generation pending on Gemini 503

**What to build:** When generating **Saran** for a single **Article** (either `pending` or retried from `error`), a Gemini `503` (`UNAVAILABLE`) error fails fast without in-request backoff, throws `SaranServiceUnavailableError` (HTTP `503`), and leaves or resets the **Article** to `pending` (`saranError = null`, `saranProcessedAt = null`) so it will be picked up by future runs.

**Blocked by:** None (can start immediately)

**Status:** ready-for-agent

- [ ] A `503` classifier detects upstream errors with `status === 503` or messages containing `503` or `UNAVAILABLE`
- [ ] `generateSaranForArticle` throws `SaranServiceUnavailableError` (`503`) on `503` without sleeping or retrying in-request
- [ ] A `pending` **Article** hitting `503` remains `pending` with `saranError = null`
- [ ] A retried `error` **Article** (`retry = true`) hitting `503` is reset to `pending` with `saranError = null` and `saranProcessedAt = null`
- [ ] Non-`503` and non-`429` failures continue to mark the **Article** as `error`, and `429` behavior remains unchanged
- [ ] Covered by unit tests on `generateSaranForArticle`

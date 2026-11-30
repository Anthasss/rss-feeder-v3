# 04: RSS/Atom parser, HTML sanitizer, & SSRF guard

**What to build:** Build a testable feed-parsing and sanitization module (using an injected HTTP `fetch` transport seam) that safely fetches XML from valid public URLs, parses both RSS 2.0 and Atom formats, derives deterministic **Article** identities, and sanitizes HTML content.

**Blocked by:** 01: Neon DB bootstrap & Drizzle schema

**Status:** ready-for-agent

- [ ] Rejects non-HTTP(S) URLs and blocks loopback, link-local, and private network addresses (SSRF protection).
- [ ] Parses both RSS 2.0 and Atom feeds into normalized **Feed** metadata and **Article** entries.
- [ ] Derives `externalId` in priority order: `<guid>` / `<id>`, then canonicalized `<link>`, then a SHA-256 hash of `title + publishedAt`.
- [ ] Sanitizes HTML content server-side (stripping unsafe tags/attributes) and extracts a plain-text excerpt for search and previews.
- [ ] Automated tests cover RSS 2.0, Atom, malformed XML, SSRF rejection, `externalId` fallback chain, and XSS stripping via the mocked `fetch` seam.

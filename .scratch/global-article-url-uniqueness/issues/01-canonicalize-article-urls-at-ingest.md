# 01: Canonicalize Article URLs at Ingest (Strip Tracking Params)

**What to build:** Every **Article** parsed from an RSS or Atom **Feed** has its `url` canonicalized at parse time—lowercasing scheme and host, stripping `#fragment`, trimming trailing slashes on non-root paths, sorting remaining query parameters, and stripping common tracking parameters (`utm_*`, `fbclid`, `gclid`, `mc_cid`, `mc_eid`) while preserving functional parameters (`id`, `page`, `p`).

**Blocked by:** None (can start immediately)

**Status:** ready-for-agent

- [ ] `canonicalizeArticleUrl` strips `utm_*`, `fbclid`, `gclid`, `mc_cid`, and `mc_eid` query parameters while keeping functional parameters (`id`, `page`, `p`), lowercasing scheme/host, stripping fragments, sorting query params, and trimming non-root trailing slashes.
- [ ] Feed parsing stores the canonicalized `url` directly on each parsed **Article** (or `null` when absent).
- [ ] Feed-parser unit tests verify tracking parameter removal, functional parameter preservation, and canonicalized `url` output on parsed **Articles**.

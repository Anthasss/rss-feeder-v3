# 01: Extract shared publication-title helper

**What to build:** The title-selection rule used by Similarity Runs (prefer the requested Title Language, treat null and empty-string translations as missing, fall back to the original title) moves into a browser-safe shared module together with the Title Language type, so route code can use it without importing the server-only Similarity core. The Similarity core imports the shared implementation. No user-visible change.

**Blocked by:** None (can start immediately)

**Status:** ready-for-agent

- [ ] `resolvePublicationTitle` and the Title Language type live in a browser-safe shared module importable from route code
- [ ] The Similarity core and its tests import the shared implementation; no duplicated title-selection logic remains
- [ ] Unit tests cover original/Indonesian/English selection and null/empty fallback, colocated with the moved function
- [ ] Typecheck and the existing test suite pass

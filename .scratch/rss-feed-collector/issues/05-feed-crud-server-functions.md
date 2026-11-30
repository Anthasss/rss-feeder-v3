# 05: Feed CRUD server functions

**What to build:** Provide authenticated server functions to list, create (with immediate XML validation and metadata discovery), edit, enable/disable, and delete **Feeds**.

**Blocked by:** 01: Neon DB bootstrap & Drizzle schema, 03: Password gate & session auth functions + /login UI, 04: RSS/Atom parser, HTML sanitizer, & SSRF guard

**Status:** ready-for-agent

- [ ] Creating a **Feed** fetches and validates the RSS/Atom XML immediately, auto-populating title and description if left blank, and rejects unreachable, duplicate, or non-feed URLs.
- [ ] Listing **Feeds** returns all **Feeds** with their active state, URL, title, description, and `lastFetchedAt` timestamp.
- [ ] Editing a **Feed** updates its title, URL, or description (re-validating if the URL changes).
- [ ] Toggling a **Feed**'s active state enables or disables it for future bulk and scheduled fetches.
- [ ] Deleting a **Feed** removes it and cascade-deletes its **Articles** and **Fetch Runs**.
- [ ] Automated tests verify all **Feed** CRUD operations and validation failures.

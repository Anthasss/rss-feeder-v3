# 06: Feeds management UI (/feeds)

**What to build:** Build the `/feeds` page so users can subscribe to new **Feed** URLs, inspect their **Feed** list, edit details, toggle active/disabled status, and delete **Feeds** with confirmation.

**Blocked by:** 02: TanStack Start shell, shadcn stone+yellow straight-edge theme, & navigation, 05: Feed CRUD server functions

**Status:** ready-for-agent

- [ ] Users can submit a new **Feed** URL (with optional custom title) and see inline validation errors if the URL is invalid or not a valid RSS/Atom feed.
- [ ] All **Feeds** are displayed in a straight-edged table/list showing title, URL, active/disabled badge, and `lastFetchedAt`.
- [ ] Users can edit a **Feed**'s title, URL, or description via an inline/dialog form.
- [ ] Users can toggle a **Feed** between active and disabled states.
- [ ] Clicking Delete opens a confirmation dialog warning that all **Articles** and **Fetch Runs** for that **Feed** will be removed, and deletes on confirmation.

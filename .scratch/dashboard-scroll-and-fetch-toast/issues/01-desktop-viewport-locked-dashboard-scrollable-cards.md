# 01: Desktop viewport-locked Dashboard with scrollable Quick-Fetch Feeds and Recent Fetch Runs cards

**What to build:** Lock the **Dashboard** page to the viewport height on desktop (`lg:` and up) so the page itself does not scroll, while stretching the **Quick-Fetch Feeds** and **Recent Fetch Runs** cards equally to fill the remaining vertical space with pinned headers and independently scrollable list bodies. Preserve normal page scrolling on `< lg` viewports and on all other routes (**Feeds**, **Articles**, **History**).

**Blocked by:** None (can start immediately)

**Status:** ready-for-agent

- [ ] On `lg:` viewports and above, the **Dashboard** locks to the viewport height without outer page scrolling, while **Feeds**, **Articles**, and **History** keep normal page scrolling.
- [ ] On `< lg` viewports, the **Dashboard** preserves normal vertical page scrolling so stacked cards remain usable.
- [ ] **Quick-Fetch Feeds** and **Recent Fetch Runs** stretch to equal height on `lg:` viewports regardless of item count.
- [ ] Each card's header (title, description, and action link) stays pinned at the top while only its list content scrolls internally.
- [ ] External behavior is verified via **Dashboard** page and application shell tests.

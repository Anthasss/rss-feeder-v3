# 03: Publications Sheet Component & Author Row Click Interactivity

**What to build:**
Install and configure the Shadcn `Sheet` drawer component, and create `PublicationsSheet` displaying an author's publications. Each publication is presented in a card containing title, year, venue, quartile badge, citation count, and an external link that opens in a new browser tab (`target="_blank" rel="noopener noreferrer"`). Update the SINTA authors table rows so clicking an author opens their publications sheet and fetches their data.

**Blocked by:** 01: SINTA Publications Schema, Relations & Domain Repository

**Status:** ready-for-agent

- [ ] Shadcn `Sheet` component configured with project utility styling (`@/lib/utils`).
- [ ] `PublicationsSheet` displays author header and list of publication cards (not tables).
- [ ] Clicking a publication card opens the publication URL in a new browser tab.
- [ ] Clicking an author row in the `sinta-authors.tsx` table opens the sheet and loads publications.
- [ ] Empty state renders when an author has 0 publications.
- [ ] Component tests pass verifying row click, sheet opening, and card links.

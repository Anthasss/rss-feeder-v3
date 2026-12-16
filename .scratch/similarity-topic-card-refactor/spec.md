# Similarity Topic card refactor

## Problem Statement

When reviewing a saved Similarity Run, the Topic cards are hard to scan. The header leads with a meaningless "Topic N" instead of the Topic's actual label, and the label is buried below with a redundant "Label" field name. The interpretation is boxed into half the card and prefixed by another redundant "Interpretation" heading. In the Top Lecturers list, the rank is mixed into the same line as the name, department and score, and each supporting publication's position, title and score flow inline, so nothing lines up across rows and long titles push the scores around.

## Solution

The Topic card header becomes the Topic label itself, shown in the primary color. The interpretation becomes a plain full-width paragraph with no field-name prefix. Each ranked SINTA Author becomes a card split into two blocks: a thin primary-colored rank strip on the left showing just the rank number, and a data block on the right whose header keeps the name (primary), department and shrunk score. Supporting publications are laid out in three aligned columns - the position (`P1`...`Pk`), the title/link (with year), and the similarity score - so a reader can compare a SINTA Author's publications at a glance, with long titles wrapping only inside their own column.

## User Stories

1. As a researcher reviewing a Similarity Run, I want the Topic label in the card header, so that I immediately know what the Topic is about.
2. As a researcher, I want the Topic label rendered in the primary color, so that it reads as the card's title.
3. As a researcher, I want the previous "Topic N" string gone from the header, so that the header is not cluttered with a number I can get from the sidebar.
4. As a screen reader user, I want the Topic region still announced as "Topic N", so that I can navigate between Topic cards by number.
5. As a researcher, I want the prior, coherence and document count still shown in the header, so that the metrics I rely on don't disappear in the redesign.
6. As a researcher, I want the interpretation to span the full card width, so that long sentences are readable instead of squeezed into half a column.
7. As a researcher, I want no "Interpretation" field name above the text, so that the card has less noise.
8. As a researcher, I want line breaks in the interpretation preserved, so that multi-paragraph LLM output stays readable.
9. As a researcher, I want the "Label" field name removed from the card body, so that the label is not duplicated.
10. As a researcher, I want each ranked SINTA Author's rank shown as a plain number in a narrow strip, so that I can scan the ordering down the list.
11. As a researcher, I want the rank strip in the primary color, so that the ordering stands out from the data.
12. As a researcher, I want the rank strip to be thin, so that the rank doesn't take width away from titles and scores.
13. As a researcher, I want the SINTA Author's name in the primary color, so that the lecturer is the visual anchor of the card.
14. As a researcher, I want the department and shrunk score still in the card header, so that I keep the summary of who and how strong without opening the publications.
15. As a researcher, I want the rank removed from the header line, so that it isn't shown twice.
16. As a researcher, I want supporting publications in three columns, so that positions, titles and scores line up vertically.
17. As a researcher, I want the first column to show only `P1`, `P2`, ... `Pk`, so that I can map each publication to its position.
18. As a researcher, I want the second column to hold the title and link, so that I can open the paper from the aligned column.
19. As a researcher, I want the third column to hold the similarity score, so that I can compare scores by eye.
20. As a researcher, I want a long title to wrap inside its own column, so that it never pushes the score column out of alignment.
21. As a researcher, I want the publication year kept next to the title, so that I don't lose the recency cue.
22. As a researcher, I want a title without a URL to render as plain text, so that I don't get a dead link.
23. As a researcher, I want publications without a year to omit it cleanly, so that no empty placeholder appears.
24. As a researcher, I want scores shown with the same four-decimal formatting as before, so that values remain comparable across runs.
25. As a researcher, I want a clear message when a SINTA Author has no supporting publications, so that I know the data is missing rather than the layout being broken.
26. As a researcher, I want a clear message when a Topic has no ranked SINTA Authors, so that I know the ranking is empty.
27. As a researcher, I want the keywords section unchanged, so that the rest of the card behaves as before.
28. As a researcher, I want the layout to hold up in the narrow left column of the page, so that the three publication columns don't overflow.
29. As a researcher, I want the ranked list to remain an ordered list semantically, so that assistive tech reports the ordering.
30. As a developer, I want the change confined to the Topic sections and its child components, so that server contracts and the route stay untouched.

## Implementation Decisions

- Only the Topic sections component and the child components extracted from it change. The route, sidebar, metadata card and server modules are untouched.
- Topic header: the card title is the Topic `label`, styled with the primary text color. The visible `Topic {topicIndex}` text is removed. The region keeps `aria-label="Topic {topicIndex}"` and the section ids keep using the Topic id.
- Topic header metrics (prior, coherence, document count) stay in the same right-aligned, wrapping row.
- The definition list for label/interpretation is removed entirely. The interpretation renders as a full-width paragraph with `whitespace-pre-wrap`, no visible term.
- The lecturer entry stays an `<li>` inside the ordered list, but becomes a flex row:
  - Left rank block: fixed narrow width, stretched to the card height, solid primary background with primary-foreground text, the bare rank number centered (no `#` prefix), monospace and semibold.
  - Right data block: header row with the name in primary color, department muted, shrunk score monospace on the right; no rank.
- Supporting publications render as a grid per row with three columns: a narrow fixed position column, a flexible title column, and a fixed score column. The title column gets `min-w-0` and word breaking so it wraps within itself. The score is right-aligned.
- The position column keeps the `P{position}` text, the title column keeps the conditional link and the conditional year, and the score keeps four-decimal formatting.
- Empty states are preserved: no publications stored, and no lecturers stored for a Topic.
- No schema, API or data-shape changes.

## Testing Decisions

- A good test here asserts what the user sees: which text is present or absent, the accessible region names, and that each publication row exposes its position, title and score together. It should not assert Tailwind classes or DOM nesting beyond what behavior requires.
- The existing `SimilarityPage` route test remains the integration seam. To keep every ticket small enough for a 33k context window and to allow parallel work, each extracted component also gets a focused test file beside it; the route test is only edited where an existing assertion changes (the lecturer rank prefix).
- Prior art: the existing Testing Library route/component tests, especially the Similarity route test, the article list test and the fetch run table test.

## Out of Scope

- Any change to how ranks, shrunk scores or supporting publications are computed or persisted.
- Any change to the Similarity Run sidebar, metadata card, pagination or refresh behavior.
- Any change to the Similarity Run search param handling.
- Visual/screenshot regression testing.
- Updating the GLOSSARY.

## Further Notes

- The GLOSSARY currently defines Topic, Topic Run, Saran, SINTA Author and SINTA Publication, but not Similarity Run, rank, shrunk score or supporting publication position. Worth adding later; not part of this refactor.
- `P{k}` is the stored supporting-publication position (1..kTop), which is a different concept from the SINTA Author's rank - the new layout makes that distinction visual.

# 08: Publications in a three-column grid

**What to build:** Supporting publications align into three columns spanning the card width: the position (`P1`...`Pk`) in the first, the title/link (with year) in the second, and the similarity score in the third. The score column is right-aligned.

**Blocked by:** 02 - Prefactor: extract the publication row into its own component.

**Status:** done

- [x] Each publication row is a three-column layout spanning the data block width.
- [x] The first column contains only the `P{position}` text.
- [x] The second column contains the title, the optional link and the optional year.
- [x] The third column contains the four-decimal similarity score, right-aligned.
- [x] A focused publication test asserts position, title and score render together in one row.

# 06: Lecturer card with a thin primary rank strip

**What to build:** Each lecturer entry becomes a two-block row: a narrow strip on the left with the bare rank number on a solid primary background, and the existing data block on the right. The strip is as thin as a number allows, stretches the full height of the card, and the number is centered.

**Blocked by:** 01 - Prefactor: extract the lecturer entry into its own component.

**Status:** done

- [x] The lecturer entry is a flex row with a fixed narrow rank strip and a flexible data block.
- [x] The strip uses the solid primary background with primary-foreground text, centered, full card height.
- [x] The rank is shown as a bare number (`1`), with no `#` prefix.
- [x] The data block still contains the header and the publications.
- [x] The route test's `#1`/`#2` assertions are updated to the bare rank, and a focused lecturer test asserts the rank text.

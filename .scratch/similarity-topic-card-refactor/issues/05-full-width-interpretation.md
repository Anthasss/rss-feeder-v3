# 05: Interpretation spans the full width without its heading

**What to build:** The interpretation renders as a full-width paragraph with no "Interpretation" field name above it, preserving its line breaks.

**Blocked by:** 04 - Remove the "Label" field from the Topic body.

**Status:** done

- [x] The "Interpretation" term is no longer rendered.
- [x] The interpretation text spans the full card width as a single paragraph.
- [x] Line breaks in the interpretation are preserved (whitespace is pre-wrapped).
- [x] A focused test asserts the multi-line interpretation text renders and the term is absent.

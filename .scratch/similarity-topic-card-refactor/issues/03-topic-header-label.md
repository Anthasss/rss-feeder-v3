# 03: Topic header shows the Topic label

**What to build:** The Topic card header leads with the Topic's label, in the primary text color, instead of the visible "Topic N" string. The prior, coherence and document-count metrics stay in the header. The region is still announced as "Topic N" to assistive technology, and the section ids still use the Topic id.

**Blocked by:** None (can start immediately).

**Status:** ready-for-agent

- [ ] The visible header title is the Topic label, styled with the primary text color.
- [ ] The literal `Topic {topicIndex}` no longer appears as visible text.
- [ ] The card region keeps `aria-label="Topic {topicIndex}"`, and the keywords/lecturers section ids are unchanged.
- [ ] Prior, coherence and document-count text is unchanged.
- [ ] A focused test for the Topic sections asserts the label is visible and the "Topic N" text is absent.

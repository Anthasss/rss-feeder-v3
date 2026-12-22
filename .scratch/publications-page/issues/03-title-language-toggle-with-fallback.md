# 03: Title Language toggle with fallback

**What to build:** A page-level Title Language toggle (Original / Indonesian / English) built from the shadcn toggle-group component. The choice lives in the URL search params (default Original) and is applied client-side to every visible title through the shared title-resolution helper: a publication whose selected translation is missing or empty keeps showing its original title. Switching the toggle never refetches the listing.

**Blocked by:** 01 (shared helper), 02 (the page it toggles)

**Status:** ready-for-agent

- [ ] The shadcn toggle-group component is installed and renders the three Title Language options
- [ ] The selected language is validated from the URL, defaults to Original, and updates the URL when changed
- [ ] Every row title is resolved with the shared helper; null or empty translations fall back to the original title
- [ ] Toggling language causes no server request
- [ ] `GLOSSARY.md` gains a **Title Language** entry (no implementation details)
- [ ] Route tests cover switching the toggle and the fallback for an untranslated publication

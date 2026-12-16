# 02: Prefactor: extract the publication row into its own component

**What to build:** Each supporting publication row inside a lecturer entry is rendered by a dedicated component that receives the publication record as props. Nothing the user sees changes.

**Blocked by:** 01 - Prefactor: extract the lecturer entry into its own component.

**Status:** ready-for-agent

- [ ] The publication row markup lives in its own component file under the Similarity components.
- [ ] The lecturer component renders it once per supporting publication inside the publications list.
- [ ] No rendered text, link behavior or role changes; the existing Similarity Run tests pass unchanged.

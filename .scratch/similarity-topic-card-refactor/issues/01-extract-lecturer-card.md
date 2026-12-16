# 01: Prefactor: extract the lecturer entry into its own component

**What to build:** Each ranked SINTA Author entry in a Topic's Top Lecturers section is rendered by a dedicated component instead of inline markup. The component receives the ranked lecturer record as props. Nothing the user sees changes: same text, same order, same roles.

**Blocked by:** None (can start immediately).

**Status:** ready-for-agent

- [ ] The lecturer entry markup lives in its own component file under the Similarity components, with the ranked lecturer as props.
- [ ] The Topic sections component still renders one entry per ranked lecturer inside the ordered list.
- [ ] No rendered text, accessible role or ordering changes; the existing Similarity Run tests pass unchanged.
- [ ] No server, schema, route or data-shape changes.

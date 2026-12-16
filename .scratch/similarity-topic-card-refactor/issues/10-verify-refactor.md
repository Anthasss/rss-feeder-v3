# 10: Verify the Topic card refactor end to end

**What to build:** Final verification that the refactor is complete and nothing regressed.

**Blocked by:** 05 - Interpretation spans the full width without its heading; 07 - Lecturer header without rank, with a primary name; 09 - Long titles wrap inside their column.

**Status:** ready-for-agent

- [ ] `pnpm test` passes.
- [ ] `pnpm typecheck` passes.
- [ ] The narrow left column shows no horizontal overflow with a long title.
- [ ] The empty states for a Topic with no lecturers and a lecturer with no publications still render.

# 10: Verify the Topic card refactor end to end

**What to build:** Final verification that the refactor is complete and nothing regressed.

**Blocked by:** 05 - Interpretation spans the full width without its heading; 07 - Lecturer header without rank, with a primary name; 09 - Long titles wrap inside their column.

**Status:** done

- [x] `pnpm test` passes.
- [x] `pnpm typecheck` passes.
- [x] The narrow left column shows no horizontal overflow with a long title.
- [x] The empty states for a Topic with no lecturers and a lecturer with no publications still render.

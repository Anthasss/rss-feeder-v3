# 01: Unified Manual Saran deletion with result toast

**What to build:** One deletion path for one or many Manual Saran. The server accepts a list of ids, deletes only ids that are still Manual Saran, and returns which were deleted and which were already gone. The confirmation dialog handles one or many items. A result toast reports full success or a partial outcome. The single-row Delete action uses this same path and now shows the toast instead of keeping a not-found error in the dialog. The Generated scope is untouched.

**Blocked by:** None (can start immediately)

**Status:** ready-for-agent

- [ ] `deleteSaranFn` accepts `{ ids }` with non-empty unique positive integers (cap 100) and returns `{ deletedIds, missingIds }`.
- [ ] The core delete runs one guarded statement; Generated or unknown ids are reported missing, never deleted.
- [ ] The dialog accepts one or many Manual Saran, shows the count, a short preview, the irreversible warning, a deleting state, and an inline error when the request fails.
- [ ] The single-row Delete action opens the same dialog and produces the same result toast.
- [ ] The toast matches the existing toast shell, auto-dismisses after about 5 seconds, has a manual X, and uses a primary icon for full success and a destructive icon for partial or none.
- [ ] The toast portals into the shared bottom-right stack with a fixed fallback outside `AppShell`.
- [ ] Core, dialog, toast, and route tests cover the above.
- [ ] `pnpm test` and `pnpm typecheck` pass.

# 01: Add Fallow configuration and health script

**What to build:** A committed Fallow configuration tuned for this repository (excluding test files from complexity and unit-size rules while keeping dead-code and duplication checks active on application source) and a `health` script in the package manifest so maintainers can run the same repo health check in one command.

**Blocked by:** None (can start immediately)

**Status:** ready-for-agent

- [ ] A Fallow config file exists at the repository root and preserves the server-wrapper vs `-core` DI split without flagging test `describe` blocks as oversized functions.
- [ ] Running the `health` package script executes Fallow cleanly with the committed configuration.
- [ ] Typechecking and the full test suite remain green.

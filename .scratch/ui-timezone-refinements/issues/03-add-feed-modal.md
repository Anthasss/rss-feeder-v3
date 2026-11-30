# 03: Convert Add Feed card to modal on Feeds page

**What to build:** Remove the standalone "Add Feed" card from the top of the Feeds page and replace it with an "Add Feed" button in the `Configured Feeds` header that opens an accessible modal dialog for adding a **Feed**.

**Blocked by:** None (can start immediately)

**Status:** ready-for-agent

- [ ] The standalone "Add Feed" card is removed from the top of the Feeds page so `Configured Feeds` appears immediately.
- [ ] An "Add Feed" button in the `Configured Feeds` header (alongside `Fetch All Active Feeds`) opens the "Add Feed" modal dialog.
- [ ] The modal matches the existing `Edit Feed` / `Delete Feed` dialog style, supports backdrop and Escape dismissal when not submitting, and validates/submits `url`, optional `title`, and optional `description`.
- [ ] On success, the modal closes, resets its form fields, and adds the new **Feed** to the list; on failure, it stays open and displays the error alert.
- [ ] `FeedsPage` tests verify opening, cancelling/Escape, validation errors, server errors, and successful **Feed** creation via the modal.

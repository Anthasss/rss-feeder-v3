# 03: Password gate & session auth functions + /login UI

**What to build:** Protect the entire workspace behind a password gate (`sretomorozsk`) using an HMAC-signed HTTP-only session cookie, with a `/login` page and header logout action.

**Blocked by:** 02: TanStack Start shell, shadcn stone+yellow straight-edge theme, & navigation

**Status:** ready-for-agent

- [ ] Unauthenticated requests to `/`, `/feeds`, `/articles`, and `/history` redirect to `/login`, and unauthenticated calls to protected server functions are rejected.
- [ ] Submitting the workspace password (`APP_PASSWORD`, configured as `sretomorozsk`) on `/login` sets an HMAC-signed HTTP-only session cookie and redirects to `/`.
- [ ] Submitting an incorrect password displays a clear validation error without setting a session cookie.
- [ ] Clicking Logout in the header clears the session cookie and returns the user to `/login`.
- [ ] Automated tests verify cookie signing, verification, and unauthorized rejection.

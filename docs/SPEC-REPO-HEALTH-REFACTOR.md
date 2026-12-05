# Repo Health Refactoring Specification

## Problem Statement

While the RSS Feed Collector application has a passing typecheck and full test suite, static analysis via Fallow (`npx fallow`) shows localized technical debt accumulating across the codebase: a superseded hook file, 24 unused exports, 60 unused type exports, 7 unused `.status` properties on domain error classes, 7 duplicated code blocks across server cores and UI routes, and several high-complexity functions in **Saran** generation, **Saran** export parameter parsing, Cron **Saran** batching, and client-side fan-out. Without addressing these hotspots and establishing a repeatable health check configuration, future changes to **Feed**, **Article**, **Fetch Run**, and **Saran** workflows will carry unnecessary surface area, duplicated logic, and harder-to-maintain control flow.

## Solution

Perform a behavior-preserving refactoring on the `refactor/repo-health` branch that:
1. Removes dead code: deletes the unused fan-out **Saran** hook, unexports internal constants/helpers/types with no external consumers, and removes unused `.status` fields on domain error classes.
2. Eliminates all 7 duplicated code blocks across server core modules and UI routes by extracting focused shared helpers and small reusable UI components/hooks.
3. Decomposes the 4 primary server/library complexity hotspots—**Saran** export parameter parsing, per-**Article** **Saran** generation and list query normalization, Cron **Saran** batch execution, and client-side fan-out **Saran** generation—into smaller, single-purpose helpers with shallow nesting.
4. Adds a committed Fallow configuration (excluding test files from unit-size/complexity thresholds while keeping dead-code and duplication checks strict across application source) and a repeatable `package.json` health check script.

## User Stories

1. As a maintainer, I want the superseded fan-out **Saran** hook file removed, so that no dead module misleads future contributors about how batch **Saran** generation is orchestrated.
2. As a maintainer, I want unused internal constants, helper functions, and type exports unexported across server and library modules, so that module boundaries reflect only their actual public contracts.
3. As a maintainer, I want unused `.status` properties removed from domain error classes (`FeedValidationError`, `DuplicateFeedUrlError`, `FeedNotFoundError`, `ArticleValidationError`, `ArticleNotFoundError`, `UnauthorizedError`, `HistoryValidationError`), so that error classes do not carry dead properties that HTTP handlers never read.
4. As a maintainer, I want the **Fetch Run** Drizzle select-and-join base shared between dashboard and history server cores, so that **Fetch Run** column projections never drift between views.
5. As a maintainer, I want pagination (`page`) and `feedId` query parameter validation shared between history and **Saran** server cores (preserving each domain's specific validation error type), so that integer validation rules stay consistent.
6. As a maintainer, I want the repeated **Saran** table join-and-filter chain inside the Drizzle **Saran** list repository extracted into a shared query helper, so that row queries and count queries always apply identical joins and predicates.
7. As a maintainer, I want the per-**Feed** bulk fetch progress list item shared between the bulk fetch progress toast and the **Feeds** page, so that status rendering (`pending`, `fetching`, `succeeded`, `failed`) is defined once.
8. As a maintainer, I want the `bulkProgressItems` memoization logic shared between the **Feeds** page and the Dashboard page, so that mapping `bulkFeedIds` to progress entries is not duplicated.
9. As a maintainer, I want the **Feed** filter `<select>` control shared between the **Articles** page and the **Saran** page, so that **Feed** filtering UI and accessibility attributes stay uniform.
10. As a maintainer, I want the empty-state and table header shell shared between the **History** page and the **Saran** page, so that paginated data tables share a consistent layout wrapper.
11. As a maintainer, I want **Saran** export parameter parsing decomposed into separate scope-specific helpers (`articles` vs `saran`), so that query validation and normalization have low cyclomatic and cognitive complexity.
12. As a maintainer, I want per-**Article** **Saran** generation decomposed into focused helpers (article eligibility validation, article text extraction, LLM invocation with rate-limit/503/error status mapping, and quote validation/persistence), so that the main orchestration flow reads linearly.
13. As a maintainer, I want **Saran** list query normalization simplified into clean field-level normalizers, so that filter/sort validation is easy to follow.
14. As a maintainer, I want Cron **Saran** batch execution and client-side fan-out **Saran** generation decomposed into smaller helper functions, so that batch pacing, stop-reason handling, and error mapping are isolated and readable.
15. As a maintainer, I want a committed Fallow configuration that preserves the repository's server-function wrapper vs `-core` DI split and excludes test files from complexity/unit-size rules, so that Fallow reports actionable signal without false positives on large test suites.
16. As a maintainer, I want a `package.json` health script to run Fallow consistently, so that dead code, duplication, and complexity regressions can be checked in one command.
17. As a workspace user, I want all existing **Feed**, **Article**, **Fetch Run**, and **Saran** behaviors, UI markup, and HTTP error responses to remain identical after refactoring, so that no regressions are introduced.

## Implementation Decisions

- **Server wrapper vs core DI architecture**: Preserve the existing separation between thin authenticated server-function wrappers and dependency-injected `-core` modules; do not introduce artificial imports between server-function wrappers and their corresponding unit tests.
- **Dead code & error surface cleanup**: Unexport internal symbols that have no external consumers while keeping symbols imported by routes, server wrappers, or unit tests exported. Remove unused `.status` fields on the 7 domain error classes where HTTP handlers already map error instances explicitly, while keeping `SaranServiceUnavailableError.status` (which is asserted by tests and used for upstream status handling).
- **Server core deduplication**:
  - Extract a shared **Fetch Run** base query helper used by both dashboard and history repositories.
  - Extract a shared positive-integer `page` and optional `feedId` validation helper parameterized by an error factory so each domain still throws its own domain error class.
  - Extract a local query-builder helper inside the Drizzle **Saran** list repository for the shared `saran -> articles -> feeds` join and `where` clause.
- **UI & hook deduplication**:
  - Extract a shared bulk-fetch progress list component (allowing minor spacing/truncation class customization via props), a shared helper/hook for deriving `bulkProgressItems`, a shared **Feed** filter select component, and a shared data-table card/empty-state shell component.
  - Preserve all existing DOM structure, ARIA labels, `id` attributes, and CSS classes used by existing component/route tests.
- **Complexity decomposition**:
  - Split **Saran** export parameter parsing into format/scope parsing plus dedicated `articles`-scope and `saran`-scope query builders.
  - Split per-**Article** **Saran** generation into focused internal helpers for eligibility checks, scraping/fallback, LLM error handling + status transitions, and quote filtering/persistence.
  - Split Cron **Saran** batching and client fan-out **Saran** generation into small helpers for per-**Article** execution and stop/abort handling.
- **Fallow configuration & script**:
  - Add a Fallow configuration file tuned for this repository (excluding test files from complexity/large-function rules while keeping dead-code and duplication checks active on application code).
  - Add a `health` script in `package.json` to invoke Fallow.

## Testing Decisions

- **Test philosophy**: Test external behavior at existing module and UI seams; do not test private extracted helpers directly or assert internal refactoring structure.
- **Seams to verify**:
  1. **Server core unit tests** (existing `-core` test suites with in-memory repositories and mocked dependencies): verify all **Feed**, **Article**, **Fetch Run**, **Saran**, **Saran** export, Dashboard, History, Auth, and Cron behaviors remain unchanged.
  2. **Library unit tests**: verify client fan-out **Saran** batching, fan-out fetching, sanitization, SSRF, and date/time utilities.
  3. **Route & component tests** (React Testing Library): verify **Feeds**, **Articles**, **History**, **Saran**, Dashboard, and AppShell UI rendering, filtering, pagination, and progress toasts remain unchanged.
  4. **Static verification**: `pnpm typecheck`, `pnpm test` (all 28 test files / 222 tests), and `npx fallow` / `pnpm health` passing cleanly with zero dead-code or duplication findings in scope.

## Out of Scope

- Splitting or rewriting the large UI route components (`ArticlesPage` and `FeedsPage`).
- Refactoring `ssrf` IP-range helpers or `feed-parser` XML/Atom link extraction utilities.
- Changing any database schema, API contracts, UI copy, or **Saran** generation prompts/business rules.
- Resolving the pre-existing React `act(...)` console warning in `app-shell.test.tsx` unless directly touched by a shared component extraction.

## Further Notes

- Domain terminology in this specification follows `GLOSSARY.md` (**Feed**, **Article**, **Fetch Run**, **Saran**).
- No new ADR is required because this refactoring preserves all existing architectural boundaries (including the server-function wrapper vs `-core` DI split).

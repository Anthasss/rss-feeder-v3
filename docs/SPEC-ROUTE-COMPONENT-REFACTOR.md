# Route & Component Refactoring Specification

## Problem Statement

The five primary UI route files—`src/routes/articles.tsx` (854 lines), `src/routes/feeds.tsx` (804 lines), `src/routes/history.tsx` (412 lines), `src/routes/index.tsx` (386 lines), and `src/routes/saran.tsx` (384 lines)—currently combine TanStack Router configuration, page layout, top-level coordination state, local form/modal state, inline UI sections, and duplicated helper functions in single monolithic files. Separating route layout and coordination from cohesive UI sections and interactive dialogs will make each route easier to read, test, and evolve without changing application behavior.

## Solution

Perform a behavior-preserving UI refactoring as a follow-up after `refactor/repo-health` (`docs/SPEC-REPO-HEALTH-REFACTOR.md`) that:
1. Keeps `XPage` (`ArticlesPage`, `FeedsPage`, `HistoryPage`, `DashboardPage`, `SaranPage`) inside `src/routes/<route>.tsx` as the route definition, loader consumer, layout shell, and top-level coordination owner.
2. Extracts cohesive page sections (filter bars, lists/tables, pagination, summary sections) and interactive dialogs/modals into feature-scoped folders under `src/components/`:
   - `src/components/articles/`
   - `src/components/feeds/`
   - `src/components/history/`
   - `src/components/dashboard/` (for `src/routes/index.tsx`)
   - `src/components/saran/`
3. Pushes local UI/form state and direct `@/server/*` mutations/fetches into the extracted feature components that own them, notifying `XPage` via lightweight `on*` callbacks.
4. Extracts duplicated route-level helpers (`getErrorMessage`, `formatDuration`, and URL helpers such as `toSafeHttpUrl` / `validateHttpUrl`) into `src/lib/` and replaces the duplicated `INPUT_CLASS` constant with a shared `Input` UI primitive in `src/components/ui/input.tsx`.

## User Stories

1. As a maintainer, I want `src/routes/*.tsx` files to focus on route configuration, loader data wiring, layout, and top-level coordination, so that I can understand a page's structure at a glance without scrolling through hundreds of lines of form and modal logic.
2. As a maintainer, I want route-specific components organized into feature folders (`src/components/articles/`, `src/components/feeds/`, `src/components/history/`, `src/components/dashboard/`, `src/components/saran/`), so that `src/components/` stays structured and `src/routes/` remains limited to route definitions and co-located `-*.test.tsx` files.
3. As a maintainer, I want interactive dialogs and sections (such as **Feed** add/edit/delete dialogs and the **Article** detail/Saran modal) to own their local form state, loading/error state, and `@/server/*` calls, so that `XPage` does not carry dozens of unrelated `useState` hooks.
4. As a maintainer, I want duplicated route helpers (`getErrorMessage`, `formatDuration`, URL helpers) and `INPUT_CLASS` centralized in `src/lib/` and `src/components/ui/input.tsx`, so that UI routes share consistent error formatting, duration formatting, URL validation, and input styling.
5. As a workspace user, I want all existing **Feed**, **Article**, **Fetch Run**, **Saran**, and Dashboard behaviors, accessibility attributes, and visual markup to remain identical after refactoring.

## Implementation Decisions

- **Route scope**: Refactor `articles.tsx`, `feeds.tsx`, `history.tsx`, `index.tsx`, and `saran.tsx`. Leave `src/routes/login.tsx` (94 lines) and `src/routes/__root.tsx` (95 lines) unchanged.
- **Folder convention**: Place route-specific extracted components under `src/components/<feature>/` (`articles`, `feeds`, `history`, `dashboard`, `saran`). Keep `src/components/` root for cross-feature shared components (such as `app-shell.tsx`, `data-table-shell.tsx`, `feed-filter-select.tsx`, `bulk-fetch-progress-list.tsx`) and `src/components/ui/` for base primitives.
- **Component granularity**: Extract cohesive sections (filter bars, tables/lists, pagination) and interactive dialogs/modals. Avoid micro-splitting small, non-reused presentational markup into separate files; keep it inside the owning section component.
- **State & server call ownership**:
  - `XPage` in `src/routes/<route>.tsx` owns page-level coordination state (active filters, current page, selected/editing/deleting item, and list state updates) and renders the page layout.
  - Extracted feature components own their internal form/UI state, loading flags, and error banners, call `@/server/*` functions directly, and notify `XPage` via `on*` callbacks (e.g., `onCreated`, `onUpdated`, `onDeleted`, `onSaranUpdated`).
- **Shared utilities & `Input` primitive**:
  - Extract `getErrorMessage`, `formatDuration`, and HTTP URL helpers into `src/lib/`.
  - Add `src/components/ui/input.tsx` to replace repeated `INPUT_CLASS` constants across route files.
- **Sequencing**: Execute this work on a dedicated branch/PR after `refactor/repo-health` lands so the repo-health refactor remains cleanly scoped.

## Testing Decisions

- **Route integration tests**: Keep existing co-located route tests (`src/routes/-articles.test.tsx`, `src/routes/-feeds.test.tsx`, `src/routes/-history.test.tsx`, `src/routes/-index.test.tsx`, `src/routes/-saran.test.tsx`) intact as regression proof against `XPage`. Only adjust test assertions if strictly required by behavior-neutral DOM structure changes, preserving existing accessible roles, labels, and `id` attributes.
- **Utility unit tests**: Add focused unit tests for newly extracted shared helpers in `src/lib/`.
- **Verification**: Run `pnpm typecheck`, `pnpm test`, and `pnpm health` after each route refactoring milestone and before completion.

## Out of Scope

- Refactoring `src/routes/login.tsx` or `src/routes/__root.tsx`.
- Splitting existing `-*.test.tsx` route test files into per-component test files.
- Changing any server-core logic, database schema, API contracts, UI copy, or **Saran** generation rules.

## Further Notes

- Domain terminology in this specification follows `GLOSSARY.md` (**Feed**, **Article**, **Fetch Run**, **Saran**).
- No new ADR is required because `GLOSSARY.md` terminology is unchanged and feature-folder component boundaries are easily reversible.

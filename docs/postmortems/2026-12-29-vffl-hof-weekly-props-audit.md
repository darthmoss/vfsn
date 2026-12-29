- **Date & Feature/Scope:** 2026-12-29 — VFFL Hall of Fame: Weekly Props (`/vffl/hof/weekly-props`) parallel build, Neon SQL views, and interactive UI polish
- **Agents Invoked:** `main-agent`, `db-specialist`, `ui-architect`, `browser`
- **Files Modified:** `src/types/hof-weekly-props.ts`, `src/db/sql/hof_weekly_props_views.sql`, `src/db/schema.ts`, `src/db/queries/hof-weekly-props.ts`, `src/app/vffl/hof/weekly-props/page.tsx`, `src/app/vffl/hof/weekly-props/mockData.ts`, `src/components/NavigationLinks.tsx`, `src/components/vffl/weekly-props/WeeklyPropsHeader.tsx`, `src/components/vffl/weekly-props/WeeklyPropsSubHeader.tsx`, `src/components/vffl/weekly-props/PropsAwardGrid.tsx`, `src/components/vffl/weekly-props/ManagerPropsGrid.tsx`, `src/components/vffl/weekly-props/GoatViewSection.tsx`, `src/components/vffl/weekly-props/PropsBackingModal.tsx`
- **Friction Severity:** Medium (4+ turns resolving Next.js 16.3.5 Turbopack `loading.tsx` / `enqueueModel` crash + 553 KB RSC over-fetch, 1 failed inline Python PowerShell quote, 1 unavailable `chrome_devtools` browser check, and 7 post-delivery UI/copy iterations)

## 1. What Was Done (Verified Against Git)
- **Shared TypeScript Contract (`src/types/hof-weekly-props.ts`):** Defined the view-agnostic contract for `?scope=vffl|red|black`, `?view=props|manager|goat`, `?managerId=`, all 9 Weekly Props awards, 7 Positional GOAT buckets, donut slices (`avgFpts`, `receipts`), backing modal payloads (`prop`, `goat`, `goat-share`), and formatting helpers.
- **Neon PostgreSQL Views (`src/db/sql/hof_weekly_props_views.sql`, deployed & verified):**
  - `vffl.vw_weekly_props_scoped`: Independently recalculates all 9 awards for `'VFFL'` (true 20-team recalculation without summing divisions), `'RED'` (`1368762211`), and `'BLACK'` (`958108829`), filtered to completed games and starters only, joining `vffl.vw_div_power_rankings` for Armchair Architect `wk_opt_fpts` and `is_perfect_opt`.
  - `vffl.vw_weekly_goat_by_position`: Computes weekly highest-scoring starters across `'VFFL'`, `'RED'`, `'BLACK'` × 7 positional buckets (`ALL`, `QB`, `RB`, `WR`, `TE`, `D/ST`, `K`) with `'VFFL'` player-week deduplication (`0` duplicate rows verified).
- **Drizzle Schema & Query Layer (`src/db/schema.ts`, `src/db/queries/hof-weekly-props.ts`):** Added `vfflVwWeeklyPropsScoped` and `vfflVwWeeklyGoatByPosition` via `.view(...).existing()`, and implemented view-scoped `getWeeklyPropsPageData(filters)` querying only the active `?view=` dataset.
- **App Router Page, Components & Navigation (`src/app/vffl/hof/weekly-props/*`, `src/components/vffl/weekly-props/*`, `src/components/NavigationLinks.tsx`):**
  - Built `/vffl/hof/weekly-props` (`force-dynamic` RSC wrapped in `BroadcastLoader`), Scope & View header controls, custom-themed Manager Selector listbox, 3×3 `PropsAwardGrid`, 3-column `ManagerPropsGrid`, `GoatViewSection` with 7 positional podium cards + segmented SVG Positional Share Donut Charts (`avgFpts`, `count > 0` filter, `3.5px` gaps, zero hardcoded hex values verified), and `PropsBackingModal` supporting season-grouped All-Time tables and position-grouped `goat-share` tables.
  - Added the **Weekly Props** link under **Hall of Fame** in `src/components/NavigationLinks.tsx`.
- **What Worked Well:**
  - Defining `src/types/hof-weekly-props.ts` first allowed `db-specialist` and `ui-architect` to execute cleanly in parallel without contract drift.
  - Scoping `db-specialist` to sandbox-safe file/SQL authoring + `npx tsc --noEmit` while the parent ran `BypassSandbox: true` Neon deployment and verification prevented concurrent permission timeouts.
  - Zero hardcoded hex values (`#[0-9a-fA-F]{3,8}\b`) verified across all new UI/route files.

### Claimed vs. Shipped Discrepancies
- `src/app/vffl/hof/weekly-props/loading.tsx` was initially created by `ui-architect` (Step 43) and later deleted by the parent agent (Step 103) to resolve the Turbopack `enqueueModel` crash; its absence from `git status` is intentional and matches all other `/vffl/hof/*` routes.

## 2. Friction Points & Resolutions
### F1: `loading.tsx` vs. `BroadcastLoader` / `useSearchParams()` `enqueueModel` Crash in Next.js 16.3.5 (Turbopack)
- **Trigger/Symptom:** Switching scope filters (`VFFL` → `Red Division` / `Black Division`) threw client `Runtime TypeError: Cannot read properties of null (reading 'enqueueModel')` alongside `[browser] TypeError: Cannot write to a CLOSED writable stream` and `Cannot close a CLOSED writable stream` in `task-63.log` (Steps 65, 102, 104).
- **Root Cause:** `Rule Gap` — `ui-architect` was instructed to create `src/app/vffl/hof/weekly-props/loading.tsx` alongside `BroadcastLoader` and `useSearchParams()` consumers on a `force-dynamic` route; in Next.js 16.3.5 (Turbopack), the route-level `loading.tsx` Suspense boundary unmounts `BroadcastLoader` and header controls mid-Flight-stream on `router.push`, closing the writable stream prematurely.
- **Turn Cost:** 2 user error reports / ~4 turns across Steps 65–106 (wrapping `router.push` in `startTransition` alone did not resolve it).
- **Resolution:** Deleted `src/app/vffl/hof/weekly-props/loading.tsx` (Step 103) to match `/vffl/hof/streaks`, `/vffl/hof/season`, `/vffl/hof/career`, `/vffl/hof/matchups`, and `/vffl/hof/players-lineups`, keeping `BroadcastLoader` mounted during transitions.

### F2: Multi-View RSC Over-Fetching (`553.5 KB` Initial Payload)
- **Trigger/Symptom:** `curl.exe` output in Step 75 showed `GET /vffl/hof/weekly-props?scope=red&view=props` returning `200 553503` bytes because `getWeeklyPropsPageData` in `src/db/queries/hof-weekly-props.ts` (Step 81) unconditionally queried both `vfflVwWeeklyPropsScoped` and `vfflVwWeeklyGoatByPosition` and serialized `propsCards`, `managerView`, and `goatView` on every request.
- **Root Cause:** `Rule Gap` — No rule instructed `db-specialist` to branch multi-view (`?view=`) Server Component queries so inactive tabs are neither queried nor serialized.
- **Turn Cost:** 1 turn (diagnosed and fixed in Step 85 alongside F1).
- **Resolution:** Branched `getWeeklyPropsPageData` on `filters.view` so `"goat"` queries only `vfflVwWeeklyGoatByPosition` and `"props"` / `"manager"` query only `vfflVwWeeklyPropsScoped`, returning empty placeholders for inactive views.

### F3: PowerShell 5.1 Quoting Failure in Inline Python Command
- **Trigger/Symptom:** `.\.venv\Scripts\python.exe -c "..."` failed with `SyntaxError: unterminated string literal (detected at line 1)` in Step 7 due to nested escaped quotes in PowerShell 5.1.
- **Root Cause:** `Rule Violation` — `AGENTS.md` (`PowerShell 5.1 DB & Scratch Scripts`) requires writing a `.py` scratch file instead of passing complex quoted SQL inline via `-c`.
- **Turn Cost:** 1 failed `run_command` call / 1 turn (Steps 7–8).
- **Resolution:** Wrote `scratch/inspect_db.py` in Step 8 and executed it cleanly in Step 13.

### F4: Chrome DevTools Remote Debugging Unavailable for `browser` Subagent
- **Trigger/Symptom:** Invoking `browser` subagent in Step 93 failed in Step 96 with `Could not connect to Chrome via chrome_devtools MCP (Could not find DevToolsActivePort for chrome at C:\Users\mattm\AppData\Local\Google\Chrome\User Data\DevToolsActivePort)`.
- **Root Cause:** `Missing Context` — Chrome was not running with remote debugging enabled (`chrome://inspect/#remote-debugging`) before invoking the `browser` subagent.
- **Turn Cost:** 1 wasted subagent invocation (Steps 93–96).
- **Resolution:** Fell back to inspecting `task-63.log` and `curl.exe` output directly.

### F5: Post-Delivery UI & Copy Iterations (7 User-Requested Refinements)
- **Trigger/Symptom:** After initial delivery (Step 60), the user requested 7 iterative UI/copy refinements across Steps 107–223: (1) 3×3 grid for the 9 Weekly Props cards, (2) Season headers instead of a `Season` column in All-Time modals, (3) `#× Perfect` instead of `#× 100%` for Armchair Architect, (4) remove `Manager`/`Team`/`Division` columns from The GOAT receipts modal, (5) show average points per position in GOAT donut legends, (6) add position-grouped Info (`i`) modal on Positional Share cards and exclude 0-count positions, and (7) add `3.5px` segment gaps and higher-contrast theme-derived donut colors.
- **Root Cause:** `Ambiguous Prompt` — Initial spec left grid column count (3×3 vs 2-col), modal column/grouping details, `#× Perfect` wording, and donut legend/modal behavior underspecified, leading to natural visual polish after live review.
- **Turn Cost:** 7 user-feedback turns (plus 3 minor `edit_file` target-mismatch retries in Steps 134, 201, 214).
- **Resolution:** Applied each refinement cleanly with `npx tsc --noEmit` passing (`0` errors) after each change.

## 3. Diff-Ready Agent & Skill Recommendations
### R1: Forbid `loading.tsx` Alongside `BroadcastLoader` + `useSearchParams()` (Addresses F1)
- **Action Type:** `Add New Rule`
- **Target File(s):** `.agents/agents/ui-architect/agent.md` & `.agents/plugins/vfsn-team/agents/ui-architect.md`
- **Insert Under Section:** `## Core Directives`
- **Patch (Ready for `skill-architect`):**
```markdown
* **No `loading.tsx` Alongside `BroadcastLoader` + `useSearchParams()`:** On `force-dynamic` routes that wrap `useSearchParams()` consumers in `BroadcastLoader`, never create a sibling `loading.tsx` file; in Next.js 16 (Turbopack), a route-level `loading.tsx` Suspense boundary unmounts `BroadcastLoader` and header filter controls mid-stream on `router.push`, triggering `enqueueModel` and closed writable stream errors.
```

### R2: Scope Multi-View Server Component Queries to the Active `?view=` Tab (Addresses F2)
- **Action Type:** `Add New Rule`
- **Target File(s):** `.agents/agents/db-specialist/agent.md` & `.agents/plugins/vfsn-team/agents/db-specialist.md`
- **Insert Under Section:** `## Query Execution Rules`
- **Patch (Ready for `skill-architect`):**
```markdown
* **Scope Multi-View RSC Queries to the Active Tab:** When a page switches between independent `?view=` modes (e.g., `props`, `manager`, `goat`), branch `get*PageData()` on `filters.view` so it queries only the SQL view(s) needed for the active tab and returns empty placeholders for inactive views, avoiding unnecessary Neon queries and oversized RSC Flight payloads.
```

### R3: PowerShell 5.1 Inline Python Quoting (Addresses F3)
- **Action Type:** `No Patch Needed` *(Already covered by `AGENTS.md` -> `PowerShell 5.1 DB & Scratch Scripts`.)*

### R4: Pre-Flight Chrome Remote Debugging Check (Addresses F4)
- **Action Type:** `No Patch Needed` *(Already covered by `.agents/agents/ui-architect/agent.md` & `.agents/plugins/vfsn-team/agents/ui-architect.md` -> `Pre-Flight Chrome Debugging for Visual Checks`.)*

### R5: Post-Delivery Visual & Copy Polish (Addresses F5)
- **Action Type:** `No Patch Needed` *(One-off visual/copy preferences refined interactively after inspecting the live page.)*

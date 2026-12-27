- **Date & Feature/Scope:** 2026-12-26 — Hall of Fame: Players & Lineups parallel build (`/vffl/players-lineups` & `/vffl/hall-of-fame/players-lineups`) + iterative UX/stat polish
- **Agents Invoked:** `main-agent`, `db-specialist` (`bdd7c062-3c31-4edb-83e8-dc9907279823`), `ui-architect` (`b91b9380-d5b2-4d02-9071-e7a6cc229750`)
- **Files Modified:** `src/app/vffl/players-lineups/page.tsx` (M), `src/app/vffl/players-lineups/actions.ts` (??), `src/app/vffl/hall-of-fame/players-lineups/page.tsx` (??), `src/components/vffl/players-lineups/{CategoryBar,HofRecordCard,PlayersLineupsHeader,PlayersLineupsWorkspace,RecordBackingModal,mockData,styles}.ts*` (??), `src/db/queries/hof-players-lineups.ts` (??), `src/types/hof-players-lineups.ts` (??)
- **Friction Severity:** Medium (6 wasted build/command retries + 6 iterative polish turns, including 1 existing rule violation on `First L` manager naming and 3 Windows/Next.js tooling traps; zero regressions shipped)

## 1. What Was Done (Verified Against Git)
- **Shared Contract (`src/types/hof-players-lineups.ts`):** Defined URL-driven filter types/parsers (`league`, `manager`, `nfl`, `position`, `scope`, `window`, `category`, `timeframe`), row/card/modal interfaces, and metadata for all 82 records across 4 categories.
- **Database Query Layer & Server Action (`src/db/queries/hof-players-lineups.ts`, `src/app/vffl/players-lineups/actions.ts`):**
  - Implemented `getHofFilterOptions()`, `getHofPlayersLineupsCards(filters)` (82 records via parameterized Drizzle CTEs against base `vffl.*` tables; no new Neon SQL views created), and lazy-loaded `getRecordBackingData(backingKey, filters)`.
  - Verified live schema nuances: era-specific optimal lineup slots (2023 vs. 2024+), `league_id`-only join on `vffl.leagues`, negative ESPN D/ST `player_id`s (`-?\d+` regex), and exact `stat_id` mappings (`'214'`, `'defensivePlusSpecialTeamsTouchdowns'`, `'defensiveFumbles'`).
  - Applied follow-up fixes verified on disk:
    - Removed trailing period from `getHofFilterOptions()` (`INITCAP(mg.first_name) || ' ' || UPPER(LEFT(mg.last_name, 1))`, line 297).
    - Added `{ key: "team", label: "Team", align: "left" }` to `getPlayerSeasonLog` (line 2043) and `getPlayerCareerBreakdown` (line 2159).
    - Excluded `BE`/`IR` rows where `proj_fpts = 0` and `actual_fpts = 0` from `total_rostered` / `games` for `league_workhorses` (lines 531, 2099).
    - Updated `interceptions_thrown` supplemental text to `${fmtInt(suppA)} att · ${fmtPct(rate, 1)}` (lines 1067–1070) and swapped `Per Game`/`Per Gm` for `INT %` in `getTeamRawCareerBreakdown` (lines 2386–2421) and `getTeamRawSeasonLog` (lines 2496–2525).
- **UI Components (`src/components/vffl/players-lineups/*`, 7 files):**
  - Built `.config-card` header, category bar, grain-adaptive podium cards, lazy-loaded backing modal, workspace with in-memory receipt cache, styles, and mock data.
  - Verified on disk: **0 hardcoded hex matches** (`Select-String "#[0-9a-fA-F]{3,8}"`).
  - Applied follow-up fixes verified on disk: single-row header filters with **Position** converted to `FilterListbox` (`PlayersLineupsHeader.tsx`); `hideTeamAndManager` enabled for `most_career_season_points` and `league_workhorses` (`HofRecordCard.tsx`, lines 430–432); `isYearColumn()` prevents thousands commas on season/year columns (`RecordBackingModal.tsx`, lines 37–51).
- **App Router Wiring (`src/app/vffl/players-lineups/page.tsx`, `src/app/vffl/hall-of-fame/players-lineups/page.tsx`):**
  - Replaced placeholder stub in primary sidebar route `/vffl/players-lineups` with live RSC page and wired alias route `/vffl/hall-of-fame/players-lineups` to import and re-export `PlayersAndLineupsPage` with a literal `export const dynamic = "force-dynamic";`.
- **Verification:** `npx tsc --noEmit` and `npx next build --webpack` exited `0` (verified in parent transcript).

### Claimed vs. Shipped Discrepancies
- **Manager Name Format Drift (`First L.` vs. `First L`):** `src/db/queries/hof-players-lineups.ts` line 126 still defines `MANAGER_NAME_EXPR` with a trailing period (`|| '.'`), whereas `getHofFilterOptions()` (line 297) omits it per the user's later request. The user specifically asked to remove the period in the *Manager dropdown filter*, so the delivered change matches their request, **but** cards and modals now diverge from the dropdown and from `db-specialist/agent.md`'s `First L` rule.
- **Note on Neon DB Views:** The initial prompt referenced SQL views, and the user asked at step 58 whether Neon views were created. The agent accurately disclosed that no new `vffl.vw_*` views were created (Drizzle CTEs query base tables directly), and the user confirmed "No we are good then."

## 2. Friction Points & Resolutions
### F1: Re-exporting `dynamic` Route Segment Config Breaks Next.js/Turbopack Build
- **Trigger/Symptom:** `Error: Next.js can't recognize the exported 'dynamic' field in route. It mustn't be reexported.` at `src/app/vffl/hall-of-fame/players-lineups/page.tsx:1:19` (`export { default, dynamic } from "@/app/vffl/players-lineups/page";`).
- **Root Cause:** `Tool Misuse` — Next.js App Router requires route segment config exports (`dynamic`, `revalidate`, etc.) to be statically analyzable literals declared in the route file itself, not re-exported.
- **Turn Cost:** 1 wasted turn / 1 failed `npm run build`.
- **Resolution:** Rewrote `src/app/vffl/hall-of-fame/players-lineups/page.tsx` to `import PlayersAndLineupsPage from ...; export const dynamic = "force-dynamic"; export default PlayersAndLineupsPage;`.

### F2: Turbopack CSS/PostCSS Worker Crash on Windows + Sandbox Font Fetch Failure
- **Trigger/Symptom:** First `npm run build` (sandboxed) failed on `next/font: Failed to fetch Inter from Google Fonts`; next two `npm run build` / `npx next build` runs (`BypassSandbox: true`) crashed with `FATAL: An unexpected Turbopack error occurred ... [project]/src/app/globals.css [app-client] (css) ... node process exited before we could connect to it with exit code: 0`.
- **Root Cause:** `Rule Gap` — `AGENTS.md` documents `BypassSandbox: true` for Git/DB/API calls, not for Next.js builds fetching Google Fonts or the Windows Turbopack PostCSS worker crash requiring `--webpack`.
- **Turn Cost:** 2 wasted turns / 3 failed build commands.
- **Resolution:** Ran `npx next build --webpack` with `BypassSandbox: true`, which succeeded in 50s.

### F3: PowerShell Inline Script Quoting & Scratch Module Resolution Failures
- **Trigger/Symptom:**
  - Parent step 120 (`node -e`): `CommandNotFoundException` from PowerShell parsing JS regex/backtick characters (`$/g,'')`).
  - `db-specialist` steps 8 & 27 (`npx tsx -e`): `ParserError: Missing type name after '['` / `The ampersand (&) character is not allowed` / `The string is missing the terminator: '`.
  - Parent step 123 (`node .../scratch/check-bye.js`) & `db-specialist` step 14 (`npx tsx .../scratch/inspect.ts`): `Error: Cannot find module '@neondatabase/serverless'`.
  - `db-specialist` step 29: `Error: This function can now be called only as a tagged-template function ... use sql.query(...)`.
  - `db-specialist` step 38: `Error: No database connection string was provided to neon()` because static ESM `import` of `src/db/index.ts` hoisted above `fs.readFileSync('.env.local')`.
- **Root Cause:** `Tool Misuse` — Multiple agents repeatedly attempted inline JS/TS inside PowerShell 5.1 double-quoted strings, ran scratch scripts in `.gemini/antigravity/brain/<id>/scratch/` without `NODE_PATH`, and used hoisted ESM imports / legacy `neon(url)("SQL")` syntax.
- **Turn Cost:** 6 failed `run_command` calls across parent and `db-specialist`.
- **Resolution:** Wrote `.js`/`.ts` files to scratch, resolved modules via `$env:NODE_PATH='c:\GIT\vfsn\node_modules'` (or absolute `node_modules/` path), loaded `.env.local` in shell env before invoking `npx tsx`, and switched to `sql.query(...)`.

### F4: Existing `First L` Manager Name Rule Violated
- **Trigger/Symptom:** User quote: `"In the manager dropdown filter, remove the period following the last initial"`. In `db-specialist` step 6 thinking, it explicitly overrode the existing `First L` rule: `"Existing manager name formatting in database queries misses the trailing period specified in project conventions. Adjusting the query string concatenation to include the period..."`.
- **Root Cause:** `Rule Violation` — Both the parent orchestrator prompt (which wrote `First L.`) and `db-specialist` ignored the existing `Standard First L Manager Name Formatting` rule in `.agents/agents/db-specialist/agent.md`.
- **Turn Cost:** 1 wasted turn / 1 user correction.
- **Resolution:** Removed the trailing period in `getHofFilterOptions()` (`src/db/queries/hof-players-lineups.ts:297`); `MANAGER_NAME_EXPR` (line 126) still appends `'.'` for card/modal rows.

### F5: Minor Data-Formatting & Record-Presentation Misses (Iterative Polish)
- **Trigger/Symptom:** User requested 5 targeted tweaks after visual inspection:
  1. Single-row header filters (`Position` as a dropdown instead of a second-row segmented toggle).
  2. Hide Team/Manager on `most_career_season_points` and `league_workhorses` cards, keep in modal.
  3. Remove comma from `Season` year in `RecordBackingModal.tsx` (`2,024` → `2024`).
  4. Add `Team` column to player career/season backing modals (`getPlayerCareerBreakdown`, `getPlayerSeasonLog`).
  5. Exclude BYE weeks (`BE`/`IR` with `proj_fpts = 0` and `actual_fpts = 0`) from `league_workhorses` total games & start rate.
  6. Show `attempts · INT %` on `interceptions_thrown` supplemental and `INT %` instead of `Per Game` in its modal.
- **Root Cause:** `Rule Gap` — `RecordBackingModal.tsx` ran `toLocaleString("en-US")` on all numeric columns including year integers; the other items were legitimate iterative UX/domain preferences discovered during review.
- **Turn Cost:** 5 user polish turns.
- **Resolution:** All 5 adjustments were implemented cleanly in `PlayersLineupsHeader.tsx`, `HofRecordCard.tsx`, `RecordBackingModal.tsx`, and `hof-players-lineups.ts`.

## 3. Diff-Ready Agent & Skill Recommendations
### R1: Document Windows Next.js Build, Font Fetch & Scratch Script Rules (Addresses F1, F2, F3)
- **Action Type:** `Add New Rule`
- **Target File(s):** `AGENTS.md`
- **Insert Under Section:** `## VFSN Workspace Execution Rules`
- **Patch (Ready for `skill-architect`):**
```markdown
- **Production Builds on Windows (`--webpack` + Sandbox Bypass):** Pass `BypassSandbox: true` for `next build` (so `next/font/google` can reach `fonts.googleapis.com`). If Turbopack panics on `globals.css` / PostCSS worker startup (`node process exited before we could connect to it with exit code: 0`), run `npx next build --webpack`.
- **No Re-Exported Route Segment Configs:** In App Router alias routes, never use `export { default, dynamic } from "..."`. Import the default component and declare `export const dynamic = "force-dynamic";` (or other segment configs) as a literal in the route file itself.
- **PowerShell 5.1 Node/TSX Scratch Scripts:** Never pass multiline JS/TS containing regexes, quotes, `&`, or template backticks to `node -e` / `npx tsx -e` in PowerShell 5.1. Write a file in the scratch directory, load `.env.local` in the shell before invoking `npx tsx` (avoiding ESM import hoisting ahead of env loading), set `$env:NODE_PATH='c:\GIT\vfsn\node_modules'` for scratch scripts outside the repo root, and call `@neondatabase/serverless` via tagged template `` sql`...` `` or `sql.query("...")` rather than `sql("...")`.
```

### R2: Never Format Year/Season Columns With Thousands Commas (Addresses F5)
- **Action Type:** `Tighten Existing Rule`
- **Target File(s):** `.agents/agents/ui-architect/agent.md` & `.agents/plugins/vfsn-team/agents/ui-architect.md`
- **Insert Under Section:** `## Data Contracts & VFFL Formatting (Strict Enforcement)`
- **Patch (Ready for `skill-architect`):**
```diff
-* **Comma-Formatted Cumulative Scores:** Format all cumulative point totals (`points_for`, `points_against`, and multi-week `diff` columns) using `toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })` so 1,000+ scores include comma separators.
+* **Comma-Formatted Cumulative Scores (Never Year Columns):** Format all cumulative point totals (`points_for`, `points_against`, and multi-week `diff` columns) using `toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })` so 1,000+ scores include comma separators. Exclude year/season identifier columns (`season`, `seasonYear`, `season_year`, `year`) from generic `toLocaleString()` formatting so years render as `2024`, never `2,024`.
```

### R3: Tighten `First L` Manager Name Rule (No Trailing Period) (Addresses F4)
- **Action Type:** `Tighten Existing Rule`
- **Target File(s):** `.agents/agents/db-specialist/agent.md` & `.agents/plugins/vfsn-team/agents/db-specialist.md`
- **Insert Under Section:** `## Query Execution Rules`
- **Patch (Ready for `skill-architect`):**
```diff
-* **Standard `First L` Manager Name Formatting:** Never select `vffl.managers.display_name` alone when joining `vffl.managers` directly (it contains ESPN handles like `ESPNFAN...`); always format as `COALESCE(NULLIF(TRIM(CONCAT(INITCAP(TRIM(first_name)), CASE WHEN NULLIF(TRIM(last_name), '') IS NOT NULL THEN ' ' || UPPER(LEFT(TRIM(last_name), 1)) ELSE '' END)), ''), display_name)` to match `First L` in `vw_season_records_base`.
+* **Standard `First L` Manager Name Formatting (No Trailing Period):** Never select `vffl.managers.display_name` alone when joining `vffl.managers` directly (it contains ESPN handles like `ESPNFAN...`), and **never append a trailing period** (e.g., `Matt M`, not `Matt M.`). Always format as `COALESCE(NULLIF(TRIM(CONCAT(INITCAP(TRIM(first_name)), CASE WHEN NULLIF(TRIM(last_name), '') IS NOT NULL THEN ' ' || UPPER(LEFT(TRIM(last_name), 1)) ELSE '' END)), ''), display_name)` across filters, cards, and modals to match `First L` in `vw_season_records_base`.
```

### R4: Document BYE/Inactive Roster-Week Exclusion Signature (Addresses F5)
- **Action Type:** `Add New Rule`
- **Target File(s):** `.agents/agents/db-specialist/agent.md` & `.agents/plugins/vfsn-team/agents/db-specialist.md`
- **Insert Under Section:** `## Query Execution Rules`
- **Patch (Ready for `skill-architect`):**
```markdown
- **BYE-Week Exclusion for Player Start-Rate Denominators:** `vffl.matchup_rosters` has no explicit `is_bye` column. When computing player start-rate denominators (e.g., `league_workhorses`), exclude benched/IR rows where `mr.slot_position IN ('BE', 'IR', 'Bench', '20', '21') AND COALESCE(mr.proj_fpts, 0) = 0 AND COALESCE(mr.actual_fpts, 0) = 0` so BYE and inactive 0/0 weeks do not deflate start rates.
```

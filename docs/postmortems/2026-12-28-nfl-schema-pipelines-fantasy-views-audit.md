- **Date & Feature/Scope:** 2026-12-28 — NFL 2023–2026 Neon schema (`nfl.teams`, `nfl.games`, `nfl.vw_standings`), ESPN Python ingestion pipelines, Tier 1/Tier 3 pipeline wiring, and VFFL-scored NFL fantasy views (`nfl.vw_fantasy_games`, `nfl.vw_fantasy_standings`)
- **Agents Invoked:** `main-agent`, `db-specialist` (subagent), `data-engineer` (subagent)
- **Files Modified:** `src/db/schema.ts`, `scripts/vffl_live_scoring_pipeline.py`, `scripts/vffl_weekly_pipeline.py`, `src/db/sql/migrations/2026-12-28_nfl_schema.sql` (new), `src/db/sql/nfl.vw_standings` (new), `src/db/sql/migrations/2026-12-28_nfl_fantasy_views.sql` (new), `src/db/sql/nfl.vw_fantasy_games` (new), `src/db/sql/nfl.vw_fantasy_standings` (new), `scripts/nfl_teams_extractor.py` (new), `scripts/nfl_games_extractor.py` (new)
- **Friction Severity:** Low (3 failed tool calls from 2 environment/permission hiccups; zero user corrections, zero regressions, and 1:1 parallel contract alignment on first run)

## 1. What Was Done (Verified Against Git)
- **NFL Core Schema & Drizzle ORM (`db-specialist` + parent deployment):**
  - Created `src/db/sql/migrations/2026-12-28_nfl_schema.sql` and documented view `src/db/sql/nfl.vw_standings` defining `nfl` schema, `nfl.teams` (23 columns), `nfl.games` (29 columns + FKs to `nfl.teams`), 4 indexes (`idx_nfl_games_season_type_week`, `idx_nfl_games_home_team_id`, `idx_nfl_games_away_team_id`, `idx_nfl_games_kickoff_at`), and `nfl.vw_standings` with bye-week carry-forward.
  - Updated `src/db/schema.ts` (+159 lines total) exporting `nfl`, `nflTeams`, `nflGames`, `nflVwStandings`, `nflVwFantasyGames`, and `nflVwFantasyStandings` (`.existing()`); `npx tsc --noEmit` passed with exit code 0 after both edits.
- **ESPN Public NFL Extractors (`data-engineer` + parent execution):**
  - Created `scripts/nfl_teams_extractor.py` (32-team conference/division mapping, 4 logo URL variants, `#` hex stripping, raw JSONB payloads, idempotent `ON CONFLICT (id) DO UPDATE`, `--dry-run`/`--timeout`).
  - Created `scripts/nfl_games_extractor.py` (2023–2026 Regular Season `seasontype=2` Weeks 1–18 and Playoffs `seasontype=3` Weeks 1/2/3/5 excluding Pro Bowl Week 4, quarter/OT linescore parsing, `STATUS_SCHEDULED` `NULL` guards, TBD placeholder team ID skipping, and CLI flags).
  - Executed both extractors against Neon PostgreSQL: 32 teams upserted, 1,127 games ingested (0 Pro Bowl rows, 12 TBD 2026 playoff placeholders skipped cleanly), and `nfl.vw_standings` verified (576 rows/season for 2023–2025; 512 rows for 2026).
- **Tier 1 & Tier 3 Pipeline Integration (`main-agent`):**
  - Wired `nfl_games_extractor.py --season <year> --season-type 2 --week <week>` into `scripts/vffl_live_scoring_pipeline.py` (Tier 1) and `nfl_games_extractor.py --season <year>` into `scripts/vffl_weekly_pipeline.py` (Tier 3 Phase 3); `py_compile` passed.
- **NFL × VFFL Fantasy Scoring Views (`main-agent`):**
  - Verified `vffl.player_stats.opponent_id` matches `nfl.games` for 29,883 / 29,883 player-weeks (avoiding the ~30% historical team drift in `vffl.players.nfl_id`), confirmed design choices via `ask_question`, and created/deployed `src/db/sql/migrations/2026-12-28_nfl_fantasy_views.sql`, `src/db/sql/nfl.vw_fantasy_games`, and `src/db/sql/nfl.vw_fantasy_standings` plus `idx_vffl_player_stats_season_week_opp`.
  - Verified Neon output: 256 games/season for 2023–2025 (Weeks 1–17) and 224 games for 2026 (Weeks 1–15), with 544 standings rows/season (2023–2025) and 480 rows (2026).

### Claimed vs. Shipped Discrepancies
- None detected — all claimed changes verified in `git status --short`, `git diff`, and disk inspection.

## 2. Friction Points & Resolutions
### F1: Unsandboxed Permission Prompt Timeouts in Parallel Subagents
- **Trigger/Symptom:** Both parallel subagents hit 60-second permission-prompt timeouts on their unsandboxed network/DB commands:
  - `db-specialist` (step 18): `permission check failed for unsandboxed "$env:NODE_PATH='c:\GIT\vfsn\node_modules'; npx tsx ...\deploy_nfl_ddl.mjs": Permission prompt ... timed out waiting for user response after 60s`
  - `data-engineer` (step 11): `permission check failed for unsandboxed ".\.venv\Scripts\python.exe ...\inspect_espn.py": Permission prompt ... timed out waiting for user response after 60s`
- **Root Cause:** `Rule Gap` — The parent delegated unsandboxed Neon DDL deployment and live ESPN API inspection to concurrent background subagents, whose interactive `BypassSandbox: true` prompts timed out without user attention.
- **Turn Cost:** 0 extra user turns / 2 failed tool calls (~120s combined timeout wait).
- **Resolution:** Both subagents respected the timeout policy, completed all local authoring, unit tests (`verify_nfl_extractors.py`), and `tsc --noEmit` checks cleanly, and handed off to the parent agent, which executed the Neon DDL deployment, extractors, and verification queries interactively.

### F2: Node.js ESM `ERR_MODULE_NOT_FOUND` on Out-of-Repo `.mjs` Scratch Script
- **Trigger/Symptom:** Parent step 15 failed with exit code 1: `Error [ERR_MODULE_NOT_FOUND]: Cannot find package '@neondatabase/serverless' imported from C:\Users\mattm\.gemini\antigravity\brain\18a3d45e-3ffa-4e30-940b-bb9b3bbb50a6\scratch\deploy_nfl_ddl.mjs`.
- **Root Cause:** `Rule Violation` — `db-specialist` handed off `deploy_nfl_ddl.mjs` as "ready-to-run" without noting its `$env:NODE_PATH` + `npx tsx` requirement, and the parent ran it with plain `node` instead of `npx tsx` (contrary to `AGENTS.md`'s `PowerShell 5.1 Node/TSX Scratch Scripts` rule; Node's native ESM loader also ignores `NODE_PATH` for bare specifiers outside the repo root).
- **Turn Cost:** 1 wasted turn / 1 failed `run_command` call.
- **Resolution:** Parent replaced the `.mjs` runner with a Python scratch script (`deploy_nfl_ddl.py`) executed via `.\.venv\Scripts\python.exe` using `psycopg2` + `python-dotenv`, which deployed and verified the DDL cleanly on the first run.

## 3. Diff-Ready Agent & Skill Recommendations
### R1: Keep Unsandboxed Network/DB Execution in Parent During Parallel Subagent Runs (Addresses F1)
- **Action Type:** `Add New Rule`
- **Target File(s):** `AGENTS.md`
- **Insert Under Section:** `## VFSN Workspace Execution Rules`
- **Patch (Ready for `skill-architect`):**
```markdown
- **Parallel Subagent Sandbox Scope:** When delegating work to parallel subagents (`db-specialist`, `data-engineer`), scope subagents to sandbox-safe tasks (file authoring, SQL/schema edits, local unit/syntax tests, `tsc --noEmit`) and run unsandboxed (`BypassSandbox: true`) Neon DDL deployments, live ESPN API fetches, and DB verification scripts from the parent agent after subagents return so concurrent background permission prompts do not time out.
```

### R2: Prefer Python (`psycopg2`) Over Out-of-Repo `.mjs` for Neon Scratch Scripts (Addresses F2)
- **Action Type:** `Tighten Existing Rule`
- **Target File(s):** `AGENTS.md`
- **Insert Under Section:** `## VFSN Workspace Execution Rules`
- **Patch (Ready for `skill-architect`):**
```markdown
- **Before:** `- **PowerShell 5.1 Node/TSX Scratch Scripts:** Never pass multiline JS/TS containing regexes, quotes, `&`, or template backticks to `node -e` / `npx tsx -e` in PowerShell 5.1. Write a file in the scratch directory, load `.env.local` in the shell before invoking `npx tsx` (avoiding ESM import hoisting ahead of env loading), set `$env:NODE_PATH='c:\GIT\vfsn\node_modules'` for scratch scripts outside the repo root, and call `@neondatabase/serverless` via tagged template `` sql`...` `` or `sql.query("...")` rather than `sql("...")`.`
- **After:** `- **PowerShell 5.1 DB & Scratch Scripts:** For ad-hoc Neon DDL deployment or SQL verification scratch scripts outside the repo root, prefer `.\.venv\Scripts\python.exe` with `psycopg2` + `python-dotenv` (no `NODE_PATH` or ESM resolution issues). If a Node/TSX scratch script is required, never pass multiline JS/TS to `node -e` / `npx tsx -e` in PowerShell 5.1 and never run an out-of-repo `.mjs` file importing repo packages with plain `node` (Node's native ESM loader ignores `NODE_PATH`); instead write a `.ts` scratch file, load `.env.local` in the shell, set `$env:NODE_PATH='c:\GIT\vfsn\node_modules'`, run via `npx tsx`, and call `@neondatabase/serverless` via `` sql`...` `` or `sql.query("...")`.`
```

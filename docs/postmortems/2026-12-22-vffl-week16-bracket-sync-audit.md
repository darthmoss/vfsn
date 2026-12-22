- **Date & Feature/Scope:** 2026-12-22 — VFFL Week 16 ESPN playoff bracket sync, stale matchup pruning in `scripts/vffl_box_scores_extractor.py`, and GitHub push (commit `639ed4f`)
- **Agents Invoked:** `main-agent` (operating with `.agents/agents/data-engineer/agent.md`), `postmortem-analyst` (audit subagent)
- **Files Modified:** `scripts/vffl_box_scores_extractor.py`
- **Friction Severity:** Medium (0 wasted user turns and 0 regressions, but 4 failed `run_command` tool calls caused by repeatedly omitting `BypassSandbox: true` on Neon DB and Git write/push commands)

## 1. What Was Done (Verified Against Git)
- **Diagnostic & Pipeline Guidance:** Inspected `scripts/vffl_schedule_extractor.py`, `scripts/vffl_weekly_pipeline.py`, `scripts/vffl_live_scoring_pipeline.py`, and `scripts/vffl_box_scores_extractor.py` to confirm that Week 16 playoff bracket changes only require `vffl_box_scores_extractor.py 2026 16`, and proactively identified that orientation-agnostic upserts would leave stale Week 16 rows in `vffl.matchups` unless pruned.
- **Stale Matchup Pruning (`scripts/vffl_box_scores_extractor.py`, commit `639ed4f` vs. `2e68ecd`):**
  - Verified `onDelete: "cascade"` on `vffl.matchup_rosters.matchup_id` and `vffl.matchup_player_stats.roster_id` in `src/db/schema.ts` (lines 86 and 105).
  - Added `synced_matchup_ids` tracking per league/week (+14/-0 lines) and a guarded `DELETE FROM vffl.matchups WHERE season_year = %s AND league_id = %s AND week = %s AND id <> ALL(%s)` cleanup after each league's upsert loop.
- **Live Sync, Verification & Push:**
  - Executed `.\.venv\Scripts\python.exe scripts\vffl_box_scores_extractor.py 2026 16`, pruning 2 stale matchups in Red Division (`1368762211`) and 2 stale matchups in Black Division (`958108829`).
  - Verified Neon state via a temporary scratch script (`verify_wk16.py`), confirming 10 Week 16 matchups across both divisions.
  - Committed `639ed4f` and pushed `2e68ecd..639ed4f main -> main` to `origin/main` (working tree clean).

### Claimed vs. Shipped Discrepancies
- None detected — all claimed changes, line counts (`+14`), commit hash (`639ed4f`), and Neon sync/verification results match git and disk state.

## 2. Friction Points & Resolutions

### F1: Repeated Omission of `BypassSandbox: true` on Neon PostgreSQL / ESPN API Commands
- **Trigger/Symptom:**
  - Step 24 (`.\.venv\Scripts\python.exe scripts\vffl_box_scores_extractor.py 2026 16`) and Step 33 (`.\.venv\Scripts\python.exe ...\scratch\verify_wk16.py`) both exited with code `1`: `psycopg2.OperationalError: could not translate host name "ep-odd-feather-auqq7x0d-pooler.c-10.us-east-1.aws.neon.tech" to address: Name or service not known`.
- **Root Cause:** `Rule Violation` — Ignored the explicit `BypassSandbox: true` directive already present in `.agents/agents/data-engineer/agent.md` (line 15); Step 24 thinking explicitly noted a perceived conflict with sandbox-first defaults, probed the sandbox anyway, and then repeated the same omission 60 seconds later on `verify_wk16.py` (Step 33).
- **Turn Cost:** 0 wasted user turns / 2 failed `run_command` tool calls.
- **Resolution:** Re-ran both commands with `BypassSandbox: true` (Steps 27 and 35, both exited `0`).

### F2: Sandbox-Blocked Git Write and Push Commands (`git add`/`commit` and `git push`)
- **Trigger/Symptom:**
  - Step 41 (`git add scripts/vffl_box_scores_extractor.py; if ($?) { git commit -m "..." }`) exited with code `1`: `fatal: Unable to create 'C:/GIT/vfsn/.git/index.lock': Permission denied`.
  - Step 45 (`git push origin main`) exited with code `1`: `fatal: unable to access 'https://github.com/darthmoss/vfsn.git/': Could not resolve host: github.com`.
- **Root Cause:** `Rule Gap` — Neither `AGENTS.md` nor the active agent prompt documents that Windows sandbox execution blocks `.git/index.lock` writes and outbound DNS/auth for `git push`, causing two avoidable sandbox failures in sequence.
- **Turn Cost:** 0 wasted user turns / 2 failed `run_command` tool calls.
- **Resolution:** Re-ran both `git add/commit` (Step 43) and `git push origin main` (Step 47) with `BypassSandbox: true` (both exited `0`).

## 3. Diff-Ready Agent & Skill Recommendations

### R1: Keep Existing Neon `BypassSandbox: true` Rule in `data-engineer` Without Duplication (Addresses F1)
- **Action Type:** `No Patch Needed`
- **Target File(s):** `.agents/agents/data-engineer/agent.md` & `.agents/plugins/vfsn-team/agents/data-engineer.md`
- **Insert Under Section:** `## Core Directives & Environment` *(existing rule already present on line 15 / line 23)*
- **Patch (Ready for `skill-architect`):**
```markdown
No patch needed for `data-engineer` — the existing `Neon Network & PowerShell 5.1 Execution` bullet already mandates `BypassSandbox: true` on the first attempt for Neon PostgreSQL and external API commands. Do not duplicate it.
```

### R2: Document Windows Sandbox `BypassSandbox: true` Requirements for Git & External Network Commands in `AGENTS.md` (Addresses F1 & F2)
- **Action Type:** `Add New Rule`
- **Target File(s):** `AGENTS.md`
- **Insert Under Section:** Append below `<!-- END:nextjs-agent-rules -->` (new `## VFSN Workspace Execution Rules` section so `next dev` does not overwrite it)
- **Patch (Ready for `skill-architect`):**
```markdown
## VFSN Workspace Execution Rules

- **Sandbox Bypass for Git Writes & Network Calls:** On Windows in this workspace, the command sandbox blocks outbound DNS/network access and `.git/index.lock` creation. Always pass `BypassSandbox: true` on the first attempt for `git add`/`git commit`/`git push` and for any Python/Node script connecting to Neon PostgreSQL, ESPN APIs, or Gemini APIs.
```

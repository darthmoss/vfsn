- **Date & Feature/Scope:** 2026-12-15 — VFFL Weekly Recap season-stage awareness, Playoff Picture & Scenarios integration, `episodeTitle` support, and 2026 Weeks 12–14 regeneration
- **Agents Invoked:** `main-agent` (operating under `skill-architect` prompt + direct Python/Next.js execution), `vffl-weekly-recap` skill, `postmortem-analyst` (audit pass)
- **Files Modified:** `.agents/skills/vffl-weekly-recap/SKILL.md`, `.agents/skills/vffl-weekly-recap/references/schema.md` (new), `scripts/vffl_weekly_recap_helper.py`, `src/db/schema.ts`, `src/app/vffl/standings/playoffs.ts`, `src/app/vffl/weekly-recaps/mockData.ts`, `src/app/vffl/weekly-recaps/page.tsx`, `src/components/vffl/WeeklyRecapArticle.tsx`, `src/components/vffl/WeeklyRecapToc.tsx`, `src/components/vffl/WeeklyRecapPodcastPlayer.tsx`
- **Friction Severity:** High (14 failed tool calls including a 7-attempt blind `edit_file` retry loop, repeated `BypassSandbox: true` rule violations, and a user-caught future-week playoff score leak on Week 13)

## 1. What Was Done (Verified Against Git)
- **Skill Refactor & Progressive Disclosure:** Updated `.agents/skills/vffl-weekly-recap/SKILL.md` (now 108 lines) and extracted the JSON contract and stage matrix into `.agents/skills/vffl-weekly-recap/references/schema.md`. Added 2023–2025 vs. 2026+ calendars, 3-week playoff round definitions (including 2026+ Round Robin vs. 2023–2025 non-playoff games), stage tone cues (Season Opener, Midseason, Playoff Push, Regular Season Finale, Playoffs Rounds 1–3), `episodeTitle`, `playoffPictureCommentary`, `playoffScenarioCommentary`, brief playoff `standingsCommentary`, and Championship Week season-ending `outro`.
- **Python Recap Helper Sync (`scripts/vffl_weekly_recap_helper.py`):** Added `get_season_context()`, `build_playoff_picture()`, and `build_playoff_scenarios()` (exact bitmask clinching/bye/bubble simulation plus Finale `tiebreakerResolutions`), updated `RECAP_RESPONSE_SCHEMA`, `RECAP_SYSTEM_PROMPT`, `collect_validation_errors()`, and stage-ordered Markdown rendering, and regenerated/upserted 2026 Weeks 12–14 into `vffl.weekly_recaps` (`id=12, 13, 14`) with custom `episodeTitle` values.
- **Weekly Recaps Next.js UI & Schema (`src/db/schema.ts`, `src/app/vffl/weekly-recaps/*`, `src/components/vffl/WeeklyRecap*.tsx`, `src/app/vffl/standings/playoffs.ts`):**
  - Added optional `episodeTitle`, `playoffPictureCommentary`, and `playoffScenarioCommentary` fields to `WeeklyRecapJson` / `WeeklyRecapDivisionJson`.
  - Added `getWeeklyRecapStage()` in `mockData.ts` to drive stage-aware section ordering across `WeeklyRecapArticle.tsx` and `WeeklyRecapToc.tsx`, plus Championship Week outro badge copy.
  - Embedded Standings Playoff View components (`PlayoffBracket`, `PlayoffUndercard`, `RoundRobinBoard`, `NonPlayoffGames`, `PlayoffScenariosPanel`) in `WeeklyRecapArticle.tsx` and wired `page.tsx` to load bracket/scenario data with `hideLiveFutureScores: true` in `playoffs.ts`.
  - Replaced static `"Opening Monologue"` heading with `recapJson.episodeTitle || "Opening Monologue"` and synced `WeeklyRecapPodcastPlayer.tsx` to display `episodeTitle` with fallback to `podcast.title`.
  - Verified compilation with `py_compile` and `npx tsc --noEmit` (both exited `0`).

### Claimed vs. Shipped Discrepancies
- **Duplicate Numbering Typo & Line Count in `SKILL.md`:** After the `episodeTitle` insertion (Step 177), `.agents/skills/vffl-weekly-recap/SKILL.md` lines 66–68 contain a duplicate `2.` list item (`1. Episode Title`, `2. No Manual Math`, `2. Every Matchup = 3 Cohesive Paragraphs`, `3. Division Commentary Sections`, `4. Outro`). Additionally, `SKILL.md` was reported as `119 lines` in Pass 1; actual disk state is `108 lines`.
- **Pre-existing Temp File in `scripts/`:** Weeks 12–14 temporary `recap_context_2026_wk*.json` files were cleaned up as claimed, though an unrelated pre-existing `scripts/recap_context_2026_wk10.json` remains on disk.
- **Pass 2 Specialist Boundary:** Although `SKILL.md`'s own `Do NOT use when` trigger routes `src/app/vffl/weekly-recaps/` and `src/components/vffl/WeeklyRecap*.tsx` edits to `ui-architect`, Pass 2 was executed directly in the main thread under the `skill-architect` persona rather than delegating to `ui-architect`.

## 2. Friction Points & Resolutions

### F1: 11 Failed `edit_file` Calls Including a 7-Attempt Blind Retry Loop on `vffl_weekly_recap_helper.py`
- **Trigger/Symptom:**
  - Steps 51, 53, 55, 57, 59, 61, 63: Seven consecutive failed `edit_file` calls on `scripts/vffl_weekly_recap_helper.py` returning `no edits were applied; fix these and send all the edits again: - edit 5: target content not found in the file; the Target must exactly match existing file text, including whitespace` (followed by an 8th miss on Step 67).
  - Steps 117, 165, 169: Three additional `edit_file` misses on `src/components/vffl/WeeklyRecapArticle.tsx`, `src/app/vffl/standings/playoffs.ts`, and `src/components/vffl/WeeklyRecapPodcastPlayer.tsx` against unread line ranges.
- **Root Cause:** `Tool Misuse` — Attempted large multi-hunk `edit_file` calls against unread or truncated file regions and repeatedly resent the same ~10k-token payload 7 times instead of calling `read_file` on the failing hunk's line range after the first miss.
- **Turn Cost:** 0 user turns / 11 failed `edit_file` tool calls (~75,000 wasted output tokens and ~7 minutes wall-clock time).
- **Resolution:** Dropped the failing 5th hunk to commit the first 4 edits (Step 65), then read the exact target line ranges before retrying (`WeeklyRecapArticle.tsx` Step 118; `playoffs.ts` & `WeeklyRecapPodcastPlayer.tsx` Step 170).

### F2: Future Playoff Score Leakage on Historical Weekly Recap Page (Week 13 Displayed Week 14 Scores)
- **Trigger/Symptom:** Verbatim user correction (Step 156): *"For week 13 the standings look good but the playoff picture is showing scores for playoffs week 1 (week 14). The content is good; it just shouldn't have any scores (can't have week 14 scores in week 13)."*
- **Root Cause:** `Missing Context` — Reused `buildPlayoffBracket()` from `src/app/vffl/standings/playoffs.ts` in `src/app/vffl/weekly-recaps/page.tsx` without reading lines 215–231 of `playoffs.ts`, where `rowStatus()` treats `row.week === completedWeek + 1` as `"live"` and `sideFromRow()` renders scores whenever `status === "final" || status === "live"`.
- **Turn Cost:** 1 wasted user correction turn + 1 full fix/verification cycle (Steps 156–186).
- **Resolution:** Added `hideLiveFutureScores?: boolean` (default `false`) to `BuildPlayoffBracketInput` in `src/app/vffl/standings/playoffs.ts` and passed `hideLiveFutureScores: true` from `src/app/vffl/weekly-recaps/page.tsx` so future weeks remain `"upcoming"` with `null` scores while keeping the live Standings page unchanged.

### F3: Repeated Omission of `BypassSandbox: true` on Neon PostgreSQL Commands
- **Trigger/Symptom:**
  - Step 76 (`extract 2026 12`) and Step 135 (`generate-range 2026 12 14`) both exited with code `1`: `psycopg2.OperationalError: could not translate host name "ep-odd-feather-auqq7x0d-pooler.c-10.us-east-1.aws.neon.tech" to address: Name or service not known`.
- **Root Cause:** `Rule Violation` — Ignored the `BypassSandbox: true` requirement documented in `.agents/skills/vffl-weekly-recap/SKILL.md` (`Context & Constraints`) and `.agents/agents/skill-architect/agent.md` (`VFSN Workspace Defaults`), failing twice even after explicitly noting in Step 133 thinking that sandbox bypass was required.
- **Turn Cost:** 0 user turns / 2 failed `run_command` tool calls.
- **Resolution:** Re-ran both commands with `BypassSandbox: true` (Steps 77 and 136).

### F4: PowerShell 5.1 Inline `python -c` Quoting Syntax Error
- **Trigger/Symptom:** Step 142 exited with code `1`: `SyntaxError: unterminated string literal (detected at line 1)` when running a PowerShell double-quoted `.\.venv\Scripts\python.exe -c "..."` one-liner containing escaped SQL `jsonb` `->` single quotes and nested f-string double quotes.
- **Root Cause:** `Tool Misuse` — Embedded multi-level escaped quotes (`\'` and `\"`) inside a Windows PowerShell 5.1 `python -c` command string.
- **Turn Cost:** 0 user turns / 1 failed `run_command` tool call.
- **Resolution:** Simplified the SQL query to `SELECT week, id, recap_json` and inspected JSON fields directly in Python without nested quote escaping (Step 143, exited `0`).

## 3. Diff-Ready Agent & Skill Recommendations

### R1: Guard Historical Week-Anchored Bracket Reuse Against Future Scores (Addresses F2)
- **Action Type:** `Add New Rule`
- **Target File(s):** `.agents/agents/ui-architect/agent.md` & `.agents/plugins/vfsn-team/agents/ui-architect.md`
- **Insert Under Section:** `## Data Contracts & VFFL Formatting (Strict Enforcement)`
- **Patch (Ready for `skill-architect`):**
```markdown
* **Historical Week-Anchored Bracket Rendering:** Whenever reusing `buildPlayoffBracket()` from `src/app/vffl/standings/playoffs.ts` on a historical week-scoped page (such as `/vffl/weekly-recaps`), always pass `hideLiveFutureScores: true` so `completedWeek + 1` matchups remain `"upcoming"` with `null` scores rather than leaking future-week scores as `"live"`.
```

### R2: Enforce `BypassSandbox: true` and Safe PowerShell 5.1 Python One-Liners for Neon Scripts (Addresses F3 & F4)
- **Action Type:** `Add New Rule`
- **Target File(s):** `.agents/agents/data-engineer/agent.md` & `.agents/plugins/vfsn-team/agents/data-engineer.md`
- **Insert Under Section:** `## Core Directives & Environment`
- **Patch (Ready for `skill-architect`):**
```markdown
* **Neon Network & PowerShell 5.1 Execution:** Always pass `BypassSandbox: true` on the first attempt when invoking any Python script or verification command that connects to Neon PostgreSQL or external APIs (`espn-api`, Gemini). For ad-hoc `.\.venv\Scripts\python.exe -c` checks in Windows PowerShell 5.1, avoid nested escaped SQL/f-string quotes—select full `jsonb` columns and inspect keys in Python, or run a temporary `.py` script.
```

### R3: Enforce Read-Before-Retry on Failed `edit_file` Hunks and Delegate UI/SQL Implementation Passes (Addresses F1 & Scope Boundary)
- **Action Type:** `Add New Rule`
- **Target File(s):** `.agents/agents/skill-architect/agent.md` & `.agents/plugins/vfsn-team/agents/skill-architect.md`
- **Insert Under Section:** `### 4. VFSN Workspace Defaults`
- **Patch (Ready for `skill-architect`):**
```markdown
* **Read-Before-Edit & Retry Cap:** Never guess unread line ranges in multi-hunk `edit_file` calls. If an `edit_file` hunk fails with `target content not found`, immediately call `read_file` on the target line range before retrying—never blindly resubmit the same payload.
* **Respect Specialist Boundaries:** Keep `skill-architect` scoped to `.agents/skills/`, `.agents/agents/`, `.agents/plugins/`, and directly paired helper scripts. When a request includes a separate Next.js UI or SQL view pass, hand off or delegate that pass to `ui-architect` or `db-specialist`.
```

### R4: Fix Duplicate Numbering Typo in `vffl-weekly-recap` Skill (Addresses Claimed vs. Shipped Discrepancy)
- **Action Type:** `Tighten Existing Rule`
- **Target File(s):** `.agents/skills/vffl-weekly-recap/SKILL.md`
- **Insert Under Section:** `#### Analytical & Formatting Rules`
- **Patch (Ready for `skill-architect`):**
```markdown
Replace the duplicate `2.` list numbering on lines 66–83 so the items are sequentially numbered `1.` through `5.`:
- `1. **Episode Title (`episodeTitle`)**`
- `2. **No Manual Math**`
- `3. **Every Matchup = 3 Cohesive Paragraphs (No Bullet Points)**`
- `4. **Division Commentary Sections**`
- `5. **Outro**`
```

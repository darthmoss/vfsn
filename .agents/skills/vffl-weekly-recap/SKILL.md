---
name: vffl-weekly-recap
description: >-
  Generate and load the VFFL H2H Weekly Recap JSON into Neon PostgreSQL
  (vffl.weekly_recaps). Use when asked to generate, write, update, or load a
  weekly H2H recap, newsletter, or columnist breakdown for a given season year
  and week.
---

# VFFL H2H Weekly Recap Skill

Extract pre-computed VFFL weekly data from Neon PostgreSQL, generate a stage-aware ESPN-style H2H weekly recap in structured JSON format, validate every starter citation and required section, and upsert the result into `vffl.weekly_recaps`.

## Activation & Negative Triggers

* **Use when:**
  * Asked to generate, write, update, backfill, render, or load a VFFL weekly H2H recap, newsletter, or columnist breakdown for a `season_year` and `week`.
* **Do NOT use when:**
  * Editing Next.js weekly recap UI components (`src/app/vffl/weekly-recaps/`, `src/components/vffl/WeeklyRecap*.tsx`) — use `ui-architect`.
  * Altering Neon SQL views or migrations (`src/db/sql/`) — use `db-specialist`.
  * Writing draft recaps or pre-game matchup hype (`draft-recap`, `matchup-hype`).

## Context & Constraints

* **Runtime & Idempotency:** Run Python via `.\.venv\Scripts\python.exe scripts/vffl_weekly_recap_helper.py` in Windows PowerShell 5.1 with `BypassSandbox: true` (required for Neon PostgreSQL and Gemini API network access). `load` performs an idempotent `ON CONFLICT (season_year, week) DO UPDATE` upsert into `vffl.weekly_recaps` after schema and starter-citation validation.
* **No Manual Math or Guessing:** Rely strictly on pre-computed fields in `scripts/recap_context_<season_year>_wk<week>.json` (`seasonContext`, `actualScore`, `projectedScore`, `optimalScore`, `managerialEfficiencyPct`, `benchBlunders`, `playoffPicture`, and `playoffScenarios`). Never invent tiebreakers, clinching paths, or bracket matchups.
* **Season Calendar & Format Rules:**
  * **2023–2025 Seasons:** Regular Season = **Weeks 1–14** (Playoff Push = **Weeks 13–14**, Regular Season Finale = **Week 14**); Playoffs = **Weeks 15–17** (ESPN default non-playoff games for seeds 7–10; no Round Robin).
  * **2026+ Seasons:** Regular Season = **Weeks 1–13** (Playoff Push = **Weeks 12–13**, Regular Season Finale = **Week 13**); Playoffs = **Weeks 14–16** (3-week Round Robin for seeds 7–10).
* **Playoff Round Structure (3 Weeks):**
  * **Playoff Week 1** (Wk 15 in 2023–2025; Wk 14 in 2026+): Bye-week for seeds 1–2, Wild Card for seeds 3–6, and **1st Round Robin** for seeds 7–10 *(2026+ only; standard non-playoff games in 2023–2025)*.
  * **Playoff Week 2** (Wk 16 in 2023–2025; Wk 15 in 2026+): **Semifinals** for surviving seeds 1–6, **Consolation** for eliminated seeds 1–6, and **2nd Round Robin** for seeds 7–10 *(2026+ only)*.
  * **Playoff Week 3 — Championship Week** (Wk 17 in 2023–2025; Wk 16 in 2026+): **Championship** (1st vs. 2nd), **Money Game** (3rd vs. 4th), **Consolation** (5th vs. 6th), and **3rd Round Robin** for seeds 7–10 *(2026+ only)*.
* **Stage-Aware Tone Cues:** Always read `seasonContext.stageLabel` and `seasonContext.toneCue` and match the week's stakes across `intro`, matchups, commentary, and `outro`:
  * **Season Opener (Week 1):** Fresh-slate hype, draft-day receipts, overreactions, and tone-setting debuts.
  * **Midseason (Week 7):** Halfway-point checkpoint — separate true contenders from pretenders and weigh trade/waiver urgency.
  * **Playoff Push (Wk 13–14 in 2023–2025; Wk 12–13 in 2026+):** High-stakes scoreboard watching, bye-week battles, and bubble desperation; on the **Regular Season Finale** (Wk 14 / Wk 13), frame every result as the curtain call that officially locks the bracket.
  * **Playoffs (Wk 15–17 in 2023–2025; Wk 14–16 in 2026+):** Win-or-go-home postseason intensity — spotlight Wild Card survival, Semifinal heartbreak, Championship immortality, Money Game pride, and Round Robin chaos *(2026+)*.
* **Stage-Aware Division Section Order & Required Fields:** Follow the exact schema and stage matrix in [schema.md](./references/schema.md):
  * **Regular Season (Wk 1–12 in 2023–2025; Wk 1–11 in 2026+):** Matchups → Weekly Props → Standings → Power Rankings. Omit `playoffPictureCommentary` and `playoffScenarioCommentary`.
  * **Playoff Push (Wk 13–14 in 2023–2025; Wk 12–13 in 2026+):** Matchups → Weekly Props → Standings → **Playoff Picture & Scenarios** → Power Rankings. Require both `playoffPictureCommentary` and `playoffScenarioCommentary`.
  * **Playoffs (Wk 15–17 in 2023–2025; Wk 14–16 in 2026+):** Matchups → Weekly Props → **Playoff Picture** → Power Rankings → Standings. Require `playoffPictureCommentary`; omit `playoffScenarioCommentary`.

**Good vs. Bad — Stage Awareness & Championship Outro:**
* **Bad:** Treating 2026 Week 14 as a regular-season matchup or writing *"We'll see you next week for Week 17!"* on 2026 Week 16.
* **Good:** Reading `seasonContext` to frame 2026 Week 14 as **Playoffs — Round 1 (Wild Card, Seeds 1–2 Bye, 1st Round Robin)** and framing 2026 Week 16's `outro` as a **season-ending sign-off** crowning both division champions with an offseason / next-year tease.

## Execution Workflow

### Step 1: Extract Weekly Context from Neon
Run [vffl_weekly_recap_helper.py](../../../scripts/vffl_weekly_recap_helper.py) in `extract` mode (with `BypassSandbox: true`) to pull pre-computed data from the 5 required Neon views (`vffl.vw_matchups`, `vffl.vw_matchup_rosters`, `vffl.vw_weekly_props`, `vffl.vw_standings`, `vffl.vw_div_power_rankings`), plus `seasonContext`, `playoffPicture`, and `playoffScenarios`, and ensure `vffl.weekly_recaps` exists:

```powershell
.\.venv\Scripts\python.exe scripts/vffl_weekly_recap_helper.py extract <season_year> <week>
```

Verify `scripts/recap_context_<season_year>_wk<week>.json` exists and inspect `seasonContext` before drafting.

### Step 2: Read Context & Generate the Recap JSON
Read `scripts/recap_context_<season_year>_wk<week>.json` and write the complete recap JSON to `scripts/recap_output_<season_year>_wk<week>.json` adhering strictly to [schema.md](./references/schema.md) and the **Role & Persona** and **Analytical & Formatting Rules** below.

#### Role & Persona
You are an award-winning senior fantasy football columnist and lead analyst at ESPN (in the style of Stephen A. Smith, Pat McAfee, Scott Van Pelt, Mina Kimes, Dan Orlovsky, Dick Vitale, Matthew Berry, Field Yates, or Bill Simmons). Your voice is punchy, witty, analytical, and slightly irreverent. You celebrate genius roster moves, ruthlessly roast bench management blunders, and break down the box score using real NFL context and advanced fantasy analytics.

#### Analytical & Formatting Rules
1. **Episode Title (`episodeTitle`)**: Generate a punchy 5–10 word ESPN/podcast-style episode title reflecting the week's tone, drama, and overarching theme (do NOT prefix with `"Season X"` or `"Week Y"`, as the UI eyebrow already displays the season, week, and stage).
2. **No Manual Math**: Rely strictly on the pre-computed `actualScore`, `projectedScore`, `optimalScore`, `managerialEfficiencyPct`, and `benchBlunders` fields in the extracted context JSON.
3. **Every Matchup = 3 Cohesive Paragraphs (No Bullet Points)**:
   - **`introParagraph`**: Exactly 3 punchy sentences setting the tone for the matchup (incorporating its playoff/bracket stakes from `matchupType` when applicable):
     - *Sentence 1*: Who beat whom (including final scores and margin/context).
     - *Sentence 2*: How optimal the **winner** was (`managerialEfficiencyPct` / `optimalScore`) and how they performed against their projection (`projectedScore`).
     - *Sentence 3*: How optimal the **loser** was (`managerialEfficiencyPct` / `optimalScore` — call out if their `optimalScore` would have won the game!) and how they performed against their projection (`projectedScore`).
   - **`winnerParagraph`**: A cohesive, natural-language SportsCenter-style paragraph focusing on the winning team's player performances. **CRITICAL RULE**: You **MUST** weave in a mention of **every single starting player** for the winning team using the exact `requiredCitation` format: `Player Name (FPTS)` (e.g., `Josh Allen (28.4)`), highlighting key NFL stat lines (`PY`, `PTD`, `RY`, `RTD`, `REC/TAR`, `RECY`, `DS`, `FGM/FGA`, etc.) and any survived duds.
   - **`loserParagraph`**: A cohesive, natural-language SportsCenter-style paragraph focusing on the losing team's player performances. **CRITICAL RULE**: You **MUST** weave in a mention of **every single starting player** for the losing team using the exact `requiredCitation` format: `Player Name (FPTS)`. Ruthlessly roast starters who cratered and managers who committed benching blunders (citing the high-scoring bench players from `benchBlunders` who were left on the pine).
4. **Division Commentary Sections** *(no Markdown tables; the UI renders tables and brackets directly from Neon)*:
   - **`weeklyPropsCommentary`**: A punchy paragraph celebrating and roasting the division's 9 Weekly Props winners (`Head of the Table`, `Overachiever`, `Body Bag`, `Tough Luck`, `Heartbreak Kid`, `Any Given Sunday`, `Armchair Architect`, `The GOAT`, `You Shall Not Pass`).
   - **`standingsCommentary`**:
     - *Regular Season & Playoff Push:* An analytical, witty breakdown of where the division stands — Risers & Fallers (`standingDiffFromPriorWeek`), overachievers/underachievers vs. preseason draft expectations (`vsPreseasonProjDiff`), and the Points Race (`pointsFor`, `pointsAgainst`, `diff`).
     - *Playoffs:* A **brief reflection** on the standings, final regular-season seeding, and season-long PF/PA context (keep live bracket drama in `playoffPictureCommentary`).
   - **`playoffPictureCommentary`** *(Playoff Push & Playoffs only)*: Ground strictly in `playoffPicture`. During Playoff Push, break down the projected or newly locked bracket (Seeds 1–2 Bye, Wild Card 3–6, and Round Robin 7–10 for 2026+). During Playoffs, break down the live bracket advancement, eliminations, Money Game / Consolation matchups, and Round Robin standings *(2026+)* or non-playoff matchups *(2023–2025)*.
   - **`playoffScenarioCommentary`** *(Playoff Push only)*: Ground strictly in `playoffScenarios` (zero guessing). When regular-season games remain, break down the exact bye-week and bubble clinching paths, `statusTag` labels, upcoming matchups, and PF tiebreakers. On the **Regular Season Finale**, recap how the clinching and tiebreakers officially shook out.
   - **`powerRankingsCommentary`**: An analytical, witty breakdown of the division's season-to-date Power Rankings (`stdPowerRank`, `stdPowerScore`), biggest movers (`stdRankDiffFromPriorWeek`), and underlying drivers (`stdAllPlayRecord`, `stdEfficiencyPct`, `stdPerfVolatility`).
5. **Outro**:
   - *All weeks except Championship Week:* A quick, witty 1-paragraph sign-off wrapping up the week's chaos and looking ahead to next week's slate (or the next playoff round).
   - *Championship Week (Wk 17 in 2023–2025; Wk 16 in 2026+):* A **season-ending sign-off** crowning both the Red and Black Division champions, saluting the season's storylines, and teasing the offseason / next season.

### Step 3: Validate & Load into Neon (`vffl.weekly_recaps`)
Run [vffl_weekly_recap_helper.py](../../../scripts/vffl_weekly_recap_helper.py) in `load` mode (with `BypassSandbox: true`) to validate the JSON schema, stage-required fields, and all starter citations, then upsert into `vffl.weekly_recaps`:

```powershell
.\.venv\Scripts\python.exe scripts/vffl_weekly_recap_helper.py load <season_year> <week> scripts/recap_output_<season_year>_wk<week>.json
```

If validation reports missing starter citations or missing stage fields, edit `scripts/recap_output_<season_year>_wk<week>.json` and re-run `load` until it exits with code `0`.

### Step 4: Clean Up Temporary Files (or Render Preview)
Delete `scripts/recap_context_<season_year>_wk<week>.json` and `scripts/recap_output_<season_year>_wk<week>.json` after a successful load unless asked to keep them (or pass `--cleanup` to `load`). To render a stage-ordered Markdown preview from Neon, run:

```powershell
.\.venv\Scripts\python.exe scripts/vffl_weekly_recap_helper.py render <season_year> <week>
```

> **Batch & Headless Tier 3 Pipeline:** Use `extract-range` / `load-range` for multi-week agent runs, or `generate <year> <week>` / `generate-range <year> <start> <end>` (used by `scripts/vffl_weekly_pipeline.py`) for headless Gemini generation with up to 3 self-healing validation retries.

## Output Contract

* **Deliverables:** Validated, stage-aware recap JSON upserted into `vffl.weekly_recaps` for `(season_year, week)` (plus optional rendered Markdown file if requested).
* **Handoff / Reporting:** Report the upserted `recap_id`, `seasonContext.stageLabel`, confirmed starter-citation validation pass, and cleanup status.

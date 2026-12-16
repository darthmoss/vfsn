# VFFL Weekly Recap JSON Schema & Stage Field Contract

Save the generated recap JSON to `scripts/recap_output_<season_year>_wk<week>.json` matching this structure.

## Full JSON Schema

```json
{
  "seasonYear": 2026,
  "week": 14,
  "episodeTitle": "Wild Card Whiplash: Upsets, Bench Burns, and Postseason Chaos",
  "intro": [
    "Paragraph 1 of the opening monologue setting the tone across both Red and Black divisions...",
    "Paragraph 2 highlighting overarching themes, parity, blowouts, and heartbreak...",
    "Paragraph 3 (optional 2-3 paragraphs total)..."
  ],
  "redDivision": {
    "leagueName": "Victra - Red Division",
    "matchups": [
      {
        "matchupId": 101,
        "matchupRank": 1,
        "matchupTitle": "Game of the Week",
        "winningTeam": "Winning Team Name",
        "winningManager": "Manager Name",
        "winningScore": 134.5,
        "losingTeam": "Losing Team Name",
        "losingManager": "Manager Name",
        "losingScore": 118.2,
        "margin": 16.3,
        "introParagraph": "Sentence 1 (who beat whom). Sentence 2 (winner optimality & vs projection). Sentence 3 (loser optimality & vs projection).",
        "winnerParagraph": "Cohesive paragraph weaving in every starting player for the winning team in 'Player Name (FPTS)' format with key NFL stat lines.",
        "loserParagraph": "Cohesive paragraph weaving in every starting player for the losing team in 'Player Name (FPTS)' format plus bench blunder roasts."
      }
    ],
    "weeklyPropsCommentary": "Commentary on Red Division Weekly Props...",
    "standingsCommentary": "Commentary on Red Division Standings (brief reflection during Playoffs)...",
    "playoffPictureCommentary": "Required during Playoff Push & Playoffs. Omit or set null in earlier regular-season weeks.",
    "playoffScenarioCommentary": "Required during Playoff Push (live clinching/bye/bubble scenarios, or Finale tiebreaker/clinching recap). Omit or set null in earlier regular-season weeks and Playoffs.",
    "powerRankingsCommentary": "Commentary on Red Division Season-to-Date Power Rankings and rank movement..."
  },
  "blackDivision": {
    "leagueName": "Victra - Black Division",
    "matchups": [],
    "weeklyPropsCommentary": "Commentary on Black Division Weekly Props...",
    "standingsCommentary": "Commentary on Black Division Standings (brief reflection during Playoffs)...",
    "playoffPictureCommentary": "Required during Playoff Push & Playoffs. Omit or set null in earlier regular-season weeks.",
    "playoffScenarioCommentary": "Required during Playoff Push. Omit or set null in earlier regular-season weeks and Playoffs.",
    "powerRankingsCommentary": "Commentary on Black Division Season-to-Date Power Rankings and rank movement..."
  },
  "outro": "1-paragraph sign-off wrapping up the week and looking ahead (or season-ending championship sign-off + offseason tease on Championship Week)."
}
```

> **Note:** In `matchups`, `winningManager` / `losingManager` (or legacy `winningMgr` / `losingMgr`) are accepted by the UI; use `winningManager`, `losingManager`, and `margin` to match `scripts/vffl_weekly_recap_helper.py` (`RECAP_RESPONSE_SCHEMA`).

## Stage-to-Field & Section Order Matrix

| Season Phase | 2023–2025 Weeks | 2026+ Weeks | Division Section Order | `playoffPictureCommentary` | `playoffScenarioCommentary` | `standingsCommentary` | `outro` |
| :--- | :---: | :---: | :--- | :---: | :---: | :--- | :--- |
| **Regular Season** | 1–12 | 1–11 | Matchups → Weekly Props → Standings → Power Rankings | Omit / `null` | Omit / `null` | Full standings, risers/fallers, PF/PA, preseason diff | Standard next-week lookahead |
| **Playoff Push** | 13–14 | 12–13 | Matchups → Weekly Props → Standings → Playoff Picture & Scenarios → Power Rankings | **Required** | **Required** *(live paths before Finale; tiebreaker/clinching wrap on Finale)* | Full standings, risers/fallers, PF/PA, preseason diff | Playoff-race urgency / bracket-locked hype (Finale) |
| **Playoffs** | 15–17 | 14–16 | Matchups → Weekly Props → Playoff Picture → Power Rankings → Standings | **Required** | Omit / `null` | **Brief reflection** on standings & season-long PF/PA | Next playoff round lookahead *(Rounds 1–2)*; **Season-ending sign-off** crowning both champs + offseason tease *(Championship Week)* |

## Pre-Computed Context Payload (`recap_context_<year>_wk<week>.json`)

`scripts/vffl_weekly_recap_helper.py extract` populates these fields so the writer **never guesses**:

* **`seasonContext`**:
  * `seasonPhase`: `"regular_season"` | `"playoff_push"` | `"playoffs"`
  * `stageLabel`: e.g., `"Season Opener"`, `"Regular Season"`, `"Midseason"`, `"Playoff Push"`, `"Regular Season Finale"`, `"Playoffs — Round 1 (Wild Card)"`, `"Playoffs — Round 2 (Semifinals)"`, `"Playoffs — Round 3 (Championship Week)"`
  * `toneCue`: Exact editorial tone instruction for this week.
  * `regularSeasonEndWeek`, `playoffStartWeek`, `playoffEndWeek`, `playoffRound` (`1` | `2` | `3` | `null`), `isRegularSeasonFinale`, `isPlayoffWeek`, `isChampionshipWeek`, `hasRoundRobin` (`true` for 2026+, `false` for 2023–2025), `sectionOrder`.
* **`redDivision.playoffPicture` & `blackDivision.playoffPicture`** *(populated in Playoff Push & Playoffs)*:
  * `isProjected`: `true` before the Finale locks seeds; `false` once regular-season seeds are locked.
  * `seeds`: Top 6 seeds (`1`–`6`) and bottom 4 (`7`–`10`) with team, manager, record, PF.
  * `rounds`: Structured matchups for `week1` (Bye Week 1–2, Wild Card 3–6), `week2` (Semifinals, Consolation), and `week3` (Championship 1st/2nd, Money Game 3rd/4th, Consolation 5th/6th).
  * `roundRobin` *(2026+ only)*: Standings and 3-round matchups for seeds 7–10 (`1st`/`2nd`/`3rd Round Robin`).
  * `nonPlayoffGames` *(2023–2025 only)*: Standard ESPN non-playoff matchups during playoff weeks.
* **`redDivision.playoffScenarios` & `blackDivision.playoffScenarios`** *(populated in Playoff Push)*:
  * When regular-season games remain (`weeksRemaining > 0`): exact bitmask-simulated `byeRace` and `playoffBubble` scenarios (`statusTag`, `upcomingMatchups`, `primaryPath`, `secondaryPath`, `tiebreakers`, `openByeSpots`, `openPlayoffSpots`).
  * On the Regular Season Finale (`weeksRemaining === 0`): `isFinaleRecap: true`, locked `clinchedByes` (Seeds 1–2), `clinchedWildCard` (Seeds 3–6), `eliminated` (Seeds 7–10), and `tiebreakerResolutions` (any tied W-L records resolved by Points For).

import os
import sys
import json
import time
import requests
import psycopg2
from psycopg2.extras import RealDictCursor
from dotenv import load_dotenv

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
load_dotenv(dotenv_path=os.path.join(SCRIPT_DIR, "..", ".env.local"))

BENCH_SLOTS = {"BE", "IR", "Bench", "20", "21"}
STARTER_SLOT_ORDER = {
    "QB": 1,
    "RB": 2,
    "WR": 3,
    "TE": 4,
    "RB/WR/TE": 5,
    "FLEX": 5,
    "D/ST": 6,
    "K": 7,
}
ROUND_ROBIN_START_SEASON = 2026
ROUND_ROBIN_MATCHUP_TYPES = {
    "1st Round Robin",
    "2nd Round Robin",
    "3rd Round Robin",
}


def get_season_context(year, week):
    """Compute canonical VFFL season stage, tone cue, playoff round, and section order."""
    reg_end = 14 if year <= 2025 else 13
    playoff_start = reg_end + 1
    playoff_end = playoff_start + 2
    playoff_push_start = reg_end - 1
    has_round_robin = year >= ROUND_ROBIN_START_SEASON

    is_playoff_week = playoff_start <= week <= playoff_end
    is_playoff_push = playoff_push_start <= week <= reg_end
    is_regular_season_finale = week == reg_end
    playoff_round = (week - playoff_start + 1) if is_playoff_week else None
    is_championship_week = week == playoff_end

    if is_playoff_week:
        season_phase = "playoffs"
        section_order = [
            "matchups",
            "weeklyProps",
            "playoffPicture",
            "powerRankings",
            "standings",
        ]
    elif is_playoff_push:
        season_phase = "playoff_push"
        section_order = [
            "matchups",
            "weeklyProps",
            "standings",
            "playoffPictureAndScenarios",
            "powerRankings",
        ]
    else:
        season_phase = "regular_season"
        section_order = [
            "matchups",
            "weeklyProps",
            "standings",
            "powerRankings",
        ]

    rr_note = (
        "1st/2nd/3rd Round Robin for seeds 7-10"
        if has_round_robin
        else "standard non-playoff matchups for seeds 7-10 (no Round Robin in 2023-2025)"
    )

    if week == 1:
        stage_label = "Season Opener"
        tone_cue = (
            "Fresh-slate Season Opener energy: celebrate opening-week statements, "
            "deliver draft-day receipts, lean into playful Week 1 overreactions, and set the season's storylines."
        )
    elif week == 7:
        stage_label = "Midseason"
        tone_cue = (
            "Midseason checkpoint (Week 7): separate true contenders from pretenders, "
            "highlight surprising risers and frauds, and dial up trade/waiver-wire urgency."
        )
    elif is_regular_season_finale:
        stage_label = "Regular Season Finale"
        tone_cue = (
            f"Regular Season Finale (Week {week}): curtain-call drama! Frame every matchup as the final "
            "regular-season verdict that officially locks the playoff bracket, bye weeks (Seeds 1-2), "
            "Wild Card seeds (3-6), and tiebreaker heartbreaks."
        )
    elif is_playoff_push:
        stage_label = "Playoff Push"
        tone_cue = (
            f"Playoff Push (Week {week} of {reg_end}): high-stakes scoreboard watching, bye-week battles, "
            "and bubble desperation with the regular season nearly over. Spotlight exact clinching paths and PF tiebreakers."
        )
    elif playoff_round == 1:
        stage_label = "Playoffs — Round 1 (Wild Card)"
        tone_cue = (
            f"Postseason kickoff (Playoff Week 1 / Week {week}): win-or-go-home Wild Card drama for Seeds 3-6, "
            "Bye-week exhibition watch for Seeds 1-2, and "
            + ("1st Round Robin chaos for Seeds 7-10." if has_round_robin else "non-playoff matchups for Seeds 7-10.")
        )
    elif playoff_round == 2:
        stage_label = "Playoffs — Round 2 (Semifinals)"
        tone_cue = (
            f"Semifinals Sunday (Playoff Week 2 / Week {week}): championship-ticket stakes for the four surviving Seeds 1-6, "
            "Consolation pride for eliminated Seeds 1-6, and "
            + ("2nd Round Robin battles for Seeds 7-10." if has_round_robin else "non-playoff matchups for Seeds 7-10.")
        )
    elif playoff_round == 3:
        stage_label = "Playoffs — Round 3 (Championship Week)"
        tone_cue = (
            f"Championship Week (Playoff Week 3 / Week {week}): ultimate trophy immortality in the Championship (1st vs 2nd), "
            "cash on the line in the Money Game (3rd vs 4th), Consolation finish (5th vs 6th), and "
            + ("3rd Round Robin finale for Seeds 7-10. " if has_round_robin else "final non-playoff matchups for Seeds 7-10. ")
            + "Make the outro a celebratory season-ending sign-off crowning both division champions with an offseason/next-year tease."
        )
    else:
        stage_label = "Regular Season"
        tone_cue = (
            f"Regular Season (Week {week} of {reg_end}): classic weekly ESPN SportsCenter breakdown "
            "highlighting matchups, roster management, standings movement, and power-ranking trends."
        )

    return {
        "seasonYear": year,
        "week": week,
        "seasonPhase": season_phase,
        "stageLabel": stage_label,
        "toneCue": tone_cue,
        "regularSeasonWeeks": f"1-{reg_end}",
        "regularSeasonEndWeek": reg_end,
        "playoffWeeks": f"{playoff_start}-{playoff_end}",
        "playoffStartWeek": playoff_start,
        "playoffEndWeek": playoff_end,
        "playoffPushWeeks": f"{playoff_push_start}-{reg_end}",
        "isPlayoffPush": is_playoff_push,
        "isRegularSeasonFinale": is_regular_season_finale,
        "isPlayoffWeek": is_playoff_week,
        "playoffRound": playoff_round,
        "isChampionshipWeek": is_championship_week,
        "hasRoundRobin": has_round_robin,
        "nonPlayoffFormatNote": rr_note,
        "sectionOrder": section_order,
        "requiresPlayoffPictureCommentary": is_playoff_push or is_playoff_week,
        "requiresPlayoffScenarioCommentary": is_playoff_push,
    }


def build_playoff_picture(cur, year, week, league_id, league_name, season_ctx):
    """Build exact bracket, seed, playoff matchup, and Round Robin (2026+) context with zero guessing."""
    reg_end = season_ctx["regularSeasonEndWeek"]
    playoff_start = season_ctx["playoffStartWeek"]
    playoff_end = season_ctx["playoffEndWeek"]
    has_rr = season_ctx["hasRoundRobin"]
    seed_week = min(week, reg_end)
    is_projected = week < reg_end

    cur.execute(
        """
        SELECT
            standing,
            manager_id,
            team_name,
            manager_name,
            wins,
            losses,
            ties,
            points_for,
            points_against
        FROM vffl.vw_standings
        WHERE season_year = %s AND league_id = %s AND week = %s
        ORDER BY standing ASC;
        """,
        (year, league_id, seed_week),
    )
    seed_rows = cur.fetchall()
    seed_by_mgr = {}
    seeds = []
    for r in seed_rows:
        s_num = int(r["standing"])
        if s_num <= 2:
            tier = "Bye (Seeds 1-2)"
        elif s_num <= 6:
            tier = "Wild Card (Seeds 3-6)"
        else:
            tier = "Round Robin (Seeds 7-10)" if has_rr else "Non-Playoff (Seeds 7-10)"
        entry = {
            "seed": s_num,
            "managerId": r["manager_id"],
            "teamName": r["team_name"],
            "managerName": r["manager_name"],
            "record": f"{r['wins']}-{r['losses']}-{r['ties']}" if r.get("ties") else f"{r['wins']}-{r['losses']}",
            "pointsFor": round(float(r.get("points_for") or 0.0), 2),
            "tier": tier,
        }
        seeds.append(entry)
        seed_by_mgr[r["manager_id"]] = entry

    by_seed = {s["seed"]: s for s in seeds}
    projected_round1 = []
    if all(k in by_seed for k in (1, 2, 3, 4, 5, 6)):
        projected_round1 = [
            {
                "matchupType": "Bye Week",
                "label": "Seeds 1-2 Bye Week Exhibition",
                "topSeed": by_seed[1],
                "bottomSeed": by_seed[2],
            },
            {
                "matchupType": "Wild Card",
                "label": "Wild Card Game A (Seed 3 vs Seed 6)",
                "topSeed": by_seed[3],
                "bottomSeed": by_seed[6],
            },
            {
                "matchupType": "Wild Card",
                "label": "Wild Card Game B (Seed 4 vs Seed 5)",
                "topSeed": by_seed[4],
                "bottomSeed": by_seed[5],
            },
        ]

    # Fetch actual playoff-week matchups from Neon
    cur.execute(
        """
        SELECT
            vm.matchup_id,
            vm.week,
            vm.matchup_type,
            vm.home_team,
            vm.home_mgr,
            vm.home_score,
            vm.away_team,
            vm.away_mgr,
            vm.away_score,
            m.home_manager_id,
            m.away_manager_id
        FROM vffl.vw_matchups vm
        JOIN vffl.matchups m ON vm.matchup_id = m.id
        WHERE vm.season_year = %s
          AND m.league_id = %s
          AND vm.week >= %s
          AND vm.week <= %s
        ORDER BY vm.week ASC, vm.matchup_id ASC;
        """,
        (year, league_id, playoff_start, playoff_end),
    )
    po_matchups = cur.fetchall()

    rounds = {"week1": [], "week2": [], "week3": []}
    rr_stats = {}
    if has_rr:
        for s in seeds:
            if s["seed"] >= 7:
                rr_stats[s["managerId"]] = {
                    "seed": s["seed"],
                    "managerId": s["managerId"],
                    "teamName": s["teamName"],
                    "managerName": s["managerName"],
                    "wins": 0,
                    "losses": 0,
                    "ties": 0,
                    "pointsFor": 0.0,
                    "pointsAgainst": 0.0,
                }

    rr_games = []
    non_playoff_games = []

    for pm in po_matchups:
        w = int(pm["week"])
        round_num = w - playoff_start + 1
        round_key = f"week{round_num}"
        m_type = pm.get("matchup_type") or ""
        h_id = pm["home_manager_id"]
        a_id = pm["away_manager_id"]
        h_seed = seed_by_mgr.get(h_id, {}).get("seed")
        a_seed = seed_by_mgr.get(a_id, {}).get("seed")
        is_completed = w <= week
        h_score = round(float(pm["home_score"] or 0.0), 2) if is_completed else None
        a_score = round(float(pm["away_score"] or 0.0), 2) if is_completed else None

        winner_team = None
        if is_completed and h_score is not None and a_score is not None:
            if h_score > a_score:
                winner_team = pm["home_team"]
            elif a_score > h_score:
                winner_team = pm["away_team"]
            else:
                winner_team = "Tie"

        game_obj = {
            "matchupId": pm["matchup_id"],
            "week": w,
            "roundNumber": round_num,
            "matchupType": m_type,
            "status": "final" if is_completed else "upcoming",
            "homeTeam": pm["home_team"],
            "homeManager": pm["home_mgr"],
            "homeSeed": h_seed,
            "homeScore": h_score,
            "awayTeam": pm["away_team"],
            "awayManager": pm["away_mgr"],
            "awaySeed": a_seed,
            "awayScore": a_score,
            "winnerTeam": winner_team,
        }

        is_rr_game = has_rr and (
            m_type in ROUND_ROBIN_MATCHUP_TYPES
            or (h_seed is not None and a_seed is not None and h_seed >= 7 and a_seed >= 7)
        )
        is_non_playoff = (not has_rr) and (
            h_seed is not None and a_seed is not None and h_seed >= 7 and a_seed >= 7
        )

        if is_rr_game:
            rr_games.append(game_obj)
            if is_completed and h_id in rr_stats and a_id in rr_stats:
                rr_stats[h_id]["pointsFor"] = round(rr_stats[h_id]["pointsFor"] + h_score, 2)
                rr_stats[h_id]["pointsAgainst"] = round(rr_stats[h_id]["pointsAgainst"] + a_score, 2)
                rr_stats[a_id]["pointsFor"] = round(rr_stats[a_id]["pointsFor"] + a_score, 2)
                rr_stats[a_id]["pointsAgainst"] = round(rr_stats[a_id]["pointsAgainst"] + h_score, 2)
                if h_score > a_score:
                    rr_stats[h_id]["wins"] += 1
                    rr_stats[a_id]["losses"] += 1
                elif a_score > h_score:
                    rr_stats[a_id]["wins"] += 1
                    rr_stats[h_id]["losses"] += 1
                else:
                    rr_stats[h_id]["ties"] += 1
                    rr_stats[a_id]["ties"] += 1
        elif is_non_playoff:
            non_playoff_games.append(game_obj)
        else:
            if round_key in rounds:
                rounds[round_key].append(game_obj)

    rr_standings = []
    if has_rr and rr_stats:
        sorted_rr = sorted(
            rr_stats.values(),
            key=lambda x: (-x["wins"], -x["ties"], -x["pointsFor"], x["seed"]),
        )
        for idx, row in enumerate(sorted_rr, start=1):
            rr_standings.append(
                {
                    "rank": idx,
                    "seed": row["seed"],
                    "teamName": row["teamName"],
                    "managerName": row["managerName"],
                    "record": f"{row['wins']}-{row['losses']}-{row['ties']}" if row["ties"] else f"{row['wins']}-{row['losses']}",
                    "pointsFor": row["pointsFor"],
                    "pointsAgainst": row["pointsAgainst"],
                }
            )

    picture = {
        "leagueName": league_name,
        "isProjected": is_projected,
        "seedWeek": seed_week,
        "roundWeeks": [playoff_start, playoff_start + 1, playoff_end],
        "seeds": seeds,
        "projectedRound1Matchups": projected_round1 if (is_projected or week == reg_end) else [],
        "rounds": rounds,
    }
    if has_rr:
        picture["roundRobin"] = {
            "standings": rr_standings,
            "games": rr_games,
        }
    else:
        picture["nonPlayoffGames"] = non_playoff_games

    return picture


def build_playoff_scenarios(cur, year, week, league_id, standings_rows_for_div, season_ctx):
    """Compute exact clinching/bye/bubble scenarios (or Finale tiebreaker wrap) via bitmask simulation."""
    reg_end = season_ctx["regularSeasonEndWeek"]
    weeks_remaining = max(0, reg_end - week)

    teams = []
    idx_by_mgr = {}
    for idx, s in enumerate(standings_rows_for_div):
        w = int(s.get("wins") or 0)
        l = int(s.get("losses") or 0)
        t = int(s.get("ties") or 0)
        pf = round(float(s.get("points_for") or 0.0), 2)
        rec = f"{w}-{l}-{t}" if t > 0 else f"{w}-{l}"
        teams.append(
            {
                "idx": idx,
                "managerId": s["manager_id"],
                "standing": int(s["standing"]),
                "teamName": s["team_name"],
                "managerName": s["manager_name"],
                "wins": w,
                "losses": l,
                "ties": t,
                "effWins": w + 0.5 * t,
                "pointsFor": pf,
                "record": rec,
            }
        )
        idx_by_mgr[s["manager_id"]] = idx

    # Case B: Regular Season Finale (0 games left) -> how clinching & tiebreakers shook out
    if weeks_remaining == 0:
        by_record = {}
        for tm in teams:
            by_record.setdefault(tm["record"], []).append(tm)
        tiebreakers = []
        for rec, group in by_record.items():
            if len(group) > 1:
                ordered = sorted(group, key=lambda x: x["standing"])
                seeds_in_group = [x["standing"] for x in ordered]
                boundary = None
                if any(s <= 2 for s in seeds_in_group) and any(s > 2 for s in seeds_in_group):
                    boundary = "Decided Bye Week cutoff (Seed 2 vs Seed 3)"
                elif any(s <= 6 for s in seeds_in_group) and any(s > 6 for s in seeds_in_group):
                    boundary = "Decided Playoff cutoff (Seed 6 vs Seed 7)"
                tiebreakers.append(
                    {
                        "record": rec,
                        "boundaryImpact": boundary,
                        "teamsOrderedByPF": [
                            {
                                "seed": x["standing"],
                                "teamName": x["teamName"],
                                "managerName": x["managerName"],
                                "pointsFor": x["pointsFor"],
                            }
                            for x in ordered
                        ],
                    }
                )
        return {
            "isFinaleRecap": True,
            "weeksRemaining": 0,
            "clinchedByes": [
                {"seed": t["standing"], "teamName": t["teamName"], "managerName": t["managerName"], "record": t["record"], "pointsFor": t["pointsFor"]}
                for t in teams if t["standing"] <= 2
            ],
            "clinchedWildCard": [
                {"seed": t["standing"], "teamName": t["teamName"], "managerName": t["managerName"], "record": t["record"], "pointsFor": t["pointsFor"]}
                for t in teams if 3 <= t["standing"] <= 6
            ],
            "eliminated": [
                {"seed": t["standing"], "teamName": t["teamName"], "managerName": t["managerName"], "record": t["record"], "pointsFor": t["pointsFor"]}
                for t in teams if t["standing"] >= 7
            ],
            "tiebreakerResolutions": tiebreakers,
        }

    # Case A: Remaining regular-season games exist (Playoff Push before Finale)
    cur.execute(
        """
        SELECT week, home_manager_id, away_manager_id
        FROM vffl.matchups
        WHERE season_year = %s
          AND league_id = %s
          AND week > %s
          AND week <= %s
        ORDER BY week ASC, id ASC;
        """,
        (year, league_id, week, reg_end),
    )
    rem_rows = cur.fetchall()
    sim_games = []
    for r in rem_rows:
        h_idx = idx_by_mgr.get(r["home_manager_id"])
        a_idx = idx_by_mgr.get(r["away_manager_id"])
        if h_idx is not None and a_idx is not None:
            sim_games.append({"week": int(r["week"]), "homeIdx": h_idx, "awayIdx": a_idx})

    num_games = len(sim_games)
    if num_games == 0 or num_games > 15:
        return {
            "isFinaleRecap": False,
            "weeksRemaining": weeks_remaining,
            "note": f"Exact simulation skipped ({num_games} remaining games found).",
            "byeRace": [],
            "playoffBubble": [],
        }

    n_teams = len(teams)
    total_masks = 1 << num_games

    # Precompute team outcomes for top-2 (BYE) and top-6 (PLAYOFFS)
    def evaluate_cutoff(cutoff_k):
        clinched = []
        eliminated = []
        contenders = []

        for t_idx in range(n_teams):
            tm = teams[t_idx]
            team_game_indices = [
                gi for gi, g in enumerate(sim_games)
                if g["homeIdx"] == t_idx or g["awayIdx"] == t_idx
            ]
            max_wins_add = len(team_game_indices)
            any_in_or_tie = False
            all_clean_in = True
            win_out_all_clean = True
            win_out_any_in_or_tie = False
            win_out_all_in_with_pf = True
            loss_any_in_or_tie = False
            tie_rivals = set()

            for mask in range(total_masks):
                eff = [x["effWins"] for x in teams]
                wins_added = 0
                for gi, g in enumerate(sim_games):
                    home_wins = bool((mask >> gi) & 1)
                    winner_i = g["homeIdx"] if home_wins else g["awayIdx"]
                    eff[winner_i] += 1.0
                    if winner_i == t_idx:
                        wins_added += 1

                my_eff = eff[t_idx]
                strictly_ahead = sum(1 for j in range(n_teams) if j != t_idx and eff[j] > my_eff)
                tied_with = [j for j in range(n_teams) if j != t_idx and eff[j] == my_eff]

                if strictly_ahead >= cutoff_k:
                    status = "OUT"
                    in_pf = False
                elif strictly_ahead + len(tied_with) < cutoff_k:
                    status = "CLEAN_IN"
                    in_pf = True
                else:
                    status = "TIE"
                    ahead_pf = sum(1 for j in tied_with if teams[j]["pointsFor"] > tm["pointsFor"])
                    in_pf = (strictly_ahead + ahead_pf) < cutoff_k
                    for j in tied_with:
                        tie_rivals.add(j)

                if status != "CLEAN_IN":
                    all_clean_in = False
                if status in ("CLEAN_IN", "TIE"):
                    any_in_or_tie = True

                if wins_added == max_wins_add:
                    if status != "CLEAN_IN":
                        win_out_all_clean = False
                    if status in ("CLEAN_IN", "TIE"):
                        win_out_any_in_or_tie = True
                    if not in_pf:
                        win_out_all_in_with_pf = False
                else:
                    if status in ("CLEAN_IN", "TIE"):
                        loss_any_in_or_tie = True

            if all_clean_in:
                clinched.append(
                    {
                        "standing": tm["standing"],
                        "teamName": tm["teamName"],
                        "managerName": tm["managerName"],
                        "record": tm["record"],
                        "pointsFor": tm["pointsFor"],
                    }
                )
            elif not any_in_or_tie:
                eliminated.append(
                    {
                        "standing": tm["standing"],
                        "teamName": tm["teamName"],
                        "managerName": tm["managerName"],
                        "record": tm["record"],
                        "pointsFor": tm["pointsFor"],
                    }
                )
            else:
                if win_out_all_clean:
                    tag = "Win & Bye" if cutoff_k == 2 else "Win & In"
                    primary = f"Win next {max_wins_add} game(s) to clinch cleanly."
                elif win_out_all_in_with_pf:
                    tag = "Controls Destiny"
                    primary = f"Win next {max_wins_add} game(s) and hold PF tiebreaker to clinch."
                elif win_out_any_in_or_tie:
                    tag = "Needs Help"
                    primary = f"Must win next {max_wins_add} game(s) AND get outside help (or win PF tiebreaker)."
                else:
                    tag = "Longshot"
                    primary = "Needs win-out plus major help and PF swing."

                secondary = (
                    "Can still clinch even with a loss if rivals lose / PF holds."
                    if loss_any_in_or_tie
                    else "Eliminated from this race with a loss."
                )

                upcoming = []
                for gi in team_game_indices:
                    g = sim_games[gi]
                    opp_idx = g["awayIdx"] if g["homeIdx"] == t_idx else g["homeIdx"]
                    opp = teams[opp_idx]
                    upcoming.append(
                        {
                            "week": g["week"],
                            "opponentTeamName": opp["teamName"],
                            "opponentStanding": opp["standing"],
                            "opponentRecord": opp["record"],
                        }
                    )

                pf_ties = sorted(
                    [
                        {
                            "rivalTeamName": teams[j]["teamName"],
                            "rivalStanding": teams[j]["standing"],
                            "pfDiff": round(tm["pointsFor"] - teams[j]["pointsFor"], 2),
                            "rivalPointsFor": teams[j]["pointsFor"],
                        }
                        for j in tie_rivals
                    ],
                    key=lambda x: x["rivalStanding"],
                )

                contenders.append(
                    {
                        "standing": tm["standing"],
                        "teamName": tm["teamName"],
                        "managerName": tm["managerName"],
                        "record": tm["record"],
                        "pointsFor": tm["pointsFor"],
                        "raceType": "BYE" if cutoff_k == 2 else "PLAYOFFS",
                        "statusTag": tag,
                        "upcomingMatchups": upcoming,
                        "primaryPath": primary,
                        "secondaryPath": secondary,
                        "tiebreakers": pf_ties,
                    }
                )

        return clinched, eliminated, contenders

    clinched_byes, _, bye_race = evaluate_cutoff(2)
    clinched_playoffs, eliminated_playoffs, playoff_bubble = evaluate_cutoff(6)

    return {
        "isFinaleRecap": False,
        "weeksRemaining": weeks_remaining,
        "openByeSpots": max(0, 2 - len(clinched_byes)),
        "openPlayoffSpots": max(0, 6 - len(clinched_playoffs)),
        "clinchedByes": clinched_byes,
        "clinchedPlayoffs": clinched_playoffs,
        "eliminatedFromPlayoffs": eliminated_playoffs,
        "byeRace": bye_race,
        "playoffBubble": playoff_bubble,
    }


def fmt_num(val, decimals=2):
    if val is None:
        return 0.0
    rounded = round(float(val), decimals)
    if decimals == 0 or rounded == int(rounded):
        return int(rounded) if decimals == 0 else round(float(val), decimals)
    return rounded


def fmt_fpts_str(val):
    """Format FPTS cleanly for 'Player Name (FPTS)' citations (e.g., 24.5, 18.25, 10, 0)."""
    if val is None:
        return "0"
    v = round(float(val), 2)
    if v == int(v):
        return f"{int(v)}"
    if round(v * 10) == v * 10:
        return f"{v:.1f}"
    return f"{v:.2f}"


def format_stat_line(row):
    pos = row.get("position") or ""
    if pos == "QB":
        return (
            f"CMP/ATT: {row.get('pass_pct', '0 / 0')}, "
            f"PY: {fmt_num(row.get('pass_yds'), 0)}, "
            f"PTD: {fmt_num(row.get('pass_tds'), 0)}, "
            f"RY: {fmt_num(row.get('rush_yds'), 0)}, "
            f"RTD: {fmt_num(row.get('rush_tds'), 0)}"
        )
    elif pos == "RB":
        return (
            f"RY: {fmt_num(row.get('rush_yds'), 0)}, "
            f"RTD: {fmt_num(row.get('rush_tds'), 0)}, "
            f"REC/TAR: {row.get('rec_pct', '0 / 0')}, "
            f"RECY: {fmt_num(row.get('rec_yds'), 0)}, "
            f"RECTD: {fmt_num(row.get('rec_tds'), 0)}"
        )
    elif pos in ("WR", "TE"):
        return (
            f"REC/TAR: {row.get('rec_pct', '0 / 0')}, "
            f"RECY: {fmt_num(row.get('rec_yds'), 0)}, "
            f"RECTD: {fmt_num(row.get('rec_tds'), 0)}, "
            f"RY: {fmt_num(row.get('rush_yds'), 0)}, "
            f"RTD: {fmt_num(row.get('rush_tds'), 0)}"
        )
    elif pos == "D/ST":
        return (
            f"PA: {fmt_num(row.get('pa'), 0)}, "
            f"YA: {fmt_num(row.get('ya'), 0)}, "
            f"DS: {fmt_num(row.get('sacks'), 0)}, "
            f"DIN: {fmt_num(row.get('ints'), 0)}"
        )
    elif pos == "K":
        return (
            f"FGM/FGA: {row.get('fg', '0 / 0')}, "
            f"FGY: {fmt_num(row.get('fg_yd'), 0)}, "
            f"PAT: {fmt_num(row.get('pat'), 0)}"
        )
    return ""


def find_bench_blunders(starters, bench_players):
    """Identify bench players (excluding IR) who outscored eligible starters."""
    blunders = []
    active_bench = [b for b in bench_players if b["slot"] not in ("IR", "21")]
    for b in active_bench:
        b_pos = b["position"]
        b_pts = b["actualFpts"]
        eligible_starters = []
        for s in starters:
            s_slot = s["slot"]
            s_pos = s["position"]
            if s_pos == b_pos or (
                b_pos in ("RB", "WR", "TE") and s_slot in ("RB/WR/TE", "FLEX", "23")
            ):
                if b_pts > s["actualFpts"]:
                    eligible_starters.append(
                        {
                            "starterName": s["playerName"],
                            "starterSlot": s_slot,
                            "starterFpts": s["actualFpts"],
                            "pointsLost": round(b_pts - s["actualFpts"], 2),
                        }
                    )
        if eligible_starters:
            eligible_starters.sort(key=lambda x: x["pointsLost"], reverse=True)
            blunders.append(
                {
                    "benchPlayer": b["playerName"],
                    "position": b_pos,
                    "benchFpts": b_pts,
                    "statLine": b["statLine"],
                    "couldHaveReplaced": eligible_starters[0],
                }
            )
    blunders.sort(key=lambda x: x["couldHaveReplaced"]["pointsLost"], reverse=True)
    return blunders


def ensure_table_exists(conn):
    with conn.cursor() as cur:
        cur.execute(
            """
            CREATE TABLE IF NOT EXISTS vffl.weekly_recaps (
                id SERIAL PRIMARY KEY,
                season_year INTEGER NOT NULL,
                week INTEGER NOT NULL,
                recap_json JSONB NOT NULL,
                created_at TIMESTAMP NOT NULL DEFAULT NOW(),
                updated_at TIMESTAMP NOT NULL DEFAULT NOW(),
                UNIQUE (season_year, week)
            );
            """
        )
    conn.commit()


def extract_context(year, week, output_path):
    db_url = os.getenv("DATABASE_URL")
    if not db_url:
        print("Error: DATABASE_URL is not set in .env.local")
        sys.exit(1)

    conn = psycopg2.connect(db_url)
    ensure_table_exists(conn)
    cur = conn.cursor(cursor_factory=RealDictCursor)

    # 1. Fetch Power Rankings (includes wk_act_fpts, wk_opt_fpts, wk_eff_pct, std metrics)
    cur.execute(
        """
        SELECT *
        FROM vffl.vw_div_power_rankings
        WHERE season_year = %s AND week = %s
        ORDER BY league_name, std_power_rank ASC;
        """,
        (year, week),
    )
    power_rows = cur.fetchall()
    power_by_mgr = {
        (r["league_name"], r["manager_id"]): r for r in power_rows
    }

    # 2. Fetch Standings + Preseason Baseline Rank
    cur.execute(
        """
        SELECT
            s.*,
            bs.standing AS preseason_proj_rank
        FROM vffl.vw_standings s
        LEFT JOIN vffl.baseline_standings bs
            ON s.season_year = bs.season_year
            AND s.league_id = bs.league_id
            AND s.manager_id = bs.manager_id
        WHERE s.season_year = %s AND s.week = %s
        ORDER BY s.league_name, s.standing ASC;
        """,
        (year, week),
    )
    standings_rows = cur.fetchall()

    # 3. Fetch Weekly Props
    cur.execute(
        """
        SELECT *
        FROM vffl.vw_weekly_props
        WHERE season_year = %s AND week = %s;
        """,
        (year, week),
    )
    props_rows = cur.fetchall()

    # 4. Fetch Matchups joined with raw matchups for manager_ids and league_id
    cur.execute(
        """
        SELECT
            vm.*,
            m.league_id,
            m.home_manager_id,
            m.away_manager_id
        FROM vffl.vw_matchups vm
        JOIN vffl.matchups m ON vm.matchup_id = m.id
        WHERE vm.season_year = %s AND vm.week = %s
        ORDER BY vm.league_name, COALESCE(vm.matchup_rank, 99) ASC, vm.matchup_id ASC;
        """,
        (year, week),
    )
    matchups_rows = cur.fetchall()

    # 5. Fetch Matchup Rosters for this week's matchups
    matchup_ids = [m["matchup_id"] for m in matchups_rows]
    roster_by_matchup_mgr = {}
    if matchup_ids:
        cur.execute(
            """
            SELECT *
            FROM vffl.vw_matchup_rosters
            WHERE matchup_id = ANY(%s);
            """,
            (matchup_ids,),
        )
        for r in cur.fetchall():
            key = (r["matchup_id"], r["manager_id"])
            roster_by_matchup_mgr.setdefault(key, []).append(r)

    def build_team_matchup_detail(matchup_id, league_name, mgr_id, mgr_name, team_name, score, proj, standing):
        raw_roster = roster_by_matchup_mgr.get((matchup_id, mgr_id), [])
        starters = []
        bench = []
        for p in raw_roster:
            act_pts = round(float(p.get("actual_fpts") or 0.0), 2)
            proj_pts = round(float(p.get("proj_fpts") or 0.0), 2)
            player_obj = {
                "slot": p.get("slot"),
                "playerName": p.get("player_name"),
                "nflTeam": p.get("nfl_team"),
                "position": p.get("position"),
                "actualFpts": act_pts,
                "projFpts": proj_pts,
                "diffVsProj": round(float(p.get("diff", act_pts - proj_pts) or 0.0), 2),
                "depth": p.get("depth"),
                "requiredCitation": f"{p.get('player_name')} ({fmt_fpts_str(act_pts)})",
                "statLine": format_stat_line(p),
            }
            if p.get("slot") in BENCH_SLOTS:
                bench.append(player_obj)
            else:
                starters.append(player_obj)

        starters.sort(
            key=lambda x: (STARTER_SLOT_ORDER.get(x["slot"], 99), -x["actualFpts"])
        )
        bench.sort(key=lambda x: -x["actualFpts"])

        pr = power_by_mgr.get((league_name, mgr_id), {})
        opt_fpts = round(float(pr.get("wk_opt_fpts") or score or 0.0), 2)
        eff_pct = round(float(pr.get("wk_eff_pct") or 0.0) * 100.0, 1)

        return {
            "managerId": mgr_id,
            "managerName": mgr_name,
            "teamName": team_name,
            "enteringStanding": standing,
            "actualScore": round(float(score or 0.0), 2),
            "projectedScore": round(float(proj or 0.0), 2),
            "scoreVsProjDiff": round(float(score or 0.0) - float(proj or 0.0), 2),
            "optimalScore": opt_fpts,
            "pointsLeftOnBench": round(max(0.0, opt_fpts - float(score or 0.0)), 2),
            "managerialEfficiencyPct": eff_pct,
            "starters": starters,
            "benchAndIr": bench,
            "benchBlunders": find_bench_blunders(starters, bench),
        }

    # Resolve exact league_name strings from retrieved rows (e.g., "Victra - Red Division" vs "Victra - Red")
    all_league_names = set()
    for rows in (matchups_rows, standings_rows, power_rows, props_rows):
        for r in rows:
            if r.get("league_name"):
                all_league_names.add(r["league_name"])

    red_league_name = next((ln for ln in all_league_names if "red" in ln.lower()), "Victra - Red Division")
    black_league_name = next((ln for ln in all_league_names if "black" in ln.lower()), "Victra - Black Division")

    season_ctx = get_season_context(year, week)

    divisions = {}
    for div_key, league_name in [("redDivision", red_league_name), ("blackDivision", black_league_name)]:
        div_league_id = next(
            (r["league_id"] for r in matchups_rows if r["league_name"] == league_name),
            next((r["league_id"] for r in standings_rows if r["league_name"] == league_name), None),
        )
        div_standings_raw = [s for s in standings_rows if s.get("league_name") == league_name]
        div_matchups = []
        for m in [r for r in matchups_rows if r["league_name"] == league_name]:
            home_score = float(m["home_score"] or 0.0)
            away_score = float(m["away_score"] or 0.0)
            home_detail = build_team_matchup_detail(
                m["matchup_id"],
                league_name,
                m["home_manager_id"],
                m["home_mgr"],
                m["home_team"],
                m["home_score"],
                m["home_projected"],
                m["home_standing"],
            )
            away_detail = build_team_matchup_detail(
                m["matchup_id"],
                league_name,
                m["away_manager_id"],
                m["away_mgr"],
                m["away_team"],
                m["away_score"],
                m["away_projected"],
                m["away_standing"],
            )
            if home_score >= away_score:
                winner, loser = home_detail, away_detail
            else:
                winner, loser = away_detail, home_detail

            margin = round(abs(home_score - away_score), 2)
            could_loser_have_won_with_optimal = loser["optimalScore"] > winner["actualScore"]

            div_matchups.append(
                {
                    "matchupId": m.get("matchup_id"),
                    "matchupRank": m.get("matchup_rank"),
                    "matchupTitle": m.get("matchup_title"),
                    "matchupType": m.get("matchup_type"),
                    "marginOfVictory": margin,
                    "couldLoserHaveWonWithOptimalLineup": could_loser_have_won_with_optimal,
                    "winner": winner,
                    "loser": loser,
                }
            )

        div_props = [
            {
                "award": p.get("award"),
                "definition": p.get("definition"),
                "teamName": p.get("team_name"),
                "managerName": p.get("manager_name"),
                "playerName": p.get("player_name"),
                "value": round(float(p["value"]), 2) if p.get("value") is not None else None,
                "supplemental": p.get("supplemental"),
            }
            for p in props_rows
            if p.get("league_name") == league_name
        ]

        div_standings = [
            {
                "standing": s.get("standing"),
                "standingDiffFromPriorWeek": s.get("standing_diff"),
                "preseasonDraftProjRank": s.get("preseason_proj_rank"),
                "vsPreseasonProjDiff": (
                    (s["preseason_proj_rank"] - s["standing"])
                    if s.get("preseason_proj_rank") is not None and s.get("standing") is not None
                    else None
                ),
                "teamName": s.get("team_name"),
                "managerName": s.get("manager_name"),
                "record": f"{s.get('wins', 0)}-{s.get('losses', 0)}-{s.get('ties', 0)}",
                "winPct": round(float(s.get("win_pct") or 0.0), 3),
                "pointsFor": round(float(s.get("points_for") or 0.0), 2),
                "pointsAgainst": round(float(s.get("points_against") or 0.0), 2),
                "diff": round(float(s.get("diff") or 0.0), 2),
                "avgDiff": round(float(s.get("avg_diff") or 0.0), 2),
            }
            for s in standings_rows
            if s.get("league_name") == league_name
        ]

        div_power = [
            {
                "stdPowerRank": p.get("std_power_rank"),
                "stdRankDiffFromPriorWeek": p.get("std_rank_diff"),
                "teamName": p.get("team_name"),
                "managerName": p.get("manager_name"),
                "h2hStanding": p.get("standing"),
                "stdPowerScore": round(float(p.get("std_power_score") or 0.0), 2),
                "stdAllPlayRecord": f"{p.get('std_ap_wins', 0)}-{p.get('std_ap_losses', 0)}-{p.get('std_ap_ties', 0)}",
                "stdAllPlayWinPct": round(float(p.get("std_ap_win_pct") or 0.0) * 100.0, 1),
                "stdActualFpts": round(float(p.get("std_act_fpts") or 0.0), 2),
                "stdOptimalFpts": round(float(p.get("std_opt_fpts") or 0.0), 2),
                "stdEfficiencyPct": round(float(p.get("std_eff_pct") or 0.0) * 100.0, 1),
                "stdPerfVolatility": round(float(p.get("std_perf_var") or 0.0), 2),
                "wkPowerRank": p.get("wk_power_rank"),
                "wkPowerScore": round(float(p.get("wk_power_score") or 0.0), 2),
                "wkAllPlayRecord": f"{p.get('wk_ap_wins', 0)}-{p.get('wk_ap_losses', 0)}-{p.get('wk_ap_ties', 0)}",
                "wkEfficiencyPct": round(float(p.get("wk_eff_pct") or 0.0) * 100.0, 1),
            }
            for p in power_rows
            if p.get("league_name") == league_name
        ]

        div_payload = {
            "leagueName": league_name,
            "matchups": div_matchups,
            "weeklyProps": div_props,
            "standings": div_standings,
            "powerRankings": div_power,
        }
        if (season_ctx["isPlayoffPush"] or season_ctx["isPlayoffWeek"]) and div_league_id is not None:
            div_payload["playoffPicture"] = build_playoff_picture(
                cur, year, week, div_league_id, league_name, season_ctx
            )
        if season_ctx["isPlayoffPush"] and div_league_id is not None:
            div_payload["playoffScenarios"] = build_playoff_scenarios(
                cur, year, week, div_league_id, div_standings_raw, season_ctx
            )

        divisions[div_key] = div_payload

    payload = {
        "seasonYear": year,
        "week": week,
        "seasonContext": season_ctx,
        "redDivision": divisions["redDivision"],
        "blackDivision": divisions["blackDivision"],
    }

    with open(output_path, "w", encoding="utf-8") as f:
        json.dump(payload, f, indent=2, ensure_ascii=False)

    cur.close()
    conn.close()
    print(f"Extracted Week {week} ({year}) recap context to {output_path}")


def get_starters_by_matchup_team(cur, year, week):
    cur.execute(
        """
        SELECT
            mr.matchup_id,
            mr.slot,
            mr.player_name,
            mr.actual_fpts,
            t.team_name
        FROM vffl.vw_matchup_rosters mr
        JOIN vffl.matchups m ON mr.matchup_id = m.id
        JOIN vffl.teams t
            ON mr.manager_id = t.manager_id
            AND m.league_id = t.league_id
            AND m.season_year = t.season_year
        WHERE m.season_year = %s AND m.week = %s;
        """,
        (year, week),
    )
    starters_by_matchup_team = {}
    for r in cur.fetchall():
        if r["slot"] not in BENCH_SLOTS:
            act_pts = round(float(r.get("actual_fpts") or 0.0), 2)
            starters_by_matchup_team.setdefault(
                (r["matchup_id"], r["team_name"]), []
            ).append(
                {
                    "playerName": r["player_name"],
                    "requiredCitation": f"{r['player_name']} ({fmt_fpts_str(act_pts)})",
                }
            )
    return starters_by_matchup_team


def collect_validation_errors(year, week, data, starters_by_matchup_team):
    structural_errors = []
    missing_starters = []

    required_top_keys = ["seasonYear", "week", "episodeTitle", "intro", "redDivision", "blackDivision", "outro"]
    for k in required_top_keys:
        if k not in data or data[k] is None or data[k] == "":
            structural_errors.append(f"Missing or empty top-level key '{k}'")

    if structural_errors:
        return structural_errors, missing_starters

    if int(data["seasonYear"]) != year or int(data["week"]) != week:
        structural_errors.append(
            f"JSON seasonYear/week ({data['seasonYear']}/{data['week']}) does not match target ({year}/{week})."
        )

    season_ctx = get_season_context(year, week)
    req_div_keys = [
        "leagueName",
        "matchups",
        "weeklyPropsCommentary",
        "standingsCommentary",
        "powerRankingsCommentary",
    ]
    if season_ctx["requiresPlayoffPictureCommentary"]:
        req_div_keys.append("playoffPictureCommentary")
    if season_ctx["requiresPlayoffScenarioCommentary"]:
        req_div_keys.append("playoffScenarioCommentary")

    for div_key in ("redDivision", "blackDivision"):
        div = data.get(div_key) or {}
        for req_div_k in req_div_keys:
            if req_div_k not in div or not div[req_div_k]:
                structural_errors.append(f"Missing or empty '{div_key}.{req_div_k}'")
        for m in div.get("matchups") or []:
            for req_m_k in (
                "matchupId",
                "winningTeam",
                "winningScore",
                "losingTeam",
                "losingScore",
                "introParagraph",
                "winnerParagraph",
                "loserParagraph",
            ):
                if req_m_k not in m or m[req_m_k] is None or m[req_m_k] == "":
                    structural_errors.append(
                        f"Missing or empty '{req_m_k}' in {div_key} matchup {m.get('matchupId')}"
                    )

    if structural_errors:
        return structural_errors, missing_starters

    for div_key in ("redDivision", "blackDivision"):
        for m in data[div_key]["matchups"]:
            mid = int(m["matchupId"])
            w_team = m["winningTeam"]
            l_team = m["losingTeam"]
            w_text = m["winnerParagraph"]
            l_text = m["loserParagraph"]

            for s_info in starters_by_matchup_team.get((mid, w_team), []):
                if s_info["playerName"] not in w_text:
                    missing_starters.append(
                        f"{div_key} Matchup {mid} Winner ({w_team}) winnerParagraph is missing starter '{s_info['requiredCitation']}'"
                    )
            for s_info in starters_by_matchup_team.get((mid, l_team), []):
                if s_info["playerName"] not in l_text:
                    missing_starters.append(
                        f"{div_key} Matchup {mid} Loser ({l_team}) loserParagraph is missing starter '{s_info['requiredCitation']}'"
                    )

    return structural_errors, missing_starters


def upsert_recap_data(conn, cur, year, week, data):
    cur.execute(
        """
        INSERT INTO vffl.weekly_recaps (season_year, week, recap_json, updated_at)
        VALUES (%s, %s, %s::jsonb, NOW())
        ON CONFLICT (season_year, week)
        DO UPDATE SET
            recap_json = EXCLUDED.recap_json,
            updated_at = NOW()
        RETURNING id;
        """,
        (year, week, json.dumps(data, ensure_ascii=False)),
    )
    recap_id = cur.fetchone()["id"]
    conn.commit()
    print(f"Successfully validated and upserted Week {week} ({year}) H2H Recap into vffl.weekly_recaps (id={recap_id})!")
    return recap_id


def validate_and_load_recap(year, week, json_path, cleanup=False):
    if not os.path.exists(json_path):
        print(f"Error: JSON file not found at {json_path}")
        sys.exit(1)

    with open(json_path, "r", encoding="utf-8") as f:
        data = json.load(f)

    db_url = os.getenv("DATABASE_URL")
    if not db_url:
        print("Error: DATABASE_URL is not set in .env.local")
        sys.exit(1)

    conn = psycopg2.connect(db_url)
    ensure_table_exists(conn)
    cur = conn.cursor(cursor_factory=RealDictCursor)

    starters_by_matchup_team = get_starters_by_matchup_team(cur, year, week)
    structural_errors, missing_starters = collect_validation_errors(
        year, week, data, starters_by_matchup_team
    )

    if structural_errors:
        for err in structural_errors:
            print(f"Validation Error: {err}")
        cur.close()
        conn.close()
        sys.exit(1)

    if missing_starters:
        print("Validation Warning - Some starting players were not found in their paragraph:")
        for msg in missing_starters:
            print(f"  - {msg}")
        print("Error: All starting players MUST be mentioned in winnerParagraph / loserParagraph. Aborting load.")
        cur.close()
        conn.close()
        sys.exit(1)

    upsert_recap_data(conn, cur, year, week, data)
    cur.close()
    conn.close()

    if cleanup:
        ctx_path = os.path.join(SCRIPT_DIR, f"recap_context_{year}_wk{week}.json")
        for p in (ctx_path, json_path):
            if os.path.exists(p):
                os.remove(p)
                print(f"Cleaned up temporary file: {p}")


MATCHUP_ITEM_SCHEMA = {
    "type": "OBJECT",
    "properties": {
        "matchupId": {"type": "INTEGER"},
        "matchupRank": {"type": "INTEGER", "nullable": True},
        "matchupTitle": {"type": "STRING", "nullable": True},
        "winningTeam": {"type": "STRING"},
        "winningManager": {"type": "STRING"},
        "winningScore": {"type": "NUMBER"},
        "losingTeam": {"type": "STRING"},
        "losingManager": {"type": "STRING"},
        "losingScore": {"type": "NUMBER"},
        "margin": {"type": "NUMBER"},
        "introParagraph": {"type": "STRING"},
        "winnerParagraph": {"type": "STRING"},
        "loserParagraph": {"type": "STRING"},
    },
    "required": [
        "matchupId",
        "winningTeam",
        "winningManager",
        "winningScore",
        "losingTeam",
        "losingManager",
        "losingScore",
        "margin",
        "introParagraph",
        "winnerParagraph",
        "loserParagraph",
    ],
}

DIVISION_SCHEMA = {
    "type": "OBJECT",
    "properties": {
        "leagueName": {"type": "STRING"},
        "matchups": {"type": "ARRAY", "items": MATCHUP_ITEM_SCHEMA},
        "weeklyPropsCommentary": {"type": "STRING"},
        "standingsCommentary": {"type": "STRING"},
        "playoffPictureCommentary": {"type": "STRING", "nullable": True},
        "playoffScenarioCommentary": {"type": "STRING", "nullable": True},
        "powerRankingsCommentary": {"type": "STRING"},
    },
    "required": [
        "leagueName",
        "matchups",
        "weeklyPropsCommentary",
        "standingsCommentary",
        "powerRankingsCommentary",
    ],
}

RECAP_RESPONSE_SCHEMA = {
    "type": "OBJECT",
    "properties": {
        "seasonYear": {"type": "INTEGER"},
        "week": {"type": "INTEGER"},
        "episodeTitle": {"type": "STRING"},
        "intro": {"type": "ARRAY", "items": {"type": "STRING"}},
        "redDivision": DIVISION_SCHEMA,
        "blackDivision": DIVISION_SCHEMA,
        "outro": {"type": "STRING"},
    },
    "required": ["seasonYear", "week", "episodeTitle", "intro", "redDivision", "blackDivision", "outro"],
}

RECAP_SYSTEM_PROMPT = """You are an award-winning senior fantasy football columnist and lead analyst at ESPN (channeling the combined voices of Stephen A. Smith, Pat McAfee, Scott Van Pelt, Mina Kimes, Dan Orlovsky, Dick Vitale, Matthew Berry, Field Yates, and Bill Simmons).
Your voice is punchy, witty, analytical, and slightly irreverent. You celebrate genius roster moves, ruthlessly roast bench management blunders, and break down the box score using real NFL context and advanced fantasy analytics.

You must generate the VFFL Weekly Head-to-Head (H2H) Recap JSON for both the Red Division and Black Division based strictly on the provided Neon database context payload.

### CRITICAL SEASON STAGE & TONE RULES (READ `seasonContext` FIRST):
- ALWAYS read `seasonContext.seasonPhase`, `seasonContext.stageLabel`, `seasonContext.toneCue`, `seasonContext.playoffRound`, `seasonContext.isRegularSeasonFinale`, `seasonContext.isChampionshipWeek`, and `seasonContext.hasRoundRobin` before writing a single word.
- **Season Calendar:**
  - 2023-2025: Regular Season = Weeks 1-14 (Playoff Push = Weeks 13-14, Finale = Week 14); Playoffs = Weeks 15-17 (standard non-playoff games for seeds 7-10, NO Round Robin).
  - 2026-forward: Regular Season = Weeks 1-13 (Playoff Push = Weeks 12-13, Finale = Week 13); Playoffs = Weeks 14-16 (3-week Round Robin for seeds 7-10).
- **Playoff Rounds (3 Weeks):**
  - Playoff Week 1 (Wk 15 in 2023-2025 / Wk 14 in 2026+): Bye-week for seeds 1-2, Wild Card for seeds 3-6, and 1st Round Robin for seeds 7-10 (2026+ only).
  - Playoff Week 2 (Wk 16 in 2023-2025 / Wk 15 in 2026+): Semifinals for surviving seeds 1-6, Consolation for eliminated seeds 1-6, and 2nd Round Robin for seeds 7-10 (2026+ only).
  - Playoff Week 3 — Championship Week (Wk 17 in 2023-2025 / Wk 16 in 2026+): Championship (1st vs 2nd), Money Game (3rd vs 4th), Consolation (5th vs 6th), and 3rd Round Robin for seeds 7-10 (2026+ only).
- **Tone Matching:** Match `seasonContext.toneCue` across `intro`, matchups, commentary, and `outro` (Season Opener Wk 1, Midseason Wk 7, Playoff Push / Regular Season Finale, Wild Card, Semifinals, Championship Week).

### MANDATORY RULES FOR ALL SECTIONS:
0. **episodeTitle** (String):
   - A punchy, creative 5-10 word ESPN/podcast episode title that captures the tone, drama, and overarching theme of the week (matching `seasonContext.stageLabel`). Do NOT include `"Season X"` or `"Week Y"` prefixes.
1. **intro** (Array of 2-3 strings):
   - A punchy, creative 2-3 paragraph opening monologue setting the tone for the exact `seasonContext.stageLabel` across both the Red and Black divisions. Highlight overarching themes, stakes, crazy parity, blowouts, and heartbreak.
2. **redDivision.matchups** & **blackDivision.matchups** (5 matchups per division, 10 total):
   - Keep matchups in the exact order provided in the context JSON (`matchupRank` 1 to 5).
   - Copy `matchupId`, `matchupRank`, `matchupTitle`, `winningTeam`, `winningManager`, `winningScore`, `losingTeam`, `losingManager`, `losingScore`, and `margin` (`marginOfVictory`) directly from the context payload.
   - Each matchup MUST have 3 cohesive, natural-language ESPN SportsCenter-style paragraphs (NO bullet points):
     - **introParagraph** (Exactly 3 sentences):
       - Sentence 1: Who beat whom, final score, margin of victory, and playoff/bracket stakes (`matchupType`) when applicable.
       - Sentence 2: How optimal the winner was (`managerialEfficiencyPct`%, `optimalScore` optimal points, `pointsLeftOnBench` left on bench) and how they performed against projection (`projectedScore`, `scoreVsProjDiff`).
       - Sentence 3: How optimal the loser was (`managerialEfficiencyPct`%, `optimalScore` optimal points, `pointsLeftOnBench` left on bench) and how they performed against projection (`projectedScore`, `scoreVsProjDiff`), explicitly noting if `couldLoserHaveWonWithOptimalLineup` is true.
     - **winnerParagraph** (1 rich paragraph):
       - Focus heavily on the winning team's player performances.
       - **MANDATORY**: You MUST mention EVERY SINGLE ONE of the winner's 10 starting players (`starters` array) using their exact `requiredCitation` format `Player Name (FPTS)` (e.g., `Josh Allen (28.5)`). Do NOT skip a single starter, including K and D/ST!
       - Weave in granular NFL stat lines from `statLine` (PY, PTD, RY, RTD, REC/TAR, RECY, RECTD, DS, DIN, PA, FGM/FGA) for key studs and duds. Mention notable bench performances if relevant.
     - **loserParagraph** (1 rich paragraph):
       - Focus heavily on the losing team's player performances, ruthlessly roasting duds and benching blunders (`benchBlunders`).
       - **MANDATORY**: You MUST mention EVERY SINGLE ONE of the loser's 10 starting players (`starters` array) using their exact `requiredCitation` format `Player Name (FPTS)` (e.g., `CeeDee Lamb (4.2)`). Do NOT skip a single starter, including K and D/ST!
       - Weave in granular NFL stat lines from `statLine` and explicitly roast bench players from `benchBlunders` (citing their `benchFpts` and `statLine`) who outscored starters.
3. **weeklyPropsCommentary** (1 rich paragraph per division):
   - Spotlight the division's 9 weekly awards from `weeklyProps` (Head of the Table, Overachiever, Body Bag, Tough Luck, Heartbreak Kid, Any Given Sunday, Armchair Architect, The GOAT, You Shall Not Pass). Call out the winning managers, teams, players, and exact numbers.
4. **standingsCommentary** (1 paragraph per division):
   - **During Regular Season & Playoff Push:** Break down the division's H2H standings (`standings`), playoff seed tiers (Seeds 1-2 Bye, Seeds 3-6 Wild Card, Seeds 7-10 Outside Looking In), week-over-week movement (`standingDiffFromPriorWeek`), PF vs PA differentials (`diff`), and biggest overachievers/underachievers relative to `preseasonDraftProjRank` (`vsPreseasonProjDiff`).
   - **During Playoffs (`seasonContext.isPlayoffWeek` is true):** Keep this a **brief reflection** on the standings, final regular-season seeding, and season-long PF/PA context (live bracket drama belongs in `playoffPictureCommentary`).
5. **playoffPictureCommentary** (REQUIRED during Playoff Push & Playoffs; set to `null` in earlier regular-season weeks):
   - Ground strictly in `playoffPicture` — ZERO GUESSING.
   - During Playoff Push: break down the projected or newly locked bracket (Seeds 1-2 Bye, Wild Card Seeds 3 vs 6 and 4 vs 5, plus Round Robin Seeds 7-10 for 2026+).
   - During Playoffs: break down the live bracket advancement, eliminations, Semifinals / Championship / Money Game / Consolation matchups, and Round Robin standings (2026+ only) or non-playoff games (2023-2025).
6. **playoffScenarioCommentary** (REQUIRED during Playoff Push; set to `null` in earlier regular-season weeks and Playoffs):
   - Ground strictly in `playoffScenarios` — ZERO GUESSING.
   - When regular-season games remain (`weeksRemaining > 0`): break down exact bye-week (`byeRace`) and bubble (`playoffBubble`) clinching paths, `statusTag` labels, upcoming matchups, and PF tiebreakers (`tiebreakers`).
   - On the Regular Season Finale (`isFinaleRecap` is true): recap how the clinching and PF tiebreakers (`tiebreakerResolutions`) officially shook out to lock the bracket.
7. **powerRankingsCommentary** (1 rich paragraph per division):
   - Analyze the division's Season-to-Date Power Rankings (`powerRankings`), highlighting `stdPowerScore`, `stdRankDiffFromPriorWeek`, All-Play record (`stdAllPlayRecord`, `stdAllPlayWinPct`), managerial efficiency (`stdEfficiencyPct`), and discrepancies between true Power Rank (`stdPowerRank`) and H2H seed (`h2hStanding`).
8. **outro** (1-2 paragraphs as a single string):
   - **All weeks except Championship Week:** A high-energy sign-off wrapping up the week and looking ahead to next week's slate (or the next playoff round) across both divisions.
   - **Championship Week (`seasonContext.isChampionshipWeek` is true):** A celebratory **season-ending sign-off** crowning both the Red Division and Black Division champions, saluting the season's defining storylines, and teasing the offseason and next season (do NOT say "see you next week")."""


DEFAULT_MODEL_CHAIN = [
    "gemini-3-flash-preview",
    "gemini-3.1-pro-preview",
    "gemini-3.1-flash-lite",
    "gemini-3.8-flash",
]


def call_gemini_json(api_key, models_to_try, user_prompt):
    last_err = None
    for model_name in models_to_try:
        url = f"https://generativelanguage.googleapis.com/v1beta/models/{model_name}:generateContent?key={api_key}"
        payload = {
            "systemInstruction": {
                "parts": [{"text": RECAP_SYSTEM_PROMPT}]
            },
            "contents": [
                {
                    "role": "user",
                    "parts": [{"text": user_prompt}],
                }
            ],
            "generationConfig": {
                "temperature": 0.7,
                "responseMimeType": "application/json",
                "responseSchema": RECAP_RESPONSE_SCHEMA,
            },
        }
        for attempt in range(1, 3):
            try:
                print(f"Calling Gemini API ({model_name}, attempt {attempt})...")
                resp = requests.post(url, json=payload, timeout=180)
                if resp.status_code == 200:
                    resp_json = resp.json()
                    candidates = resp_json.get("candidates") or []
                    if not candidates:
                        raise RuntimeError(f"Empty candidates in Gemini response: {resp_json}")
                    parts = candidates[0].get("content", {}).get("parts") or []
                    text_out = "".join(p.get("text", "") for p in parts).strip()
                    return json.loads(text_out), model_name
                elif resp.status_code == 429 and "limit: 0" in resp.text:
                    last_err = f"HTTP 429 (limit: 0 on current tier)"
                    print(f"Model {model_name} has 0 quota on current tier. Skipping immediately to next model...")
                    break
                elif resp.status_code in (429, 500, 502, 503, 504):
                    last_err = f"HTTP {resp.status_code}: {resp.text[:300]}"
                    print(f"Transient error from {model_name} ({last_err}). Retrying after backoff...")
                    time.sleep(5 * attempt)
                else:
                    last_err = f"HTTP {resp.status_code}: {resp.text[:300]}"
                    print(f"Error from {model_name}: {last_err}")
                    break
            except Exception as e:
                last_err = str(e)
                print(f"Exception calling {model_name}: {last_err}")
                time.sleep(5 * attempt)
    raise RuntimeError(f"All Gemini API attempts failed. Last error: {last_err}")


def generate_and_load_recap(year, week):
    api_key = os.getenv("GEMINI_API_KEY") or os.getenv("GOOGLE_API_KEY")
    if not api_key:
        print("Error: GEMINI_API_KEY (or GOOGLE_API_KEY) is not set in .env.local or environment variables.")
        sys.exit(1)

    env_model = os.getenv("GEMINI_MODEL")
    models_to_try = []
    if env_model:
        models_to_try.append(env_model)
    for m in DEFAULT_MODEL_CHAIN:
        if m not in models_to_try:
            models_to_try.append(m)

    temp_context_path = os.path.join(SCRIPT_DIR, f"recap_context_{year}_wk{week}.json")
    extract_context(year, week, temp_context_path)

    with open(temp_context_path, "r", encoding="utf-8") as f:
        context_data = json.load(f)

    db_url = os.getenv("DATABASE_URL")
    conn = psycopg2.connect(db_url)
    ensure_table_exists(conn)
    cur = conn.cursor(cursor_factory=RealDictCursor)
    starters_by_matchup_team = get_starters_by_matchup_team(cur, year, week)

    season_ctx = context_data.get("seasonContext") or get_season_context(year, week)
    stage_note = (
        f"SEASON STAGE: {season_ctx['stageLabel']} (Phase: {season_ctx['seasonPhase']})\n"
        f"TONE CUE: {season_ctx['toneCue']}\n"
        f"REQUIRED PLAYOFF FIELDS: playoffPictureCommentary={season_ctx['requiresPlayoffPictureCommentary']}, "
        f"playoffScenarioCommentary={season_ctx['requiresPlayoffScenarioCommentary']}\n"
    )
    base_prompt = (
        f"Generate the complete VFFL Weekly H2H Recap JSON for Season {year}, Week {week}.\n"
        f"{stage_note}"
        f"CRITICAL REMINDER: Every single starter in every matchup (all 10 starters for the winner in `winnerParagraph` "
        f"and all 10 starters for the loser in `loserParagraph`) MUST be cited verbatim using their `requiredCitation` "
        f"string `Player Name (FPTS)`.\n\n"
        f"WEEK {week} ({year}) DATABASE CONTEXT PAYLOAD:\n"
        f"{json.dumps(context_data, ensure_ascii=False)}"
    )

    recap_data = None
    max_validation_attempts = 3
    current_prompt = base_prompt

    for val_attempt in range(1, max_validation_attempts + 1):
        recap_data, active_model = call_gemini_json(api_key, models_to_try, current_prompt)
        # Keep the model that succeeded at the front of the list for any subsequent repair attempts
        if active_model in models_to_try and models_to_try[0] != active_model:
            models_to_try.remove(active_model)
            models_to_try.insert(0, active_model)
        structural_errors, missing_starters = collect_validation_errors(
            year, week, recap_data, starters_by_matchup_team
        )

        if not structural_errors and not missing_starters:
            print(f"Validation passed on attempt {val_attempt} (all 10 sections and all starters verified)!")
            break

        print(f"Validation issue on attempt {val_attempt}/{max_validation_attempts}:")
        for err in structural_errors:
            print(f"  [Structural] {err}")
        for msg in missing_starters:
            print(f"  [Missing Starter] {msg}")

        if val_attempt == max_validation_attempts:
            cur.close()
            conn.close()
            if os.path.exists(temp_context_path):
                os.remove(temp_context_path)
            print("Error: Exceeded maximum validation repair attempts. Aborting load.")
            sys.exit(1)

        # Build self-healing repair prompt with the previous JSON and exact missing starter citations
        issues_list = "\n".join(f"- {e}" for e in (structural_errors + missing_starters))
        current_prompt = (
            f"Your previous JSON output for Season {year}, Week {week} had the following validation errors:\n"
            f"{issues_list}\n\n"
            f"Please fix ONLY the affected paragraphs in your JSON so that every missing starter listed above is "
            f"explicitly woven into the narrative using their exact `Player Name (FPTS)` citation, while keeping all "
            f"other valid sections intact.\n\n"
            f"YOUR PREVIOUS JSON OUTPUT:\n{json.dumps(recap_data, ensure_ascii=False)}"
        )

    upsert_recap_data(conn, cur, year, week, recap_data)
    cur.close()
    conn.close()

    if os.path.exists(temp_context_path):
        os.remove(temp_context_path)


def render_markdown_from_neon(year, week, md_path):
    """Query vffl.weekly_recaps (plus the live views for tables) from Neon and render a 10-section Markdown file."""
    db_url = os.getenv("DATABASE_URL")
    if not db_url:
        print("Error: DATABASE_URL is not set in .env.local")
        sys.exit(1)

    conn = psycopg2.connect(db_url)
    cur = conn.cursor(cursor_factory=RealDictCursor)

    cur.execute(
        """
        SELECT recap_json
        FROM vffl.weekly_recaps
        WHERE season_year = %s AND week = %s;
        """,
        (year, week),
    )
    row = cur.fetchone()
    if not row:
        print(f"Error: No recap found in vffl.weekly_recaps for {year} Week {week}.")
        cur.close()
        conn.close()
        sys.exit(1)

    data = row["recap_json"]

    # Also fetch Props, Standings, and Power Rankings from Neon views so the Markdown includes the full tables
    cur.execute(
        "SELECT * FROM vffl.vw_weekly_props WHERE season_year = %s AND week = %s;",
        (year, week),
    )
    props_rows = cur.fetchall()

    cur.execute(
        """
        SELECT s.*, bs.standing AS preseason_proj_rank
        FROM vffl.vw_standings s
        LEFT JOIN vffl.baseline_standings bs
            ON s.season_year = bs.season_year
            AND s.league_id = bs.league_id
            AND s.manager_id = bs.manager_id
        WHERE s.season_year = %s AND s.week = %s
        ORDER BY s.league_name, s.standing ASC;
        """,
        (year, week),
    )
    standings_rows = cur.fetchall()

    cur.execute(
        """
        SELECT *
        FROM vffl.vw_div_power_rankings
        WHERE season_year = %s AND week = %s
        ORDER BY league_name, std_power_rank ASC;
        """,
        (year, week),
    )
    power_rows = cur.fetchall()

    cur.close()
    conn.close()

    def fmt_diff_arrow(val):
        if val is None or int(val) == 0:
            return "-"
        v = int(val)
        return f"▲{v}" if v > 0 else f"▼{abs(v)}"

    def fmt_seed_badge(seed):
        s = int(seed or 0)
        if s <= 2:
            return f"🟢 {s}"
        elif s <= 6:
            return f"🟡 {s}"
        return f"🔴 {s}"

    season_ctx = get_season_context(year, week)
    lines = []
    ep_title = data.get("episodeTitle")
    title_suffix = f" — {ep_title}" if ep_title else f" — {season_ctx['stageLabel']}"
    lines.append(f"# 🏈 VFFL {year} Week {week} H2H Recap{title_suffix} 🏈\n")

    # 1. Intro
    intro = data.get("intro", [])
    if isinstance(intro, list):
        for p in intro:
            lines.append(f"{p}\n")
    else:
        lines.append(f"{intro}\n")

    lines.append("---\n")

    for div_key, div_header, emoji in [
        ("redDivision", "RED DIVISION", "🔴"),
        ("blackDivision", "BLACK DIVISION", "⚫"),
    ]:
        div = data.get(div_key, {})
        league_name = div.get("leagueName", "")

        def append_matchups():
            lines.append(f"## ⚔️ {emoji} {div_header} MATCHUPS {emoji} ⚔️\n")
            for m in div.get("matchups", []):
                title_prefix = f"[{m.get('matchupTitle')}] " if m.get("matchupTitle") else ""
                lines.append(
                    f"### {title_prefix}{m.get('winningTeam')} ({m.get('winningScore'):.2f}) def. "
                    f"{m.get('losingTeam')} ({m.get('losingScore'):.2f})\n"
                )
                lines.append(f"{m.get('introParagraph')}\n")
                lines.append(f"{m.get('winnerParagraph')}\n")
                lines.append(f"{m.get('loserParagraph')}\n")

        def append_props():
            lines.append(f"## 🏆 {emoji} {div_header} WEEKLY PROPS {emoji} 🏆\n")
            lines.append(f"{div.get('weeklyPropsCommentary', '')}\n")
            div_props = [p for p in props_rows if p.get("league_name") == league_name]
            if div_props:
                lines.append("| Award | Definition | Team | Manager | Player | Value | Context |")
                lines.append("| :--- | :--- | :--- | :--- | :--- | ---: | :--- |")
                for p in div_props:
                    val_str = f"{float(p['value']):.2f}" if p.get("value") is not None else "-"
                    lines.append(
                        f"| **{p.get('award')}** | {p.get('definition')} | {p.get('team_name')} | "
                        f"{p.get('manager_name')} | {p.get('player_name') or '-'} | {val_str} | {p.get('supplemental') or '-'} |"
                    )
                lines.append("")

        def append_standings():
            lines.append(f"## 📊 {emoji} {div_header} STANDINGS {emoji} 📊\n")
            lines.append(f"{div.get('standingsCommentary', '')}\n")
            div_std = [s for s in standings_rows if s.get("league_name") == league_name]
            if div_std:
                lines.append("| Seed | +/- | Team Name | Manager | W-L-T | PF | PA | +/- DIFF | Preseason Rank |")
                lines.append("| :--- | :---: | :--- | :--- | :---: | ---: | ---: | ---: | :---: |")
                for s in div_std:
                    diff_val = float(s.get("diff") or 0.0)
                    diff_str = f"+{diff_val:.2f}" if diff_val > 0 else f"{diff_val:.2f}"
                    lines.append(
                        f"| {fmt_seed_badge(s.get('standing'))} | {fmt_diff_arrow(s.get('standing_diff'))} | "
                        f"**{s.get('team_name')}** | {s.get('manager_name')} | "
                        f"{s.get('wins')}-{s.get('losses')}-{s.get('ties')} | "
                        f"{float(s.get('points_for') or 0.0):.2f} | {float(s.get('points_against') or 0.0):.2f} | "
                        f"{diff_str} | {s.get('preseason_proj_rank') or '-'} |"
                    )
                lines.append("")

        def append_playoff_picture(include_scenarios=False):
            header_title = "PLAYOFF PICTURE & SCENARIOS" if include_scenarios else "PLAYOFF PICTURE"
            lines.append(f"## 🏟️ {emoji} {div_header} {header_title} {emoji} 🏟️\n")
            if div.get("playoffPictureCommentary"):
                lines.append(f"{div.get('playoffPictureCommentary')}\n")
            if include_scenarios and div.get("playoffScenarioCommentary"):
                lines.append(f"### Clinching & Tiebreaker Scenarios\n")
                lines.append(f"{div.get('playoffScenarioCommentary')}\n")

        def append_power_rankings():
            lines.append(f"## ⚡ {emoji} {div_header} POWER RANKINGS {emoji} ⚡\n")
            lines.append(f"{div.get('powerRankingsCommentary', '')}\n")
            div_pwr = [p for p in power_rows if p.get("league_name") == league_name]
            if div_pwr:
                lines.append(
                    "| Power Rank | +/- | Team Name | H2H Seed | Power Score | All-Play (W-L-T) | All-Play % | Actual FPTS | Optimal FPTS | Efficiency % |"
                )
                lines.append("| :---: | :---: | :--- | :---: | ---: | :---: | ---: | ---: | ---: | ---: |")
                for p in div_pwr:
                    lines.append(
                        f"| **{p.get('std_power_rank')}** | {fmt_diff_arrow(p.get('std_rank_diff'))} | "
                        f"**{p.get('team_name')}** | {p.get('standing')} | "
                        f"{float(p.get('std_power_score') or 0.0):.2f} | "
                        f"{p.get('std_ap_wins')}-{p.get('std_ap_losses')}-{p.get('std_ap_ties')} | "
                        f"{float(p.get('std_ap_win_pct') or 0.0) * 100.0:.1f}% | "
                        f"{float(p.get('std_act_fpts') or 0.0):.2f} | {float(p.get('std_opt_fpts') or 0.0):.2f} | "
                        f"{float(p.get('std_eff_pct') or 0.0) * 100.0:.1f}% |"
                    )
                lines.append("")

        for section_key in season_ctx["sectionOrder"]:
            if section_key == "matchups":
                append_matchups()
            elif section_key == "weeklyProps":
                append_props()
            elif section_key == "standings":
                append_standings()
            elif section_key == "playoffPictureAndScenarios":
                append_playoff_picture(include_scenarios=True)
            elif section_key == "playoffPicture":
                append_playoff_picture(include_scenarios=False)
            elif section_key == "powerRankings":
                append_power_rankings()

        lines.append("---\n")

    # Outro
    outro_title = "Season Finale — The Final Word" if season_ctx["isChampionshipWeek"] else "The Final Word"
    lines.append(f"## 🎙️ {outro_title} 🎙️\n")
    lines.append(f"{data.get('outro', '')}\n")

    with open(md_path, "w", encoding="utf-8") as f:
        f.write("\n".join(lines))

    print(f"Rendered Week {week} ({year}) recap from Neon to {md_path}")


def check_latest_recap_status():
    """Resolve latest season_year and completed_week (current_week - 1) from vffl.leagues and check if vffl.weekly_recaps has it."""
    db_url = os.getenv("DATABASE_URL")
    if not db_url:
        print("Error: DATABASE_URL is not set in .env.local")
        sys.exit(1)

    conn = psycopg2.connect(db_url)
    ensure_table_exists(conn)
    cur = conn.cursor(cursor_factory=RealDictCursor)
    cur.execute(
        """
        SELECT season_year, current_week
        FROM vffl.leagues
        ORDER BY season_year DESC, current_week DESC
        LIMIT 1;
        """
    )
    league_row = cur.fetchone()
    if not league_row:
        print("Error: Could not resolve current_week from vffl.leagues.")
        cur.close()
        conn.close()
        sys.exit(1)

    year = int(league_row["season_year"])
    current_week = int(league_row["current_week"])
    completed_week = max(1, current_week - 1)

    cur.execute(
        """
        SELECT id, updated_at
        FROM vffl.weekly_recaps
        WHERE season_year = %s AND week = %s;
        """,
        (year, completed_week),
    )
    recap_row = cur.fetchone()
    cur.close()
    conn.close()

    status = {
        "seasonYear": year,
        "currentWeek": current_week,
        "completedWeek": completed_week,
        "exists": recap_row is not None,
        "recapId": recap_row["id"] if recap_row else None,
        "updatedAt": str(recap_row["updated_at"]) if recap_row else None,
    }
    print(json.dumps(status))
    return status


def main():
    if len(sys.argv) >= 2 and sys.argv[1].lower() == "status":
        check_latest_recap_status()
        return

    if len(sys.argv) >= 2 and sys.argv[1].lower() == "init":
        db_url = os.getenv("DATABASE_URL")
        if not db_url:
            print("Error: DATABASE_URL is not set in .env.local")
            sys.exit(1)
        conn = psycopg2.connect(db_url)
        ensure_table_exists(conn)
        conn.close()
        print("Successfully ensured table vffl.weekly_recaps exists in Neon!")
        return

    if len(sys.argv) < 4:
        print("Usage:")
        print("  python scripts/vffl_weekly_recap_helper.py status")
        print("  python scripts/vffl_weekly_recap_helper.py init")
        print("  python scripts/vffl_weekly_recap_helper.py generate <year> <week>")
        print("  python scripts/vffl_weekly_recap_helper.py generate-range <year> <start_week> <end_week>")
        print("  python scripts/vffl_weekly_recap_helper.py extract <year> <week> [output_json_path]")
        print("  python scripts/vffl_weekly_recap_helper.py load <year> <week> <recap_json_path>")
        print("  python scripts/vffl_weekly_recap_helper.py render <year> <week> [output_md_path]")
        sys.exit(1)

    mode = sys.argv[1].lower()
    try:
        year = int(sys.argv[2])
        week = int(sys.argv[3])
    except ValueError:
        print("Error: <year> and <week> must be integers.")
        sys.exit(1)

    if mode == "generate":
        generate_and_load_recap(year, week)
    elif mode == "generate-range":
        if len(sys.argv) < 5:
            print("Error: 'generate-range' requires <year> <start_week> <end_week>.")
            sys.exit(1)
        end_week = int(sys.argv[4])
        for w in range(week, end_week + 1):
            generate_and_load_recap(year, w)
    elif mode == "extract":
        default_out = os.path.join(SCRIPT_DIR, f"recap_context_{year}_wk{week}.json")
        out_path = sys.argv[4] if len(sys.argv) >= 5 else default_out
        extract_context(year, week, out_path)
    elif mode == "extract-range":
        if len(sys.argv) < 5:
            print("Error: 'extract-range' requires <year> <start_week> <end_week>.")
            sys.exit(1)
        end_week = int(sys.argv[4])
        for w in range(week, end_week + 1):
            out_path = os.path.join(SCRIPT_DIR, f"recap_context_{year}_wk{w}.json")
            extract_context(year, w, out_path)
    elif mode == "load":
        if len(sys.argv) < 5:
            print("Error: 'load' mode requires <recap_json_path>.")
            sys.exit(1)
        cleanup = "--cleanup" in sys.argv[5:]
        validate_and_load_recap(year, week, sys.argv[4], cleanup=cleanup)
    elif mode == "load-range":
        if len(sys.argv) < 5:
            print("Error: 'load-range' requires <year> <start_week> <end_week>.")
            sys.exit(1)
        end_week = int(sys.argv[4])
        for w in range(week, end_week + 1):
            in_path = os.path.join(SCRIPT_DIR, f"recap_output_{year}_wk{w}.json")
            validate_and_load_recap(year, w, in_path)
    elif mode == "render":
        default_md = os.path.join(SCRIPT_DIR, f"VFFL_{year}_Week_{week}_Recap.md")
        md_path = sys.argv[4] if len(sys.argv) >= 5 else default_md
        render_markdown_from_neon(year, week, md_path)
    else:
        print(
            f"Error: Unknown mode '{mode}'. Expected 'init', 'generate', 'generate-range', "
            f"'extract', 'extract-range', 'load', 'load-range', or 'render'."
        )
        sys.exit(1)


if __name__ == "__main__":
    main()

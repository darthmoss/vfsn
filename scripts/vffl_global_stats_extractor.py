import os
import sys
import psycopg2
from psycopg2.extras import execute_values
from dotenv import load_dotenv
from espn_api.football import League
from espn_api.football.player import Player
from espn_api.football.constant import PRO_TEAM_MAP, PLAYER_STATS_MAP

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
load_dotenv(dotenv_path=os.path.join(SCRIPT_DIR, "..", ".env.local"))

PLAYER_CARD_BATCH_SIZE = 300

DEFAULT_POSITION_ID_MAP = {
    1: "QB",
    2: "RB",
    3: "WR",
    4: "TE",
    5: "K",
    16: "D/ST",
}


def chunked(seq, size):
    for idx in range(0, len(seq), size):
        yield seq[idx : idx + size]


def parse_cli_args(argv):
    skip_injuries = False
    sync_injuries = False
    positional = []

    for arg in argv[1:]:
        if arg == "--skip-injuries":
            skip_injuries = True
        elif arg == "--sync-injuries":
            sync_injuries = True
        elif arg.startswith("-"):
            print(f"Error: Unknown flag '{arg}'. Supported flags: --skip-injuries, --sync-injuries")
            sys.exit(1)
        else:
            positional.append(arg)

    if skip_injuries and sync_injuries:
        print("Error: Cannot specify both --skip-injuries and --sync-injuries.")
        sys.exit(1)

    if len(positional) >= 2:
        year_str, week_spec = positional[0], positional[1]
    elif sys.stdin.isatty():
        year_str = positional[0] if len(positional) == 1 else input("Enter season year (e.g., 2026): ").strip()
        week_spec = input("Enter week, range, or 'all' (e.g., 12, 1-12, all): ").strip()
    else:
        print("Usage: python vffl_global_stats_extractor.py <year> <week|start-end|all> [--skip-injuries|--sync-injuries]")
        sys.exit(1)

    try:
        year = int(year_str)
    except ValueError:
        print(f"Error: Year '{year_str}' must be a valid integer.")
        sys.exit(1)

    return year, week_spec.strip().lower(), skip_injuries, sync_injuries


def resolve_target_weeks(week_spec, red_league, year, latest_season_in_db):
    final_sp = getattr(red_league, "finalScoringPeriod", 17) or 17
    current_wk = getattr(red_league, "current_week", final_sp) or final_sp
    scoring_sp = getattr(red_league, "scoringPeriodId", current_wk) or current_wk

    if week_spec == "all":
        if year < latest_season_in_db or scoring_sp > final_sp:
            max_wk = final_sp
        else:
            max_wk = max(1, current_wk - 1)
        return list(range(1, max_wk + 1)), True

    if "-" in week_spec:
        parts = week_spec.split("-", 1)
        try:
            start_wk = int(parts[0])
            end_wk = int(parts[1])
        except ValueError:
            print(f"Error: Invalid week range '{week_spec}'. Expected format like '1-12'.")
            sys.exit(1)
        if start_wk < 1 or end_wk < start_wk:
            print(f"Error: Invalid week range '{week_spec}'.")
            sys.exit(1)
        return list(range(start_wk, end_wk + 1)), True

    if "," in week_spec:
        try:
            weeks = sorted({int(p.strip()) for p in week_spec.split(",") if p.strip()})
        except ValueError:
            print(f"Error: Invalid comma-separated weeks '{week_spec}'.")
            sys.exit(1)
        if not weeks or weeks[0] < 1:
            print(f"Error: Invalid week specification '{week_spec}'.")
            sys.exit(1)
        return weeks, len(weeks) > 1

    try:
        wk = int(week_spec)
    except ValueError:
        print(f"Error: Invalid week specification '{week_spec}'.")
        sys.exit(1)
    if wk < 1:
        print(f"Error: Week must be >= 1 (got {wk}).")
        sys.exit(1)
    return [wk], False


def build_schedule_opponent_map(pro_schedule, nfl_db_map):
    """Maps (pro_team_id, week) -> opponent vffl.nfl.id using ESPN pro_schedule."""
    schedule_opp_map = {}
    for team_id, games_by_sp in (pro_schedule or {}).items():
        if not team_id or not isinstance(games_by_sp, dict):
            continue
        for sp_key, games in games_by_sp.items():
            try:
                wk = int(sp_key)
            except (TypeError, ValueError):
                continue
            if not games or not isinstance(games, list):
                continue
            game = games[0]
            if not isinstance(game, dict):
                continue
            away_id = game.get("awayProTeamId")
            home_id = game.get("homeProTeamId")
            opp_pro_id = away_id if home_id == team_id else home_id
            opp_abbrev = PRO_TEAM_MAP.get(opp_pro_id)
            if opp_abbrev and opp_abbrev not in ("None", "FA"):
                opp_nfl_id = nfl_db_map.get(opp_abbrev.upper())
                if opp_nfl_id is not None:
                    schedule_opp_map[(int(team_id), wk)] = opp_nfl_id
    return schedule_opp_map


def gather_candidate_player_ids(cursor, year, target_weeks, leagues):
    """Collects the complete player ID universe from ESPN pools, rosters, drafts, D/STs, and historical DB refs."""
    candidate_ids = set()

    # 1. All 32 NFL D/ST team IDs (-16001 .. -16034)
    for pro_team_id in PRO_TEAM_MAP:
        if pro_team_id != 0:
            candidate_ids.add(-16000 - int(pro_team_id))

    # 2. ESPN global player pool (FREEAGENT + WAIVERS + ONTEAM)
    primary_league = leagues[0]
    ref_week = min(max(target_weeks), getattr(primary_league, "finalScoringPeriod", 17) or 17)
    pool_ids = primary_league.espn_request.get_player_pool_ids(week=ref_week, page_size=1000)
    candidate_ids.update(pid for pid in pool_ids if isinstance(pid, int) and pid != 0)

    # 3. Current rosters and draft picks across available leagues (Red + Black)
    for lg in leagues:
        for team in getattr(lg, "teams", []) or []:
            for p in getattr(team, "roster", []) or []:
                pid = getattr(p, "playerId", None)
                if isinstance(pid, int) and pid != 0:
                    candidate_ids.add(pid)
        for pick in getattr(lg, "draft", []) or []:
            pid = getattr(pick, "playerId", None)
            if isinstance(pid, int) and pid != 0:
                candidate_ids.add(pid)

    # 4. Existing database player references for this season (protects retired / historical players)
    cursor.execute(
        """
        SELECT DISTINCT player_id FROM (
            SELECT r.player_id
            FROM vffl.matchup_rosters r
            JOIN vffl.matchups m ON r.matchup_id = m.id
            WHERE m.season_year = %s
            UNION
            SELECT player_id FROM vffl.draft WHERE season_year = %s
            UNION
            SELECT player_id FROM vffl.transactions WHERE season_year = %s
            UNION
            SELECT player_id FROM vffl.player_stats WHERE season_year = %s
            UNION
            SELECT player_id FROM vffl.weekly_player_status WHERE season_year = %s
        ) db_refs
        WHERE player_id IS NOT NULL AND player_id <> 0;
        """,
        (year, year, year, year, year),
    )
    for (pid,) in cursor.fetchall():
        candidate_ids.add(int(pid))

    return sorted(candidate_ids)


def extract_raw_player_dict(wrap):
    if not isinstance(wrap, dict):
        return {}
    if "playerPoolEntry" in wrap and isinstance(wrap["playerPoolEntry"], dict):
        return wrap["playerPoolEntry"].get("player", {}) or {}
    return wrap.get("player", {}) or {}


def main():
    year, week_spec, skip_injuries, sync_injuries = parse_cli_args(sys.argv)

    db_url = os.getenv("DATABASE_URL")
    red_id_raw = os.getenv("ESPN_LEAGUE_ID_RED")
    black_id_raw = os.getenv("ESPN_LEAGUE_ID_BLACK")
    espn_s2 = os.getenv("ESPN_S2")
    swid = os.getenv("ESPN_SWID")

    if not db_url or not red_id_raw:
        print("Error: DATABASE_URL and ESPN_LEAGUE_ID_RED must be configured in .env.local.")
        sys.exit(1)

    red_id = int(red_id_raw)
    black_id = int(black_id_raw) if black_id_raw else None

    print("Connecting to Neon Postgres...")
    conn = psycopg2.connect(db_url)
    cursor = conn.cursor()

    cursor.execute("SELECT COALESCE(MAX(season_year), %s) FROM vffl.leagues;", (year,))
    latest_season_in_db = int(cursor.fetchone()[0])

    cursor.execute("SELECT abbrev, id FROM vffl.nfl;")
    nfl_db_map = {row[0].upper(): row[1] for row in cursor.fetchall()}

    cursor.execute("SELECT id, position FROM vffl.players;")
    existing_player_positions = {row[0]: row[1] for row in cursor.fetchall()}

    print(f"Connecting to ESPN Red League {red_id} for {year}...")
    red_league = League(league_id=red_id, year=year, espn_s2=espn_s2, swid=swid)
    leagues = [red_league]

    if black_id and black_id != red_id:
        try:
            print(f"Connecting to ESPN Black League {black_id} for {year}...")
            black_league = League(league_id=black_id, year=year, espn_s2=espn_s2, swid=swid)
            leagues.append(black_league)
        except Exception as exc:
            print(f"Note: Black League {black_id} unavailable for {year} ({exc}). Continuing with Red League...")

    target_weeks, is_multi_week = resolve_target_weeks(week_spec, red_league, year, latest_season_in_db)
    target_weeks_set = set(target_weeks)
    weeks_label = (
        f"Week {target_weeks[0]}"
        if len(target_weeks) == 1
        else f"Weeks {target_weeks[0]}-{target_weeks[-1]} ({len(target_weeks)} weeks)"
    )
    print(f"Target extraction window: {year} {weeks_label}")

    # Build NFL schedule opponent map once for the season
    print(f"Fetching {year} NFL pro schedule...")
    pro_schedule = red_league._get_all_pro_schedule()
    schedule_opp_map = build_schedule_opponent_map(pro_schedule, nfl_db_map)

    # Gather complete player universe (no current-ownership blind spots)
    candidate_ids = gather_candidate_player_ids(cursor, year, target_weeks, leagues)
    print(f"Gathered {len(candidate_ids)} candidate player IDs across ESPN pool, rosters, drafts, and DB.")

    max_scoring_period = max(
        max(target_weeks),
        getattr(red_league, "finalScoringPeriod", 17) or 17,
        18,
    )

    print(
        f"Fetching full player cards in batches of {PLAYER_CARD_BATCH_SIZE} "
        f"(max_scoring_period={max_scoring_period})..."
    )

    players_upsert_rows = {}
    injury_snapshot_by_player = {}
    stat_rows = []
    pruned_zero_count = 0
    carded_player_count = 0

    for batch_idx, batch_ids in enumerate(chunked(candidate_ids, PLAYER_CARD_BATCH_SIZE), start=1):
        card_data = red_league.espn_request.get_player_card(batch_ids, max_scoring_period)
        wraps = card_data.get("players", []) if isinstance(card_data, dict) else []
        print(f"  Batch {batch_idx}: requested {len(batch_ids)} IDs -> received {len(wraps)} player cards")

        for wrap in wraps:
            if not isinstance(wrap, dict):
                continue
            p_obj = Player(wrap, year)
            player_id = getattr(p_obj, "playerId", None)
            if not isinstance(player_id, int) or player_id == 0:
                continue

            carded_player_count += 1
            raw_player = extract_raw_player_dict(wrap)

            # Resolve position safely (vffl.players.position is NOT NULL)
            position = getattr(p_obj, "position", None) or ""
            if not position:
                position = (
                    DEFAULT_POSITION_ID_MAP.get(raw_player.get("defaultPositionId"))
                    or existing_player_positions.get(player_id)
                    or "UNK"
                )

            name = getattr(p_obj, "name", None) or raw_player.get("fullName") or "Unknown"

            # Inspect raw actual weekly stat entries for this season to capture per-week proTeamId & stats
            top_pro_team_id = int(raw_player.get("proTeamId") or wrap.get("proTeamId") or 0)
            if top_pro_team_id == 0 and -16040 <= player_id < -16000:
                top_pro_team_id = -player_id - 16000

            weekly_actual_entries = {}
            latest_wk_pro_team_id = 0
            latest_wk_seen = -1

            for s in raw_player.get("stats", []) or []:
                if (
                    s.get("seasonId") != year
                    or s.get("statSourceId") != 0
                    or s.get("statSplitTypeId") == 2
                ):
                    continue
                sp = s.get("scoringPeriodId")
                if not isinstance(sp, int) or sp < 1:
                    continue
                s_pro_team_id = int(s.get("proTeamId") or 0)
                if s_pro_team_id != 0 and sp > latest_wk_seen:
                    latest_wk_seen = sp
                    latest_wk_pro_team_id = s_pro_team_id
                if sp in target_weeks_set:
                    weekly_actual_entries[sp] = s

            # Resolve player's NFL team ID for vffl.players:
            # Prefer top-level proTeamId; if FA/None (0), fall back to latest actual week proTeamId in this season
            resolved_player_pro_team_id = top_pro_team_id if top_pro_team_id != 0 else latest_wk_pro_team_id
            player_team_abbrev = PRO_TEAM_MAP.get(resolved_player_pro_team_id)
            player_nfl_id = (
                nfl_db_map.get(player_team_abbrev.upper())
                if player_team_abbrev and player_team_abbrev not in ("None", "FA")
                else None
            )

            players_upsert_rows[player_id] = (player_id, name, position, player_nfl_id)

            # Capture current injury attributes for live-week status sync if needed
            inj_status = getattr(p_obj, "injuryStatus", None) or "ACTIVE"
            is_injured = bool(getattr(p_obj, "injured", False))
            injury_snapshot_by_player[player_id] = (str(inj_status), is_injured)

            # Extract granular weekly stats for all requested weeks
            for wk, s in weekly_actual_entries.items():
                raw_stats = s.get("stats") or {}
                raw_applied = s.get("appliedStats") or {}
                if not raw_stats and not raw_applied:
                    continue

                wk_pro_team_id = int(s.get("proTeamId") or 0)
                if wk_pro_team_id == 0:
                    wk_pro_team_id = resolved_player_pro_team_id
                opponent_id = schedule_opp_map.get((wk_pro_team_id, wk)) if wk_pro_team_id else None

                breakdown = {}
                for k, v in raw_stats.items():
                    mapped_k = str(PLAYER_STATS_MAP.get(int(k), str(k)))
                    breakdown[mapped_k] = float(v) if v is not None else 0.0

                points_breakdown = {}
                for k, v in raw_applied.items():
                    mapped_k = str(PLAYER_STATS_MAP.get(int(k), str(k)))
                    points_breakdown[mapped_k] = points_breakdown.get(mapped_k, 0.0) + (
                        float(v) if v is not None else 0.0
                    )

                all_stat_keys = sorted(set(breakdown.keys()) | set(points_breakdown.keys()))
                for stat_id in all_stat_keys:
                    stat_value = float(breakdown.get(stat_id, 0.0) or 0.0)
                    stat_points = float(points_breakdown.get(stat_id, 0.0) or 0.0)

                    # Prune zero-value, zero-point rows (e.g., unhit D/ST yardage/PA tiers)
                    if stat_value == 0.0 and stat_points == 0.0:
                        pruned_zero_count += 1
                        continue

                    stat_rows.append(
                        (
                            year,
                            wk,
                            player_id,
                            opponent_id,
                            stat_id,
                            stat_value,
                            stat_points,
                        )
                    )

    # 1. Foreign Key Safeguard: Upsert vffl.players before touching child tables
    print(f"Upserting {len(players_upsert_rows)} players into vffl.players (latest_season={latest_season_in_db})...")
    if players_upsert_rows:
        if year >= latest_season_in_db:
            players_upsert_sql = """
                INSERT INTO vffl.players (id, name, position, nfl_id)
                VALUES %s
                ON CONFLICT (id) DO UPDATE
                SET name = EXCLUDED.name,
                    position = CASE
                        WHEN EXCLUDED.position IS NOT NULL AND EXCLUDED.position <> '' AND EXCLUDED.position <> 'UNK'
                        THEN EXCLUDED.position
                        ELSE vffl.players.position
                    END,
                    nfl_id = COALESCE(EXCLUDED.nfl_id, vffl.players.nfl_id);
            """
        else:
            # Historical backfill safeguard: never overwrite current NFL team on active players
            players_upsert_sql = """
                INSERT INTO vffl.players (id, name, position, nfl_id)
                VALUES %s
                ON CONFLICT (id) DO UPDATE
                SET name = CASE
                        WHEN vffl.players.name IS NULL OR vffl.players.name = 'Unknown'
                        THEN EXCLUDED.name
                        ELSE vffl.players.name
                    END,
                    position = CASE
                        WHEN vffl.players.position IS NULL OR vffl.players.position = '' OR vffl.players.position = 'UNK'
                        THEN EXCLUDED.position
                        ELSE vffl.players.position
                    END,
                    nfl_id = COALESCE(vffl.players.nfl_id, EXCLUDED.nfl_id);
            """
        execute_values(cursor, players_upsert_sql, list(players_upsert_rows.values()), page_size=500)

    # 2. Weekly Injury Status Sync (preserves historical game-time snapshots during backfills)
    league_current_week = getattr(red_league, "current_week", 1) or 1
    if skip_injuries:
        injury_sync_weeks = []
        print(f"Skipping vffl.weekly_player_status updates (--skip-injuries enabled).")
    elif sync_injuries:
        injury_sync_weeks = list(target_weeks)
    else:
        cursor.execute(
            """
            SELECT week, COUNT(*)
            FROM vffl.weekly_player_status
            WHERE season_year = %s AND week = ANY(%s)
            GROUP BY week;
            """,
            (year, target_weeks),
        )
        existing_injury_counts = {int(r[0]): int(r[1]) for r in cursor.fetchall()}
        injury_sync_weeks = []
        preserved_weeks = []
        for wk in target_weeks:
            existing_cnt = existing_injury_counts.get(wk, 0)
            is_live_window = (not is_multi_week) and (year >= latest_season_in_db) and (wk >= league_current_week - 1)
            if existing_cnt == 0 or is_live_window:
                injury_sync_weeks.append(wk)
            else:
                preserved_weeks.append(wk)
        if preserved_weeks:
            print(
                f"Preserving existing historical vffl.weekly_player_status snapshots for "
                f"{year} weeks {preserved_weeks} (use --sync-injuries to overwrite)."
            )

    if injury_sync_weeks:
        print(f"Syncing vffl.weekly_player_status for {year} weeks {injury_sync_weeks}...")
        cursor.execute(
            "DELETE FROM vffl.weekly_player_status WHERE season_year = %s AND week = ANY(%s);",
            (year, injury_sync_weeks),
        )
        injury_rows = [
            (year, wk, pid, status, is_inj)
            for wk in injury_sync_weeks
            for pid, (status, is_inj) in injury_snapshot_by_player.items()
        ]
        if injury_rows:
            execute_values(
                cursor,
                """
                INSERT INTO vffl.weekly_player_status (season_year, week, player_id, injury_status, is_injured)
                VALUES %s;
                """,
                injury_rows,
                page_size=1000,
            )
        print(f"Successfully inserted {len(injury_rows)} injury status records!")

    # 3. Idempotent Wipe & Bulk Insert of vffl.player_stats
    print(f"Wiping existing vffl.player_stats for {year} {weeks_label}...")
    cursor.execute(
        "DELETE FROM vffl.player_stats WHERE season_year = %s AND week = ANY(%s);",
        (year, target_weeks),
    )

    print(
        f"Bulk inserting {len(stat_rows)} granular stat records into vffl.player_stats "
        f"(pruned {pruned_zero_count} zero-value/zero-point rows)..."
    )
    if stat_rows:
        execute_values(
            cursor,
            """
            INSERT INTO vffl.player_stats (
                season_year, week, player_id, opponent_id, stat_id, stat_value, stat_points
            ) VALUES %s;
            """,
            stat_rows,
            page_size=2000,
        )

    conn.commit()
    cursor.close()
    conn.close()
    print(
        f"Completed {year} {weeks_label}: carded {carded_player_count} players, "
        f"inserted {len(stat_rows)} stat rows, pruned {pruned_zero_count} (0, 0) rows!"
    )


if __name__ == "__main__":
    main()

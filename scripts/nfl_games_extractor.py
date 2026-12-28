"""
ESPN Public NFL API -> Neon PostgreSQL (nfl.games) extractor.

Fetches NFL Regular Season (seasontype=2, weeks 1-18) and Postseason
(seasontype=3, weeks 1, 2, 3, 5 — excluding Pro Bowl week 4) schedules,
scores, quarter linescores, and venue/broadcast metadata for 2023-2026
(or a targeted season/week), and upserts idempotently into nfl.games.

Usage:
    # Backfill default 2023-2026 range (Regular Season + Playoffs)
    python scripts/nfl_games_extractor.py

    # Backfill a custom year range
    python scripts/nfl_games_extractor.py --start-year 2023 --end-year 2025

    # Target a specific season (and optional season-type / week)
    python scripts/nfl_games_extractor.py --season 2025
    python scripts/nfl_games_extractor.py --season 2025 --season-type 2 --week 1
    python scripts/nfl_games_extractor.py --season 2025 --season-type 3 --week 5

    # Dry run (fetch & parse ESPN payloads without writing to Neon)
    python scripts/nfl_games_extractor.py --season 2024 --season-type 3 --week 5 --dry-run
"""

import argparse
import os
import sys
import time
import requests
import psycopg2
from dotenv import load_dotenv

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
load_dotenv(dotenv_path=os.path.join(SCRIPT_DIR, "..", ".env.local"))

ESPN_SCOREBOARD_URL = (
    "https://site.api.espn.com/apis/site/v2/sports/football/nfl/scoreboard"
)

REGULAR_SEASON_WEEKS = list(range(1, 19))  # Weeks 1-18
PLAYOFF_WEEKS = [1, 2, 3, 5]               # Wild Card, Divisional, Conf Champ, Super Bowl (skip week 4 Pro Bowl)

PLAYOFF_ROUND_NAMES = {
    1: "Wild Card",
    2: "Divisional",
    3: "Conference Championship",
    5: "Super Bowl",
}

# Canonical 32 ESPN NFL team IDs (used as fallback in --dry-run mode)
VALID_NFL_TEAM_IDS = {
    1, 2, 3, 4, 5, 6, 7, 8, 9, 10,
    11, 12, 13, 14, 15, 16, 17, 18, 19, 20,
    21, 22, 23, 24, 25, 26, 27, 28, 29, 30,
    33, 34,
}


def get_round_name(season_type, week):
    if season_type == 2:
        return f"Week {week}"
    if season_type == 3:
        return PLAYOFF_ROUND_NAMES.get(week, f"Playoff Week {week}")
    return f"Week {week}"


def safe_int(value):
    if value is None or value == "":
        return None
    try:
        return int(round(float(value)))
    except (TypeError, ValueError):
        return None


def parse_linescores(linescores):
    """
    Parse ESPN competitor linescores into (q1, q2, q3, q4, ot).
    Multiple overtime periods (period >= 5) are summed into ot; returns None if no OT.
    """
    quarters = {1: None, 2: None, 3: None, 4: None}
    ot_total = None

    for idx, entry in enumerate(linescores or [], start=1):
        val = safe_int(entry.get("value"))
        if val is None:
            continue
        period = safe_int(entry.get("period")) or idx
        if 1 <= period <= 4:
            quarters[period] = val
        elif period >= 5:
            ot_total = (ot_total or 0) + val

    return quarters[1], quarters[2], quarters[3], quarters[4], ot_total


def extract_broadcast(competition):
    """Extract broadcast network string cleanly from ESPN competition payload."""
    direct = competition.get("broadcast")
    if isinstance(direct, str) and direct.strip():
        return direct.strip()[:100]

    broadcasts = competition.get("broadcasts") or []
    national_names = []
    other_names = []
    for item in broadcasts:
        market = str(item.get("market") or "").lower()
        for name in item.get("names") or []:
            cleaned = str(name).strip()
            if not cleaned:
                continue
            if market == "national":
                if cleaned not in national_names:
                    national_names.append(cleaned)
            else:
                if cleaned not in other_names:
                    other_names.append(cleaned)

    names = national_names or other_names
    if not names:
        return None
    return " / ".join(names)[:100]


def fetch_scoreboard(session, year, season_type, week, timeout=20, retries=3):
    params = {
        "dates": year,
        "seasontype": season_type,
        "week": week,
    }
    last_exc = None
    for attempt in range(1, retries + 1):
        try:
            resp = session.get(ESPN_SCOREBOARD_URL, params=params, timeout=timeout)
            resp.raise_for_status()
            return resp.json()
        except requests.RequestException as exc:
            last_exc = exc
            if attempt < retries:
                time.sleep(attempt * 1.5)
    raise RuntimeError(
        f"Failed to fetch ESPN scoreboard (year={year}, seasontype={season_type}, week={week}) "
        f"after {retries} attempts: {last_exc}"
    )


def parse_event(event, requested_year, requested_season_type, requested_week, valid_team_ids):
    """
    Parse a single ESPN scoreboard event into an nfl.games record dict.
    Returns (record_dict, skip_reason). Exactly one of the two is None.
    """
    event_id = safe_int(event.get("id"))
    if event_id is None:
        return None, "missing numeric event id"

    # Guard against ESPN returning current-week fallback events for unpopulated future weeks
    ev_season = event.get("season") or {}
    ev_year = safe_int(ev_season.get("year"))
    ev_type = safe_int(ev_season.get("type"))
    ev_week = safe_int((event.get("week") or {}).get("number"))

    if ev_year is not None and ev_year != requested_year:
        return None, f"mismatched season year (got {ev_year}, expected {requested_year})"
    if ev_type is not None and ev_type != requested_season_type:
        return None, f"mismatched season type (got {ev_type}, expected {requested_season_type})"
    if ev_week is not None and ev_week != requested_week:
        return None, f"mismatched week (got {ev_week}, expected {requested_week})"

    # Explicit Pro Bowl exclusion
    if requested_season_type == 3 and requested_week == 4:
        return None, "Pro Bowl excluded"

    competitions = event.get("competitions") or []
    if not competitions:
        return None, f"event {event_id} missing competitions array"
    comp = competitions[0]

    competitors = comp.get("competitors") or []
    home_comp = next((c for c in competitors if c.get("homeAway") == "home"), None)
    away_comp = next((c for c in competitors if c.get("homeAway") == "away"), None)
    if not home_comp or not away_comp:
        return None, f"event {event_id} missing home/away competitor"

    home_team_id = safe_int((home_comp.get("team") or {}).get("id"))
    away_team_id = safe_int((away_comp.get("team") or {}).get("id"))
    if home_team_id not in valid_team_ids or away_team_id not in valid_team_ids:
        return None, (
            f"event {event_id} has TBD/non-NFL team IDs "
            f"(away={away_team_id}, home={home_team_id})"
        )

    status_type = (comp.get("status") or {}).get("type") or {}
    status_name = str(status_type.get("name") or "STATUS_SCHEDULED").strip()[:50]
    status_detail_raw = (
        status_type.get("shortDetail")
        or status_type.get("detail")
        or status_type.get("description")
    )
    status_detail = str(status_detail_raw).strip()[:100] if status_detail_raw else None

    kickoff_at = comp.get("date") or event.get("date")

    venue = comp.get("venue") or {}
    address = venue.get("address") or {}
    venue_name = venue.get("fullName")
    venue_city = address.get("city")
    venue_state = address.get("state")
    is_indoor = venue.get("indoor") if "indoor" in venue else None
    is_neutral_site = bool(comp.get("neutralSite", False))
    broadcast = extract_broadcast(comp)

    if status_name == "STATUS_SCHEDULED":
        home_score = None
        away_score = None
        home_q1 = home_q2 = home_q3 = home_q4 = home_ot = None
        away_q1 = away_q2 = away_q3 = away_q4 = away_ot = None
    else:
        home_score = safe_int(home_comp.get("score"))
        away_score = safe_int(away_comp.get("score"))
        home_q1, home_q2, home_q3, home_q4, home_ot = parse_linescores(
            home_comp.get("linescores")
        )
        away_q1, away_q2, away_q3, away_q4, away_ot = parse_linescores(
            away_comp.get("linescores")
        )

    return {
        "id": event_id,
        "season_year": requested_year,
        "season_type": requested_season_type,
        "week": requested_week,
        "round_name": get_round_name(requested_season_type, requested_week),
        "kickoff_at": kickoff_at,
        "status": status_name,
        "status_detail": status_detail,
        "venue_name": str(venue_name)[:150] if venue_name else None,
        "venue_city": str(venue_city)[:100] if venue_city else None,
        "venue_state": str(venue_state)[:50] if venue_state else None,
        "is_indoor": bool(is_indoor) if is_indoor is not None else None,
        "is_neutral_site": is_neutral_site,
        "broadcast": broadcast,
        "home_team_id": home_team_id,
        "away_team_id": away_team_id,
        "home_score": home_score,
        "away_score": away_score,
        "home_q1": home_q1,
        "home_q2": home_q2,
        "home_q3": home_q3,
        "home_q4": home_q4,
        "home_ot": home_ot,
        "away_q1": away_q1,
        "away_q2": away_q2,
        "away_q3": away_q3,
        "away_q4": away_q4,
        "away_ot": away_ot,
    }, None


UPSERT_GAME_SQL = """
    INSERT INTO nfl.games (
        id, season_year, season_type, week, round_name,
        kickoff_at, status, status_detail,
        venue_name, venue_city, venue_state, is_indoor, is_neutral_site, broadcast,
        home_team_id, away_team_id, home_score, away_score,
        home_q1, home_q2, home_q3, home_q4, home_ot,
        away_q1, away_q2, away_q3, away_q4, away_ot,
        updated_at
    ) VALUES (
        %(id)s, %(season_year)s, %(season_type)s, %(week)s, %(round_name)s,
        %(kickoff_at)s, %(status)s, %(status_detail)s,
        %(venue_name)s, %(venue_city)s, %(venue_state)s, %(is_indoor)s, %(is_neutral_site)s, %(broadcast)s,
        %(home_team_id)s, %(away_team_id)s, %(home_score)s, %(away_score)s,
        %(home_q1)s, %(home_q2)s, %(home_q3)s, %(home_q4)s, %(home_ot)s,
        %(away_q1)s, %(away_q2)s, %(away_q3)s, %(away_q4)s, %(away_ot)s,
        NOW()
    )
    ON CONFLICT (id) DO UPDATE SET
        season_year = EXCLUDED.season_year,
        season_type = EXCLUDED.season_type,
        week = EXCLUDED.week,
        round_name = EXCLUDED.round_name,
        kickoff_at = EXCLUDED.kickoff_at,
        status = EXCLUDED.status,
        status_detail = EXCLUDED.status_detail,
        venue_name = EXCLUDED.venue_name,
        venue_city = EXCLUDED.venue_city,
        venue_state = EXCLUDED.venue_state,
        is_indoor = EXCLUDED.is_indoor,
        is_neutral_site = EXCLUDED.is_neutral_site,
        broadcast = EXCLUDED.broadcast,
        home_team_id = EXCLUDED.home_team_id,
        away_team_id = EXCLUDED.away_team_id,
        home_score = EXCLUDED.home_score,
        away_score = EXCLUDED.away_score,
        home_q1 = EXCLUDED.home_q1,
        home_q2 = EXCLUDED.home_q2,
        home_q3 = EXCLUDED.home_q3,
        home_q4 = EXCLUDED.home_q4,
        home_ot = EXCLUDED.home_ot,
        away_q1 = EXCLUDED.away_q1,
        away_q2 = EXCLUDED.away_q2,
        away_q3 = EXCLUDED.away_q3,
        away_q4 = EXCLUDED.away_q4,
        away_ot = EXCLUDED.away_ot,
        updated_at = NOW();
"""


def build_schedule_targets(years, season_type_filter=None, week_filter=None):
    """Build list of (year, season_type, week) tuples to fetch."""
    targets = []
    season_types = [season_type_filter] if season_type_filter is not None else [2, 3]

    for year in years:
        for stype in season_types:
            if week_filter is not None:
                if stype == 3 and week_filter == 4:
                    print(f"[SKIP] {year} season_type=3 week=4 (Pro Bowl excluded)")
                    continue
                weeks = [week_filter]
            else:
                weeks = REGULAR_SEASON_WEEKS if stype == 2 else PLAYOFF_WEEKS

            for wk in weeks:
                targets.append((year, stype, wk))

    return targets


def load_valid_team_ids(conn):
    with conn.cursor() as cursor:
        cursor.execute("SELECT id FROM nfl.teams;")
        rows = cursor.fetchall()
    return {int(row[0]) for row in rows}


def parse_args(argv=None):
    parser = argparse.ArgumentParser(
        description="Fetch NFL games from ESPN public API and upsert into nfl.games."
    )
    parser.add_argument(
        "--start-year",
        type=int,
        default=2023,
        help="Start season year for backfill range (default: 2023).",
    )
    parser.add_argument(
        "--end-year",
        type=int,
        default=2026,
        help="End season year for backfill range, inclusive (default: 2026).",
    )
    parser.add_argument(
        "--season",
        type=int,
        default=None,
        help="Target a single season year (overrides --start-year / --end-year).",
    )
    parser.add_argument(
        "--season-type",
        type=int,
        choices=[2, 3],
        default=None,
        help="Optional season type filter: 2=Regular Season, 3=Postseason.",
    )
    parser.add_argument(
        "--week",
        type=int,
        default=None,
        help="Optional specific week number (Reg Season 1-18; Playoffs 1,2,3,5).",
    )
    parser.add_argument(
        "--dry-run",
        action="store_true",
        help="Fetch and parse ESPN API without writing to Neon PostgreSQL.",
    )
    parser.add_argument(
        "--timeout",
        type=int,
        default=20,
        help="HTTP request timeout in seconds (default: 20).",
    )
    parser.add_argument(
        "--delay",
        type=float,
        default=0.15,
        help="Delay in seconds between ESPN API requests (default: 0.15).",
    )
    return parser.parse_args(argv)


def main(argv=None):
    args = parse_args(argv)

    if args.season is not None:
        years = [args.season]
    else:
        if args.start_year > args.end_year:
            print("Error: --start-year cannot be greater than --end-year.", file=sys.stderr)
            return 1
        years = list(range(args.start_year, args.end_year + 1))

    targets = build_schedule_targets(
        years=years,
        season_type_filter=args.season_type,
        week_filter=args.week,
    )
    if not targets:
        print("No valid (season, season_type, week) targets to process.")
        return 0

    conn = None
    valid_team_ids = set(VALID_NFL_TEAM_IDS)

    if not args.dry_run:
        db_url = os.getenv("DATABASE_URL")
        if not db_url:
            print("Error: DATABASE_URL is not set in ../.env.local or environment.", file=sys.stderr)
            return 1
        print("Connecting to Neon Postgres...")
        conn = psycopg2.connect(db_url)
        db_team_ids = load_valid_team_ids(conn)
        if not db_team_ids:
            conn.close()
            print(
                "Error: nfl.teams is empty. Run scripts/nfl_teams_extractor.py first.",
                file=sys.stderr,
            )
            return 1
        valid_team_ids = db_team_ids
        print(f"Loaded {len(valid_team_ids)} valid NFL team IDs from nfl.teams.")

    session = requests.Session()
    session.headers.update({"User-Agent": "VFSN-Analytics/1.0"})

    total_upserted = 0
    total_skipped = 0

    try:
        for idx, (year, stype, wk) in enumerate(targets):
            round_label = get_round_name(stype, wk)
            try:
                payload = fetch_scoreboard(
                    session, year, stype, wk, timeout=args.timeout
                )
            except Exception as exc:
                print(f"[ERROR] {year} stype={stype} wk={wk} ({round_label}): {exc}")
                continue

            events = payload.get("events") or []
            week_records = []
            week_skipped = 0

            for event in events:
                rec, skip_reason = parse_event(
                    event, year, stype, wk, valid_team_ids
                )
                if skip_reason is not None:
                    week_skipped += 1
                    print(f"  [SKIP] {year} {round_label}: {skip_reason}")
                    continue
                week_records.append(rec)

            if conn is not None and week_records:
                with conn.cursor() as cursor:
                    for rec in week_records:
                        cursor.execute(UPSERT_GAME_SQL, rec)
                conn.commit()

            total_upserted += len(week_records)
            total_skipped += week_skipped

            action_word = "parsed (dry-run)" if args.dry_run else "upserted"
            print(
                f"[{year} | stype={stype} | {round_label:23s}] "
                f"{len(week_records):2d} {action_word}, {week_skipped} skipped"
            )

            if args.dry_run and week_records:
                sample = week_records[0]
                print(
                    f"    sample: id={sample['id']} "
                    f"away={sample['away_team_id']}({sample['away_score']}) @ "
                    f"home={sample['home_team_id']}({sample['home_score']}) "
                    f"status={sample['status']} ({sample['status_detail']}) "
                    f"q_home=({sample['home_q1']},{sample['home_q2']},{sample['home_q3']},{sample['home_q4']},OT={sample['home_ot']}) "
                    f"venue={sample['venue_name']} broadcast={sample['broadcast']}"
                )

            if args.delay > 0 and idx < len(targets) - 1:
                time.sleep(args.delay)
    finally:
        if conn is not None:
            conn.close()

    mode_label = "Dry run" if args.dry_run else "Ingestion"
    print(
        f"\n{mode_label} complete! Total games processed: {total_upserted}, skipped: {total_skipped}."
    )
    return 0


if __name__ == "__main__":
    sys.exit(main())

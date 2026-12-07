"""
One-time (idempotent) historical backfill of `vffl.weekly_player_status` for 2023-2025
using authoritative nflverse weekly rosters + NFL injury reports.

Why this exists:
  ESPN's `espn_api` only returns a single end-of-season status snapshot for completed
  historical seasons, leaving 2023-2025 with 0 `INJURY_RESERVE` rows and inaccurate
  weekly injury designations. nflverse provides true week-by-week NFL roster statuses
  (IR, PUP, NFI, Suspended, Active, Inactive) and official weekly injury reports
  (Out, Doubtful, Questionable) for all NFL players (rostered or unrostered).

Usage:
  python vffl_backfill_historical_injuries.py --dry-run
  python vffl_backfill_historical_injuries.py --seasons 2023 2024 2025
"""

import argparse
import csv
import io
import os
import re
import sys
from collections import Counter, defaultdict
from datetime import datetime, timezone

import psycopg2
from psycopg2.extras import execute_values
import requests
from dotenv import load_dotenv

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
load_dotenv(dotenv_path=os.path.join(SCRIPT_DIR, "..", ".env.local"))

NFLVERSE_BASE = "https://github.com/nflverse/nflverse-data/releases/download"
PLAYERS_URL = f"{NFLVERSE_BASE}/players/players.csv"
ROSTER_WEEKLY_URL = f"{NFLVERSE_BASE}/weekly_rosters/roster_weekly_{{year}}.csv"
INJURIES_URL = f"{NFLVERSE_BASE}/injuries/injuries_{{year}}.csv"

MAX_FANTASY_WEEK = 17
PROTECTED_MIN_SEASON = 2026

# NFL roster status_description_abbr codes under status='RES' that represent
# injury/illness reserve designations (IR, IR-DFR, PUP, NFI, NFI-DFR, PUP-DFR, Reserve/IR transition).
IR_RES_ABBRS = {"R01", "R48", "R04", "R05", "R27", "R47", "R49", "A01"}
# NFL roster status_description_abbr codes under status='RES' that represent suspensions.
SUSP_RES_ABBRS = {"R40", "R33"}

# Status priority (higher wins when a player has multiple records in the same week).
STATUS_PRIORITY = {
    "ACTIVE": 1,
    "SUSPENSION": 2,
    "QUESTIONABLE": 3,
    "DOUBTFUL": 4,
    "OUT": 5,
    "INJURY_RESERVE": 6,
}

STATUS_IS_INJURED = {
    "ACTIVE": False,
    "SUSPENSION": False,
    "QUESTIONABLE": False,
    "DOUBTFUL": False,
    "OUT": True,
    "INJURY_RESERVE": True,
}

SPOT_CHECKS = [
    (2025, 3915511, "Joe Burrow"),
    (2024, 3117251, "Christian McCaffrey"),
    (2024, 4678008, "Jonathon Brooks"),
]

SUFFIX_RE = re.compile(r"\b(jr|sr|ii|iii|iv|v)\b\.?", re.IGNORECASE)
NON_ALNUM_RE = re.compile(r"[^a-z0-9]+")


def normalize_name(name: str) -> str:
    if not name:
        return ""
    s = SUFFIX_RE.sub("", name.lower())
    return NON_ALNUM_RE.sub("", s)


def parse_int(val) -> int | None:
    if val is None:
        return None
    s = str(val).strip()
    if not s:
        return None
    try:
        # Handle float-formatted IDs like "3915511.0"
        return int(float(s))
    except ValueError:
        return None


def fetch_csv(url: str) -> list[dict[str, str]]:
    print(f"Fetching {url} ...")
    resp = requests.get(url, timeout=90)
    resp.raise_for_status()
    rows = list(csv.DictReader(io.StringIO(resp.text)))
    print(f"  -> {len(rows):,} rows")
    return rows


def classify_roster_row(status: str, desc_abbr: str) -> str:
    status = (status or "").strip().upper()
    desc_abbr = (desc_abbr or "").strip().upper()
    if status == "PUP":
        return "INJURY_RESERVE"
    if status == "RES":
        if desc_abbr in IR_RES_ABBRS:
            return "INJURY_RESERVE"
        if desc_abbr in SUSP_RES_ABBRS:
            return "SUSPENSION"
        return "ACTIVE"
    if status == "EXE" and desc_abbr == "E02":
        return "SUSPENSION"
    return "ACTIVE"


def classify_injury_row(report_status: str) -> str:
    rs = (report_status or "").strip().lower()
    if rs == "out":
        return "OUT"
    if rs == "doubtful":
        return "DOUBTFUL"
    if rs == "questionable":
        return "QUESTIONABLE"
    return "ACTIVE"


def merge_status(existing: str | None, candidate: str) -> str:
    if existing is None:
        return candidate
    if STATUS_PRIORITY[candidate] > STATUS_PRIORITY[existing]:
        return candidate
    return existing


def load_vffl_players(cursor):
    """Return valid player IDs, metadata, and unambiguous (norm_name, pos) -> player_id map."""
    cursor.execute("SELECT id, name, position FROM vffl.players WHERE id > 0;")
    valid_ids = set()
    player_info = {}
    name_pos_buckets = defaultdict(list)

    for pid, name, pos in cursor.fetchall():
        valid_ids.add(pid)
        player_info[pid] = (name, pos)
        norm = normalize_name(name)
        pos_norm = (pos or "").strip().upper()
        if norm and pos_norm:
            name_pos_buckets[(norm, pos_norm)].append(pid)

    # Keep only unambiguous (norm_name, pos) matches
    unique_name_pos = {
        k: v[0] for k, v in name_pos_buckets.items() if len(v) == 1
    }
    return valid_ids, player_info, unique_name_pos


def load_players_with_stats(cursor, seasons: list[int]) -> dict[int, set[int]]:
    """Return {season_year: set(player_id)} for non-D/ST players with rows in vffl.player_stats."""
    cursor.execute(
        """
        SELECT DISTINCT ps.season_year, ps.player_id
        FROM vffl.player_stats ps
        JOIN vffl.players p ON p.id = ps.player_id
        WHERE ps.season_year = ANY(%s)
          AND ps.player_id > 0
          AND p.position IN ('QB', 'RB', 'WR', 'TE', 'K');
        """,
        (seasons,),
    )
    by_season = defaultdict(set)
    for yr, pid in cursor.fetchall():
        by_season[yr].add(pid)
    return by_season


def fetch_current_status_counts(cursor, seasons: list[int]) -> dict[tuple[int, str, bool], int]:
    cursor.execute(
        """
        SELECT season_year, injury_status, is_injured, COUNT(*)
        FROM vffl.weekly_player_status
        WHERE season_year = ANY(%s)
        GROUP BY season_year, injury_status, is_injured
        ORDER BY season_year, COUNT(*) DESC;
        """,
        (seasons,),
    )
    return {(yr, st, inj): cnt for yr, st, inj, cnt in cursor.fetchall()}


def backup_existing_rows(cursor, seasons: list[int], backup_dir: str) -> str:
    os.makedirs(backup_dir, exist_ok=True)
    ts = datetime.now(timezone.utc).strftime("%Y%m%d_%H%M%S")
    seasons_tag = "_".join(str(s) for s in sorted(seasons))
    backup_path = os.path.join(
        backup_dir, f"weekly_player_status_backup_{seasons_tag}_{ts}.csv"
    )
    cursor.execute(
        """
        SELECT id, season_year, week, player_id, injury_status, is_injured
        FROM vffl.weekly_player_status
        WHERE season_year = ANY(%s)
        ORDER BY season_year, week, player_id;
        """,
        (seasons,),
    )
    rows = cursor.fetchall()
    with open(backup_path, "w", newline="", encoding="utf-8") as f:
        writer = csv.writer(f)
        writer.writerow(["id", "season_year", "week", "player_id", "injury_status", "is_injured"])
        writer.writerows(rows)
    print(f"Backed up {len(rows):,} existing rows to {backup_path}")
    return backup_path


def main():
    parser = argparse.ArgumentParser(
        description="Backfill historical weekly injury statuses (2023-2025) from nflverse."
    )
    parser.add_argument(
        "--seasons",
        nargs="+",
        type=int,
        default=[2023, 2024, 2025],
        help="Target seasons to backfill (must be < 2026). Default: 2023 2024 2025",
    )
    parser.add_argument(
        "--dry-run",
        action="store_true",
        help="Compute and report everything without modifying Neon.",
    )
    parser.add_argument(
        "--backup-dir",
        default=os.path.join(SCRIPT_DIR, "..", "src", "db", "sql", "backup"),
        help="Directory for CSV backup of existing rows before writing.",
    )
    args = parser.parse_args()

    seasons = sorted(set(args.seasons))
    for s in seasons:
        if s >= PROTECTED_MIN_SEASON:
            print(
                f"ERROR: Season {s} is protected (>= {PROTECTED_MIN_SEASON} uses live ESPN weekly data). Aborting."
            )
            sys.exit(1)

    db_url = os.getenv("DATABASE_URL")
    if not db_url:
        print("ERROR: DATABASE_URL not found in .env.local")
        sys.exit(1)

    conn = psycopg2.connect(db_url)
    cursor = conn.cursor()

    try:
        valid_ids, player_info, unique_name_pos = load_vffl_players(cursor)
        stats_players_by_season = load_players_with_stats(cursor, seasons)
        before_counts = fetch_current_status_counts(cursor, seasons)
        print(f"Loaded {len(valid_ids):,} non-D/ST players from vffl.players.")

        # 1. Fetch global nflverse players.csv for gsis_id -> espn_id mapping
        players_csv = fetch_csv(PLAYERS_URL)
        gsis_to_espn: dict[str, int] = {}
        for row in players_csv:
            gsis = (row.get("gsis_id") or "").strip()
            espn = parse_int(row.get("espn_id"))
            if gsis and espn and espn in valid_ids:
                gsis_to_espn[gsis] = espn

        # 2. Process each season
        # Key: (season_year, week, player_id) -> status
        merged_statuses: dict[tuple[int, int, int], str] = {}
        match_methods = Counter()
        matched_players_by_season: dict[int, set[int]] = defaultdict(set)

        for year in seasons:
            print(f"\n=== Processing Season {year} ===")
            rw_rows = fetch_csv(ROSTER_WEEKLY_URL.format(year=year))
            inj_rows = fetch_csv(INJURIES_URL.format(year=year))

            # First pass on roster_weekly to enrich gsis_to_espn
            for row in rw_rows:
                gsis = (row.get("gsis_id") or "").strip()
                espn = parse_int(row.get("espn_id"))
                if gsis and espn and espn in valid_ids and gsis not in gsis_to_espn:
                    gsis_to_espn[gsis] = espn

            def resolve_player_id(espn_raw, gsis_raw, full_name, pos) -> int | None:
                espn = parse_int(espn_raw)
                if espn and espn in valid_ids:
                    match_methods["espn_id"] += 1
                    return espn
                gsis = (gsis_raw or "").strip()
                if gsis and gsis in gsis_to_espn:
                    match_methods["gsis_to_espn"] += 1
                    return gsis_to_espn[gsis]
                key = (normalize_name(full_name), (pos or "").strip().upper())
                pid = unique_name_pos.get(key)
                if pid is not None:
                    match_methods["name_pos_fallback"] += 1
                    if gsis and gsis not in gsis_to_espn:
                        gsis_to_espn[gsis] = pid
                    return pid
                return None

            # Process weekly rosters (weeks 1..17)
            for row in rw_rows:
                wk = parse_int(row.get("week"))
                if wk is None or wk < 1 or wk > MAX_FANTASY_WEEK:
                    continue
                pid = resolve_player_id(
                    row.get("espn_id"),
                    row.get("gsis_id"),
                    row.get("full_name", ""),
                    row.get("position", ""),
                )
                if pid is None:
                    continue
                status = classify_roster_row(
                    row.get("status", ""), row.get("status_description_abbr", "")
                )
                k = (year, wk, pid)
                merged_statuses[k] = merge_status(merged_statuses.get(k), status)
                matched_players_by_season[year].add(pid)

            # Process weekly injury reports (weeks 1..17)
            for row in inj_rows:
                wk = parse_int(row.get("week"))
                if wk is None or wk < 1 or wk > MAX_FANTASY_WEEK:
                    continue
                pid = resolve_player_id(
                    None,
                    row.get("gsis_id"),
                    row.get("full_name", ""),
                    row.get("position", ""),
                )
                if pid is None:
                    continue
                status = classify_injury_row(row.get("report_status", ""))
                k = (year, wk, pid)
                merged_statuses[k] = merge_status(merged_statuses.get(k), status)
                matched_players_by_season[year].add(pid)

        # 3. Diagnostics & Reporting
        print("\n=== Match Method Breakdown (row-level hits) ===")
        for method, cnt in match_methods.most_common():
            print(f"  {method:20s}: {cnt:,}")

        print("\n=== Coverage Against vffl.players With Stats (QB/RB/WR/TE/K) ===")
        for year in seasons:
            stat_pids = stats_players_by_season[year]
            matched_pids = matched_players_by_season[year]
            covered = stat_pids & matched_pids
            missing = stat_pids - matched_pids
            pct = (len(covered) / len(stat_pids) * 100.0) if stat_pids else 0.0
            print(
                f"  {year}: {len(covered)}/{len(stat_pids)} ({pct:.1f}%) stat-bearing players matched "
                f"(total distinct vffl.players matched: {len(matched_pids)})"
            )
            if missing:
                sample = [f"{pid}:{player_info[pid][0]}({player_info[pid][1]})" for pid in sorted(missing)[:10]]
                print(f"    Unmatched sample ({len(missing)} total): {', '.join(sample)}")

        after_counts = Counter()
        for (yr, _wk, _pid), st in merged_statuses.items():
            after_counts[(yr, st, STATUS_IS_INJURED[st])] += 1

        print("\n=== Before vs After Counts by (Season, Status, is_injured) ===")
        for year in seasons:
            print(f"  Season {year}:")
            print("    BEFORE:")
            b_total = 0
            for (yr, st, inj), cnt in sorted(before_counts.items(), key=lambda x: (-x[1], x[0])):
                if yr == year:
                    print(f"      {st:16s} is_injured={str(inj):5s} : {cnt:,}")
                    b_total += cnt
            print(f"      TOTAL: {b_total:,}")
            print("    AFTER:")
            a_total = 0
            for (yr, st, inj), cnt in sorted(after_counts.items(), key=lambda x: (-x[1], x[0])):
                if yr == year:
                    print(f"      {st:16s} is_injured={str(inj):5s} : {cnt:,}")
                    a_total += cnt
            print(f"      TOTAL: {a_total:,}")

        print("\n=== Spot Checks (Weeks 1-17) ===")
        for yr, pid, label in SPOT_CHECKS:
            if yr not in seasons:
                continue
            print(f"  {label} ({pid}) — {yr}:")
            for wk in range(1, MAX_FANTASY_WEEK + 1):
                st = merged_statuses.get((yr, wk, pid))
                if st is None:
                    print(f"    W{wk:02d}: (no row / BYE or unrostered)")
                else:
                    print(f"    W{wk:02d}: {st:15s} is_injured={STATUS_IS_INJURED[st]}")

        if args.dry_run:
            print("\n[DRY RUN] No changes were made to Neon.")
            return

        # 4. Backup + Transactional Apply
        print("\n=== Applying Backfill to Neon ===")
        backup_existing_rows(cursor, seasons, args.backup_dir)

        print(f"Deleting existing vffl.weekly_player_status rows for seasons {seasons}...")
        cursor.execute(
            "DELETE FROM vffl.weekly_player_status WHERE season_year = ANY(%s);",
            (seasons,),
        )
        print(f"  -> Deleted {cursor.rowcount:,} rows")

        insert_rows = [
            (yr, wk, pid, st, STATUS_IS_INJURED[st])
            for (yr, wk, pid), st in sorted(merged_statuses.items())
        ]
        print(f"Inserting {len(insert_rows):,} backfilled rows...")
        execute_values(
            cursor,
            """
            INSERT INTO vffl.weekly_player_status
                (season_year, week, player_id, injury_status, is_injured)
            VALUES %s;
            """,
            insert_rows,
            page_size=2000,
        )
        conn.commit()
        print("Committed transaction successfully!")

    except Exception:
        conn.rollback()
        raise
    finally:
        cursor.close()
        conn.close()


if __name__ == "__main__":
    main()

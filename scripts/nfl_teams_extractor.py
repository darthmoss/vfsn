"""
ESPN Public NFL API -> Neon PostgreSQL (nfl.teams) extractor.

Fetches all 32 NFL franchises from ESPN's keyless public site API, maps
conference/division metadata and all 4 logo variants, and upserts into
nfl.teams idempotently via ON CONFLICT (id) DO UPDATE.

Usage:
    python scripts/nfl_teams_extractor.py
    python scripts/nfl_teams_extractor.py --dry-run
"""

import argparse
import os
import sys
import time
import requests
import psycopg2
from psycopg2.extras import Json
from dotenv import load_dotenv

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
load_dotenv(dotenv_path=os.path.join(SCRIPT_DIR, "..", ".env.local"))

ESPN_TEAMS_URL = "https://site.api.espn.com/apis/site/v2/sports/football/nfl/teams?limit=50"

# Canonical 32-team conference & division mapping keyed by ESPN numeric team ID.
NFL_TEAM_DIVISIONS_BY_ID = {
    # AFC East
    2: ("AFC", "East"),   # BUF - Buffalo Bills
    15: ("AFC", "East"),  # MIA - Miami Dolphins
    17: ("AFC", "East"),  # NE  - New England Patriots
    20: ("AFC", "East"),  # NYJ - New York Jets
    # AFC North
    33: ("AFC", "North"), # BAL - Baltimore Ravens
    4: ("AFC", "North"),  # CIN - Cincinnati Bengals
    5: ("AFC", "North"),  # CLE - Cleveland Browns
    23: ("AFC", "North"), # PIT - Pittsburgh Steelers
    # AFC South
    34: ("AFC", "South"), # HOU - Houston Texans
    11: ("AFC", "South"), # IND - Indianapolis Colts
    30: ("AFC", "South"), # JAX - Jacksonville Jaguars
    10: ("AFC", "South"), # TEN - Tennessee Titans
    # AFC West
    7: ("AFC", "West"),   # DEN - Denver Broncos
    12: ("AFC", "West"),  # KC  - Kansas City Chiefs
    13: ("AFC", "West"),  # LV  - Las Vegas Raiders
    24: ("AFC", "West"),  # LAC - Los Angeles Chargers
    # NFC East
    6: ("NFC", "East"),   # DAL - Dallas Cowboys
    19: ("NFC", "East"),  # NYG - New York Giants
    21: ("NFC", "East"),  # PHI - Philadelphia Eagles
    28: ("NFC", "East"),  # WSH - Washington Commanders
    # NFC North
    3: ("NFC", "North"),  # CHI - Chicago Bears
    8: ("NFC", "North"),  # DET - Detroit Lions
    9: ("NFC", "North"),  # GB  - Green Bay Packers
    16: ("NFC", "North"), # MIN - Minnesota Vikings
    # NFC South
    1: ("NFC", "South"),  # ATL - Atlanta Falcons
    29: ("NFC", "South"), # CAR - Carolina Panthers
    18: ("NFC", "South"), # NO  - New Orleans Saints
    27: ("NFC", "South"), # TB  - Tampa Bay Buccaneers
    # NFC West
    22: ("NFC", "West"),  # ARI - Arizona Cardinals
    14: ("NFC", "West"),  # LAR - Los Angeles Rams
    25: ("NFC", "West"),  # SF  - San Francisco 49ers
    26: ("NFC", "West"),  # SEA - Seattle Seahawks
}

# Secondary fallback keyed by team abbreviation (including common aliases).
NFL_TEAM_DIVISIONS_BY_ABBREV = {
    "BUF": ("AFC", "East"),
    "MIA": ("AFC", "East"),
    "NE": ("AFC", "East"),
    "NYJ": ("AFC", "East"),
    "BAL": ("AFC", "North"),
    "CIN": ("AFC", "North"),
    "CLE": ("AFC", "North"),
    "PIT": ("AFC", "North"),
    "HOU": ("AFC", "South"),
    "IND": ("AFC", "South"),
    "JAX": ("AFC", "South"),
    "JAC": ("AFC", "South"),
    "TEN": ("AFC", "South"),
    "DEN": ("AFC", "West"),
    "KC": ("AFC", "West"),
    "LV": ("AFC", "West"),
    "OAK": ("AFC", "West"),
    "LAC": ("AFC", "West"),
    "SD": ("AFC", "West"),
    "DAL": ("NFC", "East"),
    "NYG": ("NFC", "East"),
    "PHI": ("NFC", "East"),
    "WSH": ("NFC", "East"),
    "WAS": ("NFC", "East"),
    "CHI": ("NFC", "North"),
    "DET": ("NFC", "North"),
    "GB": ("NFC", "North"),
    "MIN": ("NFC", "North"),
    "ATL": ("NFC", "South"),
    "CAR": ("NFC", "South"),
    "NO": ("NFC", "South"),
    "TB": ("NFC", "South"),
    "ARI": ("NFC", "West"),
    "LAR": ("NFC", "West"),
    "LA": ("NFC", "West"),
    "SF": ("NFC", "West"),
    "SEA": ("NFC", "West"),
}


def strip_hex_prefix(color_value):
    if not color_value:
        return None
    cleaned = str(color_value).strip().lstrip("#")
    return cleaned or None


def extract_logos(logos):
    """Extract the 4 canonical logo URLs from ESPN's logos array."""
    logo_url = None
    logo_dark_url = None
    logo_scoreboard_url = None
    logo_scoreboard_dark_url = None

    for logo in logos or []:
        href = logo.get("href")
        if not href:
            continue
        rels = {str(r).lower() for r in (logo.get("rel") or [])}
        has_default = "default" in rels
        has_dark = "dark" in rels
        has_scoreboard = "scoreboard" in rels

        if has_default and not has_scoreboard and not has_dark and logo_url is None:
            logo_url = href
        elif has_dark and not has_scoreboard and logo_dark_url is None:
            logo_dark_url = href
        elif has_scoreboard and not has_dark and logo_scoreboard_url is None:
            logo_scoreboard_url = href
        elif has_scoreboard and has_dark and logo_scoreboard_dark_url is None:
            logo_scoreboard_dark_url = href

    if logo_url is None:
        for logo in logos or []:
            href = logo.get("href")
            rels = {str(r).lower() for r in (logo.get("rel") or [])}
            if href and "default" in rels and "scoreboard" not in rels:
                logo_url = href
                break

    if logo_url is None and logos:
        logo_url = logos[0].get("href")

    return logo_url, logo_dark_url, logo_scoreboard_url, logo_scoreboard_dark_url


def resolve_conference_division(team_id, abbreviation):
    if team_id in NFL_TEAM_DIVISIONS_BY_ID:
        return NFL_TEAM_DIVISIONS_BY_ID[team_id]
    abbrev_key = (abbreviation or "").strip().upper()
    if abbrev_key in NFL_TEAM_DIVISIONS_BY_ABBREV:
        return NFL_TEAM_DIVISIONS_BY_ABBREV[abbrev_key]
    raise ValueError(
        f"Unable to map conference/division for team id={team_id}, abbreviation={abbreviation!r}"
    )


def fetch_espn_teams(timeout=20, retries=3):
    session = requests.Session()
    session.headers.update({"User-Agent": "VFSN-Analytics/1.0"})
    last_exc = None
    for attempt in range(1, retries + 1):
        try:
            resp = session.get(ESPN_TEAMS_URL, timeout=timeout)
            resp.raise_for_status()
            return resp.json()
        except requests.RequestException as exc:
            last_exc = exc
            if attempt < retries:
                time.sleep(attempt * 1.5)
    raise RuntimeError(f"Failed to fetch ESPN NFL teams after {retries} attempts: {last_exc}")


def parse_team_record(team_payload):
    team = team_payload.get("team", team_payload)
    team_id = int(team["id"])
    abbreviation = str(team["abbreviation"]).strip()
    conference, division = resolve_conference_division(team_id, abbreviation)

    logos = team.get("logos") or []
    links = team.get("links") or []
    logo_url, logo_dark_url, logo_scoreboard_url, logo_scoreboard_dark_url = extract_logos(logos)

    return {
        "id": team_id,
        "uid": team.get("uid"),
        "slug": team.get("slug"),
        "abbreviation": abbreviation,
        "display_name": team.get("displayName") or f"{team.get('location', '')} {team.get('name', '')}".strip(),
        "short_display_name": team.get("shortDisplayName"),
        "name": team.get("name") or team.get("nickname") or "",
        "nickname": team.get("nickname"),
        "location": team.get("location") or "",
        "conference": conference,
        "division": division,
        "color": strip_hex_prefix(team.get("color")),
        "alternate_color": strip_hex_prefix(team.get("alternateColor")),
        "is_active": bool(team.get("isActive", True)),
        "is_all_star": bool(team.get("isAllStar", False)),
        "logo_url": logo_url,
        "logo_dark_url": logo_dark_url,
        "logo_scoreboard_url": logo_scoreboard_url,
        "logo_scoreboard_dark_url": logo_scoreboard_dark_url,
        "logos_json": logos,
        "links_json": links,
        "raw_json": team,
    }


def parse_teams_response(data):
    sports = data.get("sports") or []
    if not sports:
        raise ValueError("Unexpected ESPN teams payload: missing 'sports'")
    leagues = sports[0].get("leagues") or []
    if not leagues:
        raise ValueError("Unexpected ESPN teams payload: missing 'leagues'")
    raw_teams = leagues[0].get("teams") or []
    records = [parse_team_record(entry) for entry in raw_teams]
    records.sort(key=lambda r: (r["conference"], r["division"], r["display_name"]))
    return records


UPSERT_TEAM_SQL = """
    INSERT INTO nfl.teams (
        id, uid, slug, abbreviation, display_name, short_display_name,
        name, nickname, location, conference, division,
        color, alternate_color, is_active, is_all_star,
        logo_url, logo_dark_url, logo_scoreboard_url, logo_scoreboard_dark_url,
        logos_json, links_json, raw_json, updated_at
    ) VALUES (
        %(id)s, %(uid)s, %(slug)s, %(abbreviation)s, %(display_name)s, %(short_display_name)s,
        %(name)s, %(nickname)s, %(location)s, %(conference)s, %(division)s,
        %(color)s, %(alternate_color)s, %(is_active)s, %(is_all_star)s,
        %(logo_url)s, %(logo_dark_url)s, %(logo_scoreboard_url)s, %(logo_scoreboard_dark_url)s,
        %(logos_json)s, %(links_json)s, %(raw_json)s, NOW()
    )
    ON CONFLICT (id) DO UPDATE SET
        uid = EXCLUDED.uid,
        slug = EXCLUDED.slug,
        abbreviation = EXCLUDED.abbreviation,
        display_name = EXCLUDED.display_name,
        short_display_name = EXCLUDED.short_display_name,
        name = EXCLUDED.name,
        nickname = EXCLUDED.nickname,
        location = EXCLUDED.location,
        conference = EXCLUDED.conference,
        division = EXCLUDED.division,
        color = EXCLUDED.color,
        alternate_color = EXCLUDED.alternate_color,
        is_active = EXCLUDED.is_active,
        is_all_star = EXCLUDED.is_all_star,
        logo_url = EXCLUDED.logo_url,
        logo_dark_url = EXCLUDED.logo_dark_url,
        logo_scoreboard_url = EXCLUDED.logo_scoreboard_url,
        logo_scoreboard_dark_url = EXCLUDED.logo_scoreboard_dark_url,
        logos_json = EXCLUDED.logos_json,
        links_json = EXCLUDED.links_json,
        raw_json = EXCLUDED.raw_json,
        updated_at = NOW();
"""


def upsert_teams(records, db_url):
    conn = psycopg2.connect(db_url)
    try:
        with conn.cursor() as cursor:
            for rec in records:
                params = {
                    **rec,
                    "logos_json": Json(rec["logos_json"]),
                    "links_json": Json(rec["links_json"]),
                    "raw_json": Json(rec["raw_json"]),
                }
                cursor.execute(UPSERT_TEAM_SQL, params)
        conn.commit()
    finally:
        conn.close()


def parse_args(argv=None):
    parser = argparse.ArgumentParser(
        description="Fetch all 32 NFL teams from ESPN public API and upsert into nfl.teams."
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
    return parser.parse_args(argv)


def main(argv=None):
    args = parse_args(argv)

    print("Fetching NFL teams from ESPN public API...")
    payload = fetch_espn_teams(timeout=args.timeout)
    records = parse_teams_response(payload)
    print(f"Parsed {len(records)} NFL teams from ESPN.")

    if len(records) != 32:
        print(f"WARNING: Expected 32 NFL teams, parsed {len(records)}.")

    if args.dry_run:
        for rec in records:
            logo_flags = [
                k for k, v in (
                    ("default", rec["logo_url"]),
                    ("dark", rec["logo_dark_url"]),
                    ("sb", rec["logo_scoreboard_url"]),
                    ("sb_dark", rec["logo_scoreboard_dark_url"]),
                )
                if v
            ]
            print(
                f"  [{rec['id']:2d}] {rec['abbreviation']:3s} | "
                f"{rec['conference']} {rec['division']:5s} | "
                f"{rec['display_name']:24s} | "
                f"colors=({rec['color']},{rec['alternate_color']}) | "
                f"logos={','.join(logo_flags)}"
            )
        print("Dry run complete — no database changes written.")
        return 0

    db_url = os.getenv("DATABASE_URL")
    if not db_url:
        print("Error: DATABASE_URL is not set in ../.env.local or environment.", file=sys.stderr)
        return 1

    print("Connecting to Neon Postgres and upserting nfl.teams...")
    upsert_teams(records, db_url)
    print(f"Successfully upserted {len(records)} NFL teams into nfl.teams!")
    return 0


if __name__ == "__main__":
    sys.exit(main())

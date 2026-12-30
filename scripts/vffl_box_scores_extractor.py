import os
import sys
import psycopg2
from espn_api.football import League
from dotenv import load_dotenv

BENCH_SLOTS = {'BE', 'Bench', 'IR', '20', '21'}


def compute_starter_projected_points(lineup, fallback_projected=0.0):
    """Sum static pre-game projections for starting lineup slots.

    ESPN's BoxScore.home_projected / away_projected uses `totalProjectedPointsLive`
    whenever `week == current_week` (including permanently on Championship Week),
    which converges to actual points as games finish. Summing starter `projected_points`
    preserves true pre-game projections during live games and Championship Week.
    """
    if lineup:
        starters = [
            p for p in lineup
            if str(getattr(p, 'slot_position', '')) not in BENCH_SLOTS
        ]
        if starters:
            return round(
                sum((getattr(p, 'projected_points', 0.0) or 0.0) for p in starters),
                2,
            )
    return fallback_projected


# --- Translation Function ---
def get_descriptive_matchup_type(raw_type, week, reg_season_count, away_manager_id, prev_home_label, prev_away_label, is_paired_bye=False):
    if raw_type == 'NONE':
        return 'Regular Season'
        
    playoff_week_num = week - reg_season_count
    
    if raw_type in ['WINNERS_BRACKET', 'WINNERS_LADDER']:
        if playoff_week_num == 1:
            if away_manager_id is None or is_paired_bye:
                return 'Bye Week'
            else:
                return 'Wild Card'
        elif playoff_week_num == 2:
            return 'Semifinals'
        elif playoff_week_num == 3:
            return 'Championship'
            
    # Handle specific bracket strings and generic API fallbacks
    if raw_type in ['WINNERS_CONSOLATION_BRACKET', 'WINNERS_CONSOLATION_LADDER', 'CONSOLATION']:
        if playoff_week_num == 3 and (prev_home_label == 'Semifinals' or prev_away_label == 'Semifinals'):
            return 'Money Game'
        return 'Consolation'
        
    if raw_type in ['LOSERS_CONSOLATION_BRACKET', 'LOSERS_CONSOLATION_LADDER']:
        if playoff_week_num == 1:
            return '1st Round Robin'
        elif playoff_week_num == 2:
            return '2nd Round Robin'
        elif playoff_week_num == 3:
            return '3rd Round Robin'
            
    return raw_type

# --- 1. Capture Runtime Parameters (Year and Week) ---
if len(sys.argv) > 2:
    try:
        year = int(sys.argv[1])
        week = int(sys.argv[2])
    except ValueError:
        print("Error: The year and week provided must be valid numbers.")
        sys.exit(1)
else:
    user_input = input("Enter the season year and week separated by space (e.g., 2026 1): ").strip().split()
    if len(user_input) != 2:
        print("Error: Please enter a valid 4-digit year and week number.")
        sys.exit(1)
    try:
        year = int(user_input[0])
        week = int(user_input[1])
    except ValueError:
        print("Error: Please enter valid numbers.")
        sys.exit(1)

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
load_dotenv(dotenv_path=os.path.join(SCRIPT_DIR, "..", ".env.local"))

league_ids = [
    int(os.getenv("ESPN_LEAGUE_ID_RED")),
    int(os.getenv("ESPN_LEAGUE_ID_BLACK"))
]
espn_s2 = os.getenv("ESPN_S2")
swid = os.getenv("ESPN_SWID")
db_url = os.getenv("DATABASE_URL")

print(f"Connecting to Neon Postgres for the {year} season, Week {week}...")
conn = psycopg2.connect(db_url)
cursor = conn.cursor()

# Load NFL team mappings once to safeguard foreign keys on vffl.players during live polling
cursor.execute("SELECT abbrev, id FROM vffl.nfl;")
nfl_map = {row[0]: row[1] for row in cursor.fetchall()}

for league_id in league_ids:
    print(f"\nConnecting to ESPN League {league_id} for {year}...")
    try:
        league = League(league_id=league_id, year=year, espn_s2=espn_s2, swid=swid)
    except Exception as e:
        print(f"Data not available for {year} in league {league_id}: {e}. Skipping...")
        continue

    # Sync managers
    team_to_manager_id = {}
    for team in league.teams:
        cursor.execute("""
            SELECT manager_id FROM vffl.teams 
            WHERE season_year = %s AND league_id = %s AND espn_team_id = %s;
        """, (year, league_id, team.team_id))
        result = cursor.fetchone()
        if result:
            team_to_manager_id[team.team_id] = result[0]
        else:
            print(f"Warning: Manager not found for team {team.team_name}.")

    print(f"Extracting box scores and player lineups for {league.settings.name}...")
    try:
        box_scores = league.box_scores(week)
    except Exception as e:
        print(f"Failed to fetch box scores for Week {week}: {e}")
        continue

    # Combine Playoff Week 1 Bye Week teams (#1 and #2 seeds) into a single exhibition matchup
    playoff_week_num = week - league.settings.reg_season_count
    bye_matchups = []
    processed_box_scores = []

    for m in box_scores:
        raw_m_type = getattr(m, 'matchup_type', 'NONE')
        if playoff_week_num == 1 and raw_m_type in ['WINNERS_BRACKET', 'WINNERS_LADDER'] and not getattr(m, 'away_team', None):
            bye_matchups.append(m)
        else:
            processed_box_scores.append((m, False))

    if len(bye_matchups) == 2:
        # Sort by final regular season standing/seed so #1 seed is Home and #2 seed is Away
        def get_team_seed(bm):
            t_id = bm.home_team.team_id if bm.home_team else None
            mgr_id = team_to_manager_id.get(t_id)
            if mgr_id:
                cursor.execute("""
                    SELECT seed FROM vffl.vw_standings
                    WHERE season_year = %s AND league_id = %s AND week = %s AND manager_id = %s
                    LIMIT 1;
                """, (year, league_id, league.settings.reg_season_count, mgr_id))
                r = cursor.fetchone()
                if r and r[0] is not None:
                    return r[0]
            return getattr(bm.home_team, 'standing', 99)

        bye_matchups.sort(key=get_team_seed)
        seed1_m, seed2_m = bye_matchups[0], bye_matchups[1]
        seed1_m.away_team = seed2_m.home_team
        seed1_m.away_score = seed2_m.home_score
        seed1_m.away_projected = getattr(seed2_m, 'home_projected', 0.0)
        seed1_m.away_lineup = getattr(seed2_m, 'home_lineup', [])
        processed_box_scores.append((seed1_m, True))
    else:
        for bm in bye_matchups:
            processed_box_scores.append((bm, True))

    synced_matchup_ids = []

    for matchup, is_paired_bye in processed_box_scores:
        home_team = matchup.home_team
        away_team = matchup.away_team

        # Safely map manager IDs (handles BYE weeks)
        home_manager_id = team_to_manager_id.get(home_team.team_id) if home_team else None
        away_manager_id = team_to_manager_id.get(away_team.team_id) if away_team else None
        
        raw_matchup_type = getattr(matchup, 'matchup_type', 'NONE')
        home_proj = compute_starter_projected_points(
            getattr(matchup, 'home_lineup', None),
            getattr(matchup, 'home_projected', 0.0),
        )
        away_proj = compute_starter_projected_points(
            getattr(matchup, 'away_lineup', None),
            getattr(matchup, 'away_projected', 0.0),
        )

        # Backward-looking Semifinals check for the 3rd place "Money Game"
        prev_home_label = None
        prev_away_label = None
        if week > league.settings.reg_season_count and week > 1:
            if home_manager_id:
                cursor.execute("""
                    SELECT matchup_type FROM vffl.matchups 
                    WHERE season_year = %s AND league_id = %s AND week = %s 
                    AND (home_manager_id = %s OR away_manager_id = %s)
                    LIMIT 1;
                """, (year, league_id, week - 1, home_manager_id, home_manager_id))
                res = cursor.fetchone()
                if res: prev_home_label = res[0]
                
            if away_manager_id:
                cursor.execute("""
                    SELECT matchup_type FROM vffl.matchups 
                    WHERE season_year = %s AND league_id = %s AND week = %s 
                    AND (home_manager_id = %s OR away_manager_id = %s)
                    LIMIT 1;
                """, (year, league_id, week - 1, away_manager_id, away_manager_id))
                res = cursor.fetchone()
                if res: prev_away_label = res[0]

        matchup_type = get_descriptive_matchup_type(
            raw_matchup_type, 
            week, 
            league.settings.reg_season_count, 
            away_manager_id,
            prev_home_label,
            prev_away_label,
            is_paired_bye
        )

        # If this is a paired Bye Week matchup, clean up any old un-paired (away_manager_id IS NULL) rows first
        if is_paired_bye and home_manager_id and away_manager_id:
            cursor.execute("""
                DELETE FROM vffl.matchups
                WHERE season_year = %s AND league_id = %s AND week = %s
                AND away_manager_id IS NULL
                AND home_manager_id IN (%s, %s);
            """, (year, league_id, week, home_manager_id, away_manager_id))

        # Level 1: Matchup Upsert Logic (Orientation Agnostic)
        cursor.execute("""
            SELECT id FROM vffl.matchups 
            WHERE season_year = %s AND league_id = %s AND week = %s 
            AND (
                (home_manager_id IS NOT DISTINCT FROM %s AND away_manager_id IS NOT DISTINCT FROM %s)
                OR
                (home_manager_id IS NOT DISTINCT FROM %s AND away_manager_id IS NOT DISTINCT FROM %s)
            );
        """, (year, league_id, week, home_manager_id, away_manager_id, away_manager_id, home_manager_id))
        
        existing_matchup = cursor.fetchone()
        
        if existing_matchup:
            matchup_id = existing_matchup[0]
            cursor.execute("""
                UPDATE vffl.matchups 
                SET matchup_type = %s, 
                    home_manager_id = %s, away_manager_id = %s,
                    home_score = %s, away_score = %s, 
                    home_projected = %s, away_projected = %s
                WHERE id = %s;
            """, (matchup_type, home_manager_id, away_manager_id, matchup.home_score, matchup.away_score, home_proj, away_proj, matchup_id))
        else:
            cursor.execute("""
                INSERT INTO vffl.matchups (
                    season_year, league_id, week, matchup_type, 
                    home_manager_id, away_manager_id, 
                    home_score, away_score, home_projected, away_projected
                ) VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s) RETURNING id;
            """, (year, league_id, week, matchup_type, home_manager_id, away_manager_id, 
                  matchup.home_score, matchup.away_score, home_proj, away_proj))
            matchup_id = cursor.fetchone()[0]

        synced_matchup_ids.append(matchup_id)

        # Level 1.5: Idempotency for Child Tables
        cursor.execute("DELETE FROM vffl.matchup_rosters WHERE matchup_id = %s;", (matchup_id,))

        lineups_to_process = []
        if home_team and hasattr(matchup, 'home_lineup'):
            lineups_to_process.append((home_manager_id, matchup.home_lineup))
        if away_team and hasattr(matchup, 'away_lineup'):
            lineups_to_process.append((away_manager_id, matchup.away_lineup))

        for manager_id, lineup in lineups_to_process:
            if not manager_id:
                continue
                
            for player in lineup:
                # Foreign Key Safeguard: Ensure mid-week pickups exist in vffl.players before inserting roster rows
                nfl_id = nfl_map.get(getattr(player, 'proTeam', None))
                cursor.execute("""
                    INSERT INTO vffl.players (id, name, position, nfl_id)
                    VALUES (%s, %s, %s, %s)
                    ON CONFLICT (id) DO NOTHING;
                """, (
                    player.playerId,
                    getattr(player, 'name', 'Unknown'),
                    getattr(player, 'position', None),
                    nfl_id
                ))

                # Level 2: Insert Player Lineups (vffl.matchup_rosters)
                cursor.execute("""
                    INSERT INTO vffl.matchup_rosters (
                        matchup_id, manager_id, player_id, slot_position, proj_fpts, actual_fpts
                    ) VALUES (%s, %s, %s, %s, %s, %s) RETURNING id;
                """, (
                    matchup_id, manager_id, player.playerId, player.slot_position,
                    player.projected_points, player.points
                ))
                roster_id = cursor.fetchone()[0]

                # Level 2.5: Populate Granular Player Stats Directly from BoxPlayer Breakdown
                player_stats_dict = getattr(player, 'stats', {}) or {}
                stat_key = f"00{year}{week}"
                week_stats = None
                if week in player_stats_dict:
                    week_stats = player_stats_dict[week]
                elif stat_key in player_stats_dict:
                    week_stats = player_stats_dict[stat_key]

                if isinstance(week_stats, dict):
                    breakdown = week_stats.get('breakdown', {})
                    if isinstance(breakdown, dict) and breakdown:
                        raw_points = week_stats.get('points')
                        if isinstance(raw_points, dict):
                            points_breakdown = raw_points
                        else:
                            points_breakdown = week_stats.get('points_breakdown', {})
                            if not isinstance(points_breakdown, dict):
                                points_breakdown = {}

                        for stat_id, stat_value in breakdown.items():
                            stat_points = points_breakdown.get(stat_id, 0.0)
                            cursor.execute("""
                                INSERT INTO vffl.matchup_player_stats (
                                    roster_id, stat_id, stat_value, stat_points
                                ) VALUES (%s, %s, %s, %s);
                            """, (roster_id, str(stat_id), stat_value, stat_points))

    # Prune stale matchups for this league/week (e.g. after manual ESPN playoff bracket edits)
    if synced_matchup_ids:
        cursor.execute("""
            DELETE FROM vffl.matchups
            WHERE season_year = %s AND league_id = %s AND week = %s
              AND id <> ALL(%s);
        """, (year, league_id, week, synced_matchup_ids))
        if cursor.rowcount > 0:
            print(f"Pruned {cursor.rowcount} stale matchup(s) for League {league_id}, Week {week}.")

# Level 3: Internal Stat Population Fallback (for edge cases where BoxPlayer breakdown is absent)
print("\nBackfilling any missing matchup player stats from the global pool...")
cursor.execute("""
    INSERT INTO vffl.matchup_player_stats (roster_id, stat_id, stat_value, stat_points)
    SELECT 
        r.id, 
        ps.stat_id, 
        ps.stat_value, 
        ps.stat_points
    FROM vffl.matchup_rosters r
    JOIN vffl.matchups m ON r.matchup_id = m.id
    JOIN vffl.player_stats ps 
        ON r.player_id = ps.player_id 
        AND m.season_year = ps.season_year 
        AND m.week = ps.week
    WHERE m.season_year = %s AND m.week = %s
      AND NOT EXISTS (
          SELECT 1 FROM vffl.matchup_player_stats mps
          WHERE mps.roster_id = r.id
      );
""", (year, week))

conn.commit()
cursor.close()
conn.close()
print(f"Week {week} Box Scores for {year} successfully saved to Neon!")

-- =============================================================================
-- VFFL Hall of Fame: All-Pro Teams Views
--   1. vffl.vw_all_pro_all_time  (All-Time 1st & 2nd Team, per-game avg, GP >= 16)
--   2. vffl.vw_all_pro_season    (Season 1st & 2nd Team, 'total' & 'avg' modes)
--
-- Scope:
--   - Regular season + playoff Weeks 1-16 (week BETWEEN 1 AND 16)
--   - Excludes BYE weeks (opponent_id IS NOT NULL AND opponent_id <> 0)
--   - Positions: QB, RB, WR, TE, D/ST, K
--   - Greedy 10-Player Starting Roster Algorithm (1st Team 10 + 2nd Team 10):
--       1st Team Primary (6): pos_rank = 1 per position (slot_order: QB=1, RB=2, WR=3, TE=4, D/ST=9, K=10)
--       1st Team FLEX    (4): Top 4 remaining RB/WR/TE (slot_order: 5..8)
--       2nd Team Primary (6): #1 remaining per position excluding all 10 1st-Teamers (preserves overall pos_rank)
--       2nd Team FLEX    (4): Top 4 remaining RB/WR/TE excluding 1st Team & 2nd Team Primary (slot_order: 5..8)
-- =============================================================================

DROP VIEW IF EXISTS vffl.vw_all_pro_all_time;

CREATE VIEW vffl.vw_all_pro_all_time AS
WITH
    roster_proj AS (
        SELECT
            m.season_year,
            m.week,
            r.player_id,
            AVG(r.proj_fpts) AS proj_fpts
        FROM vffl.matchup_rosters r
        JOIN vffl.matchups m ON m.id = r.matchup_id
        WHERE m.week BETWEEN 1 AND 16
          AND r.proj_fpts IS NOT NULL
        GROUP BY m.season_year, m.week, r.player_id
    ),
    base_weeks AS (
        SELECT
            ps.season_year,
            ps.week,
            ps.player_id,
            ps.player_name,
            ps."position",
            ps.nfl_abbrev,
            ps.actual_fpts,
            mr.proj_fpts,
            ps.pass_cmp,
            ps.pass_att,
            ps.pass_yds,
            ps.pass_td,
            ps.rush_yds,
            ps.rush_td,
            ps.rec,
            ps.targets,
            ps.rec_yds,
            ps.rec_td,
            ps.pts_against,
            ps.yds_allowed,
            ps.def_sacks,
            ps.def_int,
            ps.fumbles_forced,
            ps.fg_made,
            ps.fg_att,
            ps.fg_yds_made,
            ps.pat_made
        FROM vffl.vw_player_stats ps
        LEFT JOIN roster_proj mr
          ON mr.season_year = ps.season_year
         AND mr.week = ps.week
         AND mr.player_id = ps.player_id
        WHERE ps.week BETWEEN 1 AND 16
          AND ps.opponent_id IS NOT NULL
          AND ps.opponent_id <> 0
          AND ps."position" IN ('QB', 'RB', 'WR', 'TE', 'D/ST', 'K')
    ),
    player_agg AS (
        SELECT
            bw.player_id,
            bw.player_name,
            bw."position",
            (ARRAY_AGG(bw.nfl_abbrev ORDER BY bw.season_year DESC, bw.week DESC) FILTER (WHERE bw.nfl_abbrev IS NOT NULL))[1] AS nfl_abbrev,
            COUNT(*)::int AS gp,
            ROUND(COALESCE(AVG(bw.actual_fpts), 0)::numeric, 2)::real AS actual_fpts,
            ROUND(COALESCE(AVG(bw.proj_fpts), 0)::numeric, 2)::real AS proj_fpts,
            ROUND(COALESCE(AVG(bw.pass_cmp), 0)::numeric, 2)::real AS pass_cmp,
            ROUND(COALESCE(AVG(bw.pass_att), 0)::numeric, 2)::real AS pass_att,
            ROUND(COALESCE(AVG(bw.pass_yds), 0)::numeric, 2)::real AS pass_yds,
            ROUND(COALESCE(AVG(bw.pass_td), 0)::numeric, 2)::real AS pass_td,
            ROUND(COALESCE(AVG(bw.rush_yds), 0)::numeric, 2)::real AS rush_yds,
            ROUND(COALESCE(AVG(bw.rush_td), 0)::numeric, 2)::real AS rush_td,
            ROUND(COALESCE(AVG(bw.rec), 0)::numeric, 2)::real AS rec,
            ROUND(COALESCE(AVG(bw.targets), 0)::numeric, 2)::real AS targets,
            ROUND(COALESCE(AVG(bw.rec_yds), 0)::numeric, 2)::real AS rec_yds,
            ROUND(COALESCE(AVG(bw.rec_td), 0)::numeric, 2)::real AS rec_td,
            ROUND(COALESCE(AVG(bw.pts_against), 0)::numeric, 2)::real AS pts_against,
            ROUND(COALESCE(AVG(bw.yds_allowed), 0)::numeric, 2)::real AS yds_allowed,
            ROUND(COALESCE(AVG(bw.def_sacks), 0)::numeric, 2)::real AS def_sacks,
            ROUND(COALESCE(AVG(bw.def_int), 0)::numeric, 2)::real AS def_int,
            ROUND(COALESCE(AVG(bw.fumbles_forced), 0)::numeric, 2)::real AS fumbles_forced,
            ROUND(COALESCE(AVG(bw.fg_made), 0)::numeric, 2)::real AS fg_made,
            ROUND(COALESCE(AVG(bw.fg_att), 0)::numeric, 2)::real AS fg_att,
            ROUND(COALESCE(AVG(bw.fg_yds_made), 0)::numeric, 2)::real AS fg_yds_made,
            ROUND(COALESCE(AVG(bw.pat_made), 0)::numeric, 2)::real AS pat_made
        FROM base_weeks bw
        GROUP BY bw.player_id, bw.player_name, bw."position"
        HAVING COUNT(*) >= 16
    ),
    ranked_players AS (
        SELECT
            pa.*,
            ROW_NUMBER() OVER (
                PARTITION BY pa."position"
                ORDER BY pa.actual_fpts DESC, pa.proj_fpts DESC, pa.gp DESC, pa.player_id ASC
            )::int AS pos_rank
        FROM player_agg pa
    ),
    first_team_primary AS (
        SELECT
            rp.player_id,
            rp.player_name,
            rp."position",
            rp.nfl_abbrev,
            rp.gp,
            rp.pos_rank,
            1::int AS all_pro_team,
            rp."position"::text AS slot_label,
            CASE rp."position"
                WHEN 'QB' THEN 1
                WHEN 'RB' THEN 2
                WHEN 'WR' THEN 3
                WHEN 'TE' THEN 4
                WHEN 'D/ST' THEN 9
                WHEN 'K' THEN 10
            END::int AS slot_order,
            rp.actual_fpts,
            rp.proj_fpts,
            rp.pass_cmp,
            rp.pass_att,
            rp.pass_yds,
            rp.pass_td,
            rp.rush_yds,
            rp.rush_td,
            rp.rec,
            rp.targets,
            rp.rec_yds,
            rp.rec_td,
            rp.pts_against,
            rp.yds_allowed,
            rp.def_sacks,
            rp.def_int,
            rp.fumbles_forced,
            rp.fg_made,
            rp.fg_att,
            rp.fg_yds_made,
            rp.pat_made
        FROM ranked_players rp
        WHERE rp.pos_rank = 1
    ),
    first_team_flex_ranked AS (
        SELECT
            rp.*,
            ROW_NUMBER() OVER (
                ORDER BY rp.actual_fpts DESC, rp.proj_fpts DESC, rp.gp DESC, rp.player_id ASC
            )::int AS flex_rn
        FROM ranked_players rp
        WHERE rp."position" IN ('RB', 'WR', 'TE')
          AND NOT EXISTS (
              SELECT 1
              FROM first_team_primary f1
              WHERE f1.player_id = rp.player_id
          )
    ),
    first_team_flex AS (
        SELECT
            rf.player_id,
            rf.player_name,
            rf."position",
            rf.nfl_abbrev,
            rf.gp,
            rf.pos_rank,
            1::int AS all_pro_team,
            'FLEX'::text AS slot_label,
            (4 + rf.flex_rn)::int AS slot_order,
            rf.actual_fpts,
            rf.proj_fpts,
            rf.pass_cmp,
            rf.pass_att,
            rf.pass_yds,
            rf.pass_td,
            rf.rush_yds,
            rf.rush_td,
            rf.rec,
            rf.targets,
            rf.rec_yds,
            rf.rec_td,
            rf.pts_against,
            rf.yds_allowed,
            rf.def_sacks,
            rf.def_int,
            rf.fumbles_forced,
            rf.fg_made,
            rf.fg_att,
            rf.fg_yds_made,
            rf.pat_made
        FROM first_team_flex_ranked rf
        WHERE rf.flex_rn <= 4
    ),
    first_team AS (
        SELECT * FROM first_team_primary
        UNION ALL
        SELECT * FROM first_team_flex
    ),
    second_team_primary_ranked AS (
        SELECT
            rp.*,
            ROW_NUMBER() OVER (
                PARTITION BY rp."position"
                ORDER BY rp.actual_fpts DESC, rp.proj_fpts DESC, rp.gp DESC, rp.player_id ASC
            )::int AS rem_pos_rn
        FROM ranked_players rp
        WHERE NOT EXISTS (
            SELECT 1
            FROM first_team ft
            WHERE ft.player_id = rp.player_id
        )
    ),
    second_team_primary AS (
        SELECT
            sp.player_id,
            sp.player_name,
            sp."position",
            sp.nfl_abbrev,
            sp.gp,
            sp.pos_rank,
            2::int AS all_pro_team,
            sp."position"::text AS slot_label,
            CASE sp."position"
                WHEN 'QB' THEN 1
                WHEN 'RB' THEN 2
                WHEN 'WR' THEN 3
                WHEN 'TE' THEN 4
                WHEN 'D/ST' THEN 9
                WHEN 'K' THEN 10
            END::int AS slot_order,
            sp.actual_fpts,
            sp.proj_fpts,
            sp.pass_cmp,
            sp.pass_att,
            sp.pass_yds,
            sp.pass_td,
            sp.rush_yds,
            sp.rush_td,
            sp.rec,
            sp.targets,
            sp.rec_yds,
            sp.rec_td,
            sp.pts_against,
            sp.yds_allowed,
            sp.def_sacks,
            sp.def_int,
            sp.fumbles_forced,
            sp.fg_made,
            sp.fg_att,
            sp.fg_yds_made,
            sp.pat_made
        FROM second_team_primary_ranked sp
        WHERE sp.rem_pos_rn = 1
    ),
    second_team_flex_ranked AS (
        SELECT
            rp.*,
            ROW_NUMBER() OVER (
                ORDER BY rp.actual_fpts DESC, rp.proj_fpts DESC, rp.gp DESC, rp.player_id ASC
            )::int AS flex_rn
        FROM ranked_players rp
        WHERE rp."position" IN ('RB', 'WR', 'TE')
          AND NOT EXISTS (
              SELECT 1
              FROM first_team ft
              WHERE ft.player_id = rp.player_id
          )
          AND NOT EXISTS (
              SELECT 1
              FROM second_team_primary s1
              WHERE s1.player_id = rp.player_id
          )
    ),
    second_team_flex AS (
        SELECT
            sf.player_id,
            sf.player_name,
            sf."position",
            sf.nfl_abbrev,
            sf.gp,
            sf.pos_rank,
            2::int AS all_pro_team,
            'FLEX'::text AS slot_label,
            (4 + sf.flex_rn)::int AS slot_order,
            sf.actual_fpts,
            sf.proj_fpts,
            sf.pass_cmp,
            sf.pass_att,
            sf.pass_yds,
            sf.pass_td,
            sf.rush_yds,
            sf.rush_td,
            sf.rec,
            sf.targets,
            sf.rec_yds,
            sf.rec_td,
            sf.pts_against,
            sf.yds_allowed,
            sf.def_sacks,
            sf.def_int,
            sf.fumbles_forced,
            sf.fg_made,
            sf.fg_att,
            sf.fg_yds_made,
            sf.pat_made
        FROM second_team_flex_ranked sf
        WHERE sf.flex_rn <= 4
    ),
    all_pro_rosters AS (
        SELECT * FROM first_team
        UNION ALL
        SELECT * FROM second_team_primary
        UNION ALL
        SELECT * FROM second_team_flex
    )
SELECT
    player_id,
    player_name,
    "position",
    nfl_abbrev,
    gp,
    pos_rank,
    all_pro_team,
    slot_label,
    slot_order,
    actual_fpts,
    proj_fpts,
    pass_cmp,
    pass_att,
    pass_yds,
    pass_td,
    rush_yds,
    rush_td,
    rec,
    targets,
    rec_yds,
    rec_td,
    pts_against,
    yds_allowed,
    def_sacks,
    def_int,
    fumbles_forced,
    fg_made,
    fg_att,
    fg_yds_made,
    pat_made
FROM all_pro_rosters
ORDER BY all_pro_team ASC, slot_order ASC;


-- =============================================================================
-- 2. vffl.vw_all_pro_season
-- =============================================================================

DROP VIEW IF EXISTS vffl.vw_all_pro_season;

CREATE VIEW vffl.vw_all_pro_season AS
WITH
    roster_proj AS (
        SELECT
            m.season_year,
            m.week,
            r.player_id,
            AVG(r.proj_fpts) AS proj_fpts
        FROM vffl.matchup_rosters r
        JOIN vffl.matchups m ON m.id = r.matchup_id
        WHERE m.week BETWEEN 1 AND 16
          AND r.proj_fpts IS NOT NULL
        GROUP BY m.season_year, m.week, r.player_id
    ),
    base_weeks AS (
        SELECT
            ps.season_year,
            ps.week,
            ps.player_id,
            ps.player_name,
            ps."position",
            ps.nfl_abbrev,
            ps.actual_fpts,
            mr.proj_fpts,
            ps.pass_cmp,
            ps.pass_att,
            ps.pass_yds,
            ps.pass_td,
            ps.rush_yds,
            ps.rush_td,
            ps.rec,
            ps.targets,
            ps.rec_yds,
            ps.rec_td,
            ps.pts_against,
            ps.yds_allowed,
            ps.def_sacks,
            ps.def_int,
            ps.fumbles_forced,
            ps.fg_made,
            ps.fg_att,
            ps.fg_yds_made,
            ps.pat_made
        FROM vffl.vw_player_stats ps
        LEFT JOIN roster_proj mr
          ON mr.season_year = ps.season_year
         AND mr.week = ps.week
         AND mr.player_id = ps.player_id
        WHERE ps.week BETWEEN 1 AND 16
          AND ps.opponent_id IS NOT NULL
          AND ps.opponent_id <> 0
          AND ps."position" IN ('QB', 'RB', 'WR', 'TE', 'D/ST', 'K')
    ),
    season_totals AS (
        SELECT
            bw.season_year,
            'total'::text AS agg_mode,
            bw.player_id,
            bw.player_name,
            bw."position",
            (ARRAY_AGG(bw.nfl_abbrev ORDER BY bw.week DESC) FILTER (WHERE bw.nfl_abbrev IS NOT NULL))[1] AS nfl_abbrev,
            COUNT(*)::int AS gp,
            ROUND(COALESCE(SUM(bw.actual_fpts), 0)::numeric, 2)::real AS actual_fpts,
            ROUND(COALESCE(SUM(bw.proj_fpts), 0)::numeric, 2)::real AS proj_fpts,
            ROUND(COALESCE(SUM(bw.pass_cmp), 0)::numeric, 2)::real AS pass_cmp,
            ROUND(COALESCE(SUM(bw.pass_att), 0)::numeric, 2)::real AS pass_att,
            ROUND(COALESCE(SUM(bw.pass_yds), 0)::numeric, 2)::real AS pass_yds,
            ROUND(COALESCE(SUM(bw.pass_td), 0)::numeric, 2)::real AS pass_td,
            ROUND(COALESCE(SUM(bw.rush_yds), 0)::numeric, 2)::real AS rush_yds,
            ROUND(COALESCE(SUM(bw.rush_td), 0)::numeric, 2)::real AS rush_td,
            ROUND(COALESCE(SUM(bw.rec), 0)::numeric, 2)::real AS rec,
            ROUND(COALESCE(SUM(bw.targets), 0)::numeric, 2)::real AS targets,
            ROUND(COALESCE(SUM(bw.rec_yds), 0)::numeric, 2)::real AS rec_yds,
            ROUND(COALESCE(SUM(bw.rec_td), 0)::numeric, 2)::real AS rec_td,
            ROUND(COALESCE(SUM(bw.pts_against), 0)::numeric, 2)::real AS pts_against,
            ROUND(COALESCE(SUM(bw.yds_allowed), 0)::numeric, 2)::real AS yds_allowed,
            ROUND(COALESCE(SUM(bw.def_sacks), 0)::numeric, 2)::real AS def_sacks,
            ROUND(COALESCE(SUM(bw.def_int), 0)::numeric, 2)::real AS def_int,
            ROUND(COALESCE(SUM(bw.fumbles_forced), 0)::numeric, 2)::real AS fumbles_forced,
            ROUND(COALESCE(SUM(bw.fg_made), 0)::numeric, 2)::real AS fg_made,
            ROUND(COALESCE(SUM(bw.fg_att), 0)::numeric, 2)::real AS fg_att,
            ROUND(COALESCE(SUM(bw.fg_yds_made), 0)::numeric, 2)::real AS fg_yds_made,
            ROUND(COALESCE(SUM(bw.pat_made), 0)::numeric, 2)::real AS pat_made
        FROM base_weeks bw
        GROUP BY bw.season_year, bw.player_id, bw.player_name, bw."position"
    ),
    season_avgs AS (
        SELECT
            bw.season_year,
            'avg'::text AS agg_mode,
            bw.player_id,
            bw.player_name,
            bw."position",
            (ARRAY_AGG(bw.nfl_abbrev ORDER BY bw.week DESC) FILTER (WHERE bw.nfl_abbrev IS NOT NULL))[1] AS nfl_abbrev,
            COUNT(*)::int AS gp,
            ROUND(COALESCE(AVG(bw.actual_fpts), 0)::numeric, 2)::real AS actual_fpts,
            ROUND(COALESCE(AVG(bw.proj_fpts), 0)::numeric, 2)::real AS proj_fpts,
            ROUND(COALESCE(AVG(bw.pass_cmp), 0)::numeric, 2)::real AS pass_cmp,
            ROUND(COALESCE(AVG(bw.pass_att), 0)::numeric, 2)::real AS pass_att,
            ROUND(COALESCE(AVG(bw.pass_yds), 0)::numeric, 2)::real AS pass_yds,
            ROUND(COALESCE(AVG(bw.pass_td), 0)::numeric, 2)::real AS pass_td,
            ROUND(COALESCE(AVG(bw.rush_yds), 0)::numeric, 2)::real AS rush_yds,
            ROUND(COALESCE(AVG(bw.rush_td), 0)::numeric, 2)::real AS rush_td,
            ROUND(COALESCE(AVG(bw.rec), 0)::numeric, 2)::real AS rec,
            ROUND(COALESCE(AVG(bw.targets), 0)::numeric, 2)::real AS targets,
            ROUND(COALESCE(AVG(bw.rec_yds), 0)::numeric, 2)::real AS rec_yds,
            ROUND(COALESCE(AVG(bw.rec_td), 0)::numeric, 2)::real AS rec_td,
            ROUND(COALESCE(AVG(bw.pts_against), 0)::numeric, 2)::real AS pts_against,
            ROUND(COALESCE(AVG(bw.yds_allowed), 0)::numeric, 2)::real AS yds_allowed,
            ROUND(COALESCE(AVG(bw.def_sacks), 0)::numeric, 2)::real AS def_sacks,
            ROUND(COALESCE(AVG(bw.def_int), 0)::numeric, 2)::real AS def_int,
            ROUND(COALESCE(AVG(bw.fumbles_forced), 0)::numeric, 2)::real AS fumbles_forced,
            ROUND(COALESCE(AVG(bw.fg_made), 0)::numeric, 2)::real AS fg_made,
            ROUND(COALESCE(AVG(bw.fg_att), 0)::numeric, 2)::real AS fg_att,
            ROUND(COALESCE(AVG(bw.fg_yds_made), 0)::numeric, 2)::real AS fg_yds_made,
            ROUND(COALESCE(AVG(bw.pat_made), 0)::numeric, 2)::real AS pat_made
        FROM base_weeks bw
        GROUP BY bw.season_year, bw.player_id, bw.player_name, bw."position"
    ),
    player_agg AS (
        SELECT * FROM season_totals
        UNION ALL
        SELECT * FROM season_avgs
    ),
    ranked_players AS (
        SELECT
            pa.*,
            ROW_NUMBER() OVER (
                PARTITION BY pa.season_year, pa.agg_mode, pa."position"
                ORDER BY pa.actual_fpts DESC, pa.proj_fpts DESC, pa.gp DESC, pa.player_id ASC
            )::int AS pos_rank
        FROM player_agg pa
    ),
    first_team_primary AS (
        SELECT
            rp.season_year,
            rp.agg_mode,
            rp.player_id,
            rp.player_name,
            rp."position",
            rp.nfl_abbrev,
            rp.gp,
            rp.pos_rank,
            1::int AS all_pro_team,
            rp."position"::text AS slot_label,
            CASE rp."position"
                WHEN 'QB' THEN 1
                WHEN 'RB' THEN 2
                WHEN 'WR' THEN 3
                WHEN 'TE' THEN 4
                WHEN 'D/ST' THEN 9
                WHEN 'K' THEN 10
            END::int AS slot_order,
            rp.actual_fpts,
            rp.proj_fpts,
            rp.pass_cmp,
            rp.pass_att,
            rp.pass_yds,
            rp.pass_td,
            rp.rush_yds,
            rp.rush_td,
            rp.rec,
            rp.targets,
            rp.rec_yds,
            rp.rec_td,
            rp.pts_against,
            rp.yds_allowed,
            rp.def_sacks,
            rp.def_int,
            rp.fumbles_forced,
            rp.fg_made,
            rp.fg_att,
            rp.fg_yds_made,
            rp.pat_made
        FROM ranked_players rp
        WHERE rp.pos_rank = 1
    ),
    first_team_flex_ranked AS (
        SELECT
            rp.*,
            ROW_NUMBER() OVER (
                PARTITION BY rp.season_year, rp.agg_mode
                ORDER BY rp.actual_fpts DESC, rp.proj_fpts DESC, rp.gp DESC, rp.player_id ASC
            )::int AS flex_rn
        FROM ranked_players rp
        WHERE rp."position" IN ('RB', 'WR', 'TE')
          AND NOT EXISTS (
              SELECT 1
              FROM first_team_primary f1
              WHERE f1.season_year = rp.season_year
                AND f1.agg_mode = rp.agg_mode
                AND f1.player_id = rp.player_id
          )
    ),
    first_team_flex AS (
        SELECT
            rf.season_year,
            rf.agg_mode,
            rf.player_id,
            rf.player_name,
            rf."position",
            rf.nfl_abbrev,
            rf.gp,
            rf.pos_rank,
            1::int AS all_pro_team,
            'FLEX'::text AS slot_label,
            (4 + rf.flex_rn)::int AS slot_order,
            rf.actual_fpts,
            rf.proj_fpts,
            rf.pass_cmp,
            rf.pass_att,
            rf.pass_yds,
            rf.pass_td,
            rf.rush_yds,
            rf.rush_td,
            rf.rec,
            rf.targets,
            rf.rec_yds,
            rf.rec_td,
            rf.pts_against,
            rf.yds_allowed,
            rf.def_sacks,
            rf.def_int,
            rf.fumbles_forced,
            rf.fg_made,
            rf.fg_att,
            rf.fg_yds_made,
            rf.pat_made
        FROM first_team_flex_ranked rf
        WHERE rf.flex_rn <= 4
    ),
    first_team AS (
        SELECT * FROM first_team_primary
        UNION ALL
        SELECT * FROM first_team_flex
    ),
    second_team_primary_ranked AS (
        SELECT
            rp.*,
            ROW_NUMBER() OVER (
                PARTITION BY rp.season_year, rp.agg_mode, rp."position"
                ORDER BY rp.actual_fpts DESC, rp.proj_fpts DESC, rp.gp DESC, rp.player_id ASC
            )::int AS rem_pos_rn
        FROM ranked_players rp
        WHERE NOT EXISTS (
            SELECT 1
            FROM first_team ft
            WHERE ft.season_year = rp.season_year
              AND ft.agg_mode = rp.agg_mode
              AND ft.player_id = rp.player_id
        )
    ),
    second_team_primary AS (
        SELECT
            sp.season_year,
            sp.agg_mode,
            sp.player_id,
            sp.player_name,
            sp."position",
            sp.nfl_abbrev,
            sp.gp,
            sp.pos_rank,
            2::int AS all_pro_team,
            sp."position"::text AS slot_label,
            CASE sp."position"
                WHEN 'QB' THEN 1
                WHEN 'RB' THEN 2
                WHEN 'WR' THEN 3
                WHEN 'TE' THEN 4
                WHEN 'D/ST' THEN 9
                WHEN 'K' THEN 10
            END::int AS slot_order,
            sp.actual_fpts,
            sp.proj_fpts,
            sp.pass_cmp,
            sp.pass_att,
            sp.pass_yds,
            sp.pass_td,
            sp.rush_yds,
            sp.rush_td,
            sp.rec,
            sp.targets,
            sp.rec_yds,
            sp.rec_td,
            sp.pts_against,
            sp.yds_allowed,
            sp.def_sacks,
            sp.def_int,
            sp.fumbles_forced,
            sp.fg_made,
            sp.fg_att,
            sp.fg_yds_made,
            sp.pat_made
        FROM second_team_primary_ranked sp
        WHERE sp.rem_pos_rn = 1
    ),
    second_team_flex_ranked AS (
        SELECT
            rp.*,
            ROW_NUMBER() OVER (
                PARTITION BY rp.season_year, rp.agg_mode
                ORDER BY rp.actual_fpts DESC, rp.proj_fpts DESC, rp.gp DESC, rp.player_id ASC
            )::int AS flex_rn
        FROM ranked_players rp
        WHERE rp."position" IN ('RB', 'WR', 'TE')
          AND NOT EXISTS (
              SELECT 1
              FROM first_team ft
              WHERE ft.season_year = rp.season_year
                AND ft.agg_mode = rp.agg_mode
                AND ft.player_id = rp.player_id
          )
          AND NOT EXISTS (
              SELECT 1
              FROM second_team_primary s1
              WHERE s1.season_year = rp.season_year
                AND s1.agg_mode = rp.agg_mode
                AND s1.player_id = rp.player_id
          )
    ),
    second_team_flex AS (
        SELECT
            sf.season_year,
            sf.agg_mode,
            sf.player_id,
            sf.player_name,
            sf."position",
            sf.nfl_abbrev,
            sf.gp,
            sf.pos_rank,
            2::int AS all_pro_team,
            'FLEX'::text AS slot_label,
            (4 + sf.flex_rn)::int AS slot_order,
            sf.actual_fpts,
            sf.proj_fpts,
            sf.pass_cmp,
            sf.pass_att,
            sf.pass_yds,
            sf.pass_td,
            sf.rush_yds,
            sf.rush_td,
            sf.rec,
            sf.targets,
            sf.rec_yds,
            sf.rec_td,
            sf.pts_against,
            sf.yds_allowed,
            sf.def_sacks,
            sf.def_int,
            sf.fumbles_forced,
            sf.fg_made,
            sf.fg_att,
            sf.fg_yds_made,
            sf.pat_made
        FROM second_team_flex_ranked sf
        WHERE sf.flex_rn <= 4
    ),
    all_pro_rosters AS (
        SELECT * FROM first_team
        UNION ALL
        SELECT * FROM second_team_primary
        UNION ALL
        SELECT * FROM second_team_flex
    )
SELECT
    season_year,
    agg_mode,
    player_id,
    player_name,
    "position",
    nfl_abbrev,
    gp,
    pos_rank,
    all_pro_team,
    slot_label,
    slot_order,
    actual_fpts,
    proj_fpts,
    pass_cmp,
    pass_att,
    pass_yds,
    pass_td,
    rush_yds,
    rush_td,
    rec,
    targets,
    rec_yds,
    rec_td,
    pts_against,
    yds_allowed,
    def_sacks,
    def_int,
    fumbles_forced,
    fg_made,
    fg_att,
    fg_yds_made,
    pat_made
FROM all_pro_rosters
ORDER BY season_year DESC, agg_mode ASC, all_pro_team ASC, slot_order ASC;

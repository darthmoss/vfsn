-- NFL x VFFL Fantasy Scoring Views (nfl.vw_fantasy_games, nfl.vw_fantasy_standings)
-- Re-scores 2023-2026 NFL Regular Season games using total VFFL fantasy points earned
-- by all players on each team (rostered or unrostered) plus D/ST.
-- Historical team attribution uses vffl.player_stats.opponent_id joined against nfl.games
-- so traded / free-agent players are credited to the exact team they played for in that game.

CREATE INDEX IF NOT EXISTS idx_vffl_player_stats_season_week_opp
    ON vffl.player_stats (season_year, week, opponent_id);

-- -----------------------------------------------------------------------------
-- 1. nfl.vw_fantasy_games
-- -----------------------------------------------------------------------------
CREATE OR REPLACE VIEW nfl.vw_fantasy_games AS
WITH fantasy_weeks AS (
    SELECT DISTINCT season_year, week
    FROM vffl.player_stats
),
team_game_fpts AS (
    SELECT
        g.id AS game_id,
        CASE
            WHEN g.home_team_id = ps.opponent_id THEN g.away_team_id
            ELSE g.home_team_id
        END AS team_id,
        ROUND(COALESCE(SUM(ps.stat_points), 0::real)::numeric, 2)::real AS total_fpts,
        ROUND(COALESCE(SUM(ps.stat_points) FILTER (WHERE p.position = 'QB'), 0::real)::numeric, 2)::real AS qb_fpts,
        ROUND(COALESCE(SUM(ps.stat_points) FILTER (WHERE p.position = 'RB'), 0::real)::numeric, 2)::real AS rb_fpts,
        ROUND(COALESCE(SUM(ps.stat_points) FILTER (WHERE p.position = 'WR'), 0::real)::numeric, 2)::real AS wr_fpts,
        ROUND(COALESCE(SUM(ps.stat_points) FILTER (WHERE p.position = 'TE'), 0::real)::numeric, 2)::real AS te_fpts,
        ROUND(COALESCE(SUM(ps.stat_points) FILTER (WHERE p.position = 'K'), 0::real)::numeric, 2)::real AS k_fpts,
        ROUND(COALESCE(SUM(ps.stat_points) FILTER (WHERE p.position = 'D/ST'), 0::real)::numeric, 2)::real AS dst_fpts,
        COUNT(DISTINCT ps.player_id)::integer AS player_count
    FROM vffl.player_stats ps
    JOIN vffl.players p
        ON p.id = ps.player_id
    JOIN nfl.games g
        ON g.season_year = ps.season_year
       AND g.season_type = 2
       AND g.week = ps.week
       AND (g.home_team_id = ps.opponent_id OR g.away_team_id = ps.opponent_id)
    WHERE ps.opponent_id IS NOT NULL
      AND g.status = 'STATUS_FINAL'
    GROUP BY g.id, 2
),
game_scores AS (
    SELECT
        g.id AS game_id,
        g.season_year,
        g.season_type,
        g.week,
        g.round_name,
        g.kickoff_at,
        g.status,
        g.status_detail,
        g.home_team_id,
        ht.abbreviation AS home_abbreviation,
        ht.display_name AS home_display_name,
        g.away_team_id,
        at.abbreviation AS away_abbreviation,
        at.display_name AS away_display_name,
        g.home_score,
        g.away_score,
        (g.home_score - g.away_score)::integer AS real_margin,
        CASE
            WHEN g.home_score > g.away_score THEN g.home_team_id
            WHEN g.away_score > g.home_score THEN g.away_team_id
            ELSE NULL
        END AS real_winner_id,
        COALESCE(hf.total_fpts, 0::real) AS home_fpts,
        COALESCE(af.total_fpts, 0::real) AS away_fpts,
        ROUND((COALESCE(hf.total_fpts, 0::real) - COALESCE(af.total_fpts, 0::real))::numeric, 2)::real AS fpts_margin,
        CASE
            WHEN COALESCE(hf.total_fpts, 0::real) > COALESCE(af.total_fpts, 0::real) THEN g.home_team_id
            WHEN COALESCE(af.total_fpts, 0::real) > COALESCE(hf.total_fpts, 0::real) THEN g.away_team_id
            ELSE NULL
        END AS fpts_winner_id,
        COALESCE(hf.qb_fpts, 0::real) AS home_qb_fpts,
        COALESCE(hf.rb_fpts, 0::real) AS home_rb_fpts,
        COALESCE(hf.wr_fpts, 0::real) AS home_wr_fpts,
        COALESCE(hf.te_fpts, 0::real) AS home_te_fpts,
        COALESCE(hf.k_fpts, 0::real) AS home_k_fpts,
        COALESCE(hf.dst_fpts, 0::real) AS home_dst_fpts,
        COALESCE(hf.player_count, 0)::integer AS home_player_count,
        COALESCE(af.qb_fpts, 0::real) AS away_qb_fpts,
        COALESCE(af.rb_fpts, 0::real) AS away_rb_fpts,
        COALESCE(af.wr_fpts, 0::real) AS away_wr_fpts,
        COALESCE(af.te_fpts, 0::real) AS away_te_fpts,
        COALESCE(af.k_fpts, 0::real) AS away_k_fpts,
        COALESCE(af.dst_fpts, 0::real) AS away_dst_fpts,
        COALESCE(af.player_count, 0)::integer AS away_player_count
    FROM nfl.games g
    JOIN fantasy_weeks fw
        ON fw.season_year = g.season_year
       AND fw.week = g.week
    JOIN nfl.teams ht
        ON ht.id = g.home_team_id
    JOIN nfl.teams at
        ON at.id = g.away_team_id
    LEFT JOIN team_game_fpts hf
        ON hf.game_id = g.id
       AND hf.team_id = g.home_team_id
    LEFT JOIN team_game_fpts af
        ON af.game_id = g.id
       AND af.team_id = g.away_team_id
    WHERE g.season_type = 2
      AND g.status = 'STATUS_FINAL'
)
SELECT
    game_id,
    season_year,
    season_type,
    week,
    round_name,
    kickoff_at,
    status,
    status_detail,
    home_team_id,
    home_abbreviation,
    home_display_name,
    away_team_id,
    away_abbreviation,
    away_display_name,
    home_score,
    away_score,
    real_margin,
    real_winner_id,
    home_fpts,
    away_fpts,
    fpts_margin,
    fpts_winner_id,
    (real_winner_id IS DISTINCT FROM fpts_winner_id) AS is_outcome_flipped,
    home_qb_fpts,
    home_rb_fpts,
    home_wr_fpts,
    home_te_fpts,
    home_k_fpts,
    home_dst_fpts,
    home_player_count,
    away_qb_fpts,
    away_rb_fpts,
    away_wr_fpts,
    away_te_fpts,
    away_k_fpts,
    away_dst_fpts,
    away_player_count
FROM game_scores;

-- -----------------------------------------------------------------------------
-- 2. nfl.vw_fantasy_standings
-- -----------------------------------------------------------------------------
CREATE OR REPLACE VIEW nfl.vw_fantasy_standings AS
WITH season_max_weeks AS (
    SELECT
        season_year,
        MAX(week) AS max_week
    FROM nfl.vw_fantasy_games
    GROUP BY season_year
),
season_weeks AS (
    SELECT
        smw.season_year,
        gs.week
    FROM season_max_weeks smw
    CROSS JOIN LATERAL generate_series(1, smw.max_week) AS gs(week)
),
team_games AS (
    SELECT
        season_year,
        week,
        home_team_id AS team_id,
        1 AS gp,
        CASE WHEN home_fpts > away_fpts THEN 1 ELSE 0 END AS w,
        CASE WHEN home_fpts < away_fpts THEN 1 ELSE 0 END AS l,
        CASE WHEN home_fpts = away_fpts THEN 1 ELSE 0 END AS t,
        home_fpts::numeric AS pf,
        away_fpts::numeric AS pa
    FROM nfl.vw_fantasy_games

    UNION ALL

    SELECT
        season_year,
        week,
        away_team_id AS team_id,
        1 AS gp,
        CASE WHEN away_fpts > home_fpts THEN 1 ELSE 0 END AS w,
        CASE WHEN away_fpts < home_fpts THEN 1 ELSE 0 END AS l,
        CASE WHEN away_fpts = home_fpts THEN 1 ELSE 0 END AS t,
        away_fpts::numeric AS pf,
        home_fpts::numeric AS pa
    FROM nfl.vw_fantasy_games
),
weekly_team_stats AS (
    SELECT
        season_year,
        week,
        team_id,
        SUM(gp) AS wk_gp,
        SUM(w) AS wk_w,
        SUM(l) AS wk_l,
        SUM(t) AS wk_t,
        SUM(pf) AS wk_pf,
        SUM(pa) AS wk_pa
    FROM team_games
    GROUP BY season_year, week, team_id
),
cumulative_stats AS (
    SELECT
        sw.season_year,
        sw.week,
        t.id AS team_id,
        t.abbreviation,
        t.display_name,
        t.conference,
        t.division,
        SUM(COALESCE(wts.wk_gp, 0)) OVER (
            PARTITION BY sw.season_year, t.id
            ORDER BY sw.week
            ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW
        )::integer AS games_played,
        SUM(COALESCE(wts.wk_w, 0)) OVER (
            PARTITION BY sw.season_year, t.id
            ORDER BY sw.week
            ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW
        )::integer AS wins,
        SUM(COALESCE(wts.wk_l, 0)) OVER (
            PARTITION BY sw.season_year, t.id
            ORDER BY sw.week
            ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW
        )::integer AS losses,
        SUM(COALESCE(wts.wk_t, 0)) OVER (
            PARTITION BY sw.season_year, t.id
            ORDER BY sw.week
            ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW
        )::integer AS ties,
        ROUND(SUM(COALESCE(wts.wk_pf, 0)) OVER (
            PARTITION BY sw.season_year, t.id
            ORDER BY sw.week
            ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW
        ), 2)::real AS points_for,
        ROUND(SUM(COALESCE(wts.wk_pa, 0)) OVER (
            PARTITION BY sw.season_year, t.id
            ORDER BY sw.week
            ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW
        ), 2)::real AS points_against
    FROM season_weeks sw
    CROSS JOIN nfl.teams t
    LEFT JOIN weekly_team_stats wts
        ON wts.season_year = sw.season_year
       AND wts.week = sw.week
       AND wts.team_id = t.id
    WHERE COALESCE(t.is_active, TRUE) = TRUE
      AND COALESCE(t.is_all_star, FALSE) = FALSE
),
computed_metrics AS (
    SELECT
        season_year,
        week,
        team_id,
        abbreviation,
        display_name,
        conference,
        division,
        games_played,
        wins,
        losses,
        ties,
        ROUND((wins + ties * 0.5) / NULLIF(games_played, 0)::numeric, 3)::real AS win_pct,
        points_for,
        points_against,
        ROUND((points_for - points_against)::numeric, 2)::real AS point_diff,
        ROUND((points_for - points_against)::numeric / NULLIF(games_played, 0)::numeric, 2)::real AS avg_point_diff
    FROM cumulative_stats
),
ranked AS (
    SELECT
        season_year,
        week,
        team_id,
        abbreviation,
        display_name,
        conference,
        division,
        games_played,
        wins,
        losses,
        ties,
        win_pct,
        points_for,
        points_against,
        point_diff,
        avg_point_diff,
        RANK() OVER (
            PARTITION BY season_year, week, conference, division
            ORDER BY win_pct DESC NULLS LAST, point_diff DESC, points_for DESC
        )::integer AS division_rank,
        RANK() OVER (
            PARTITION BY season_year, week, conference
            ORDER BY win_pct DESC NULLS LAST, point_diff DESC, points_for DESC
        )::integer AS conference_rank,
        RANK() OVER (
            PARTITION BY season_year, week
            ORDER BY win_pct DESC NULLS LAST, point_diff DESC, points_for DESC
        )::integer AS league_rank
    FROM computed_metrics
)
SELECT
    r.season_year,
    r.week,
    r.team_id,
    r.abbreviation,
    r.display_name,
    r.conference,
    r.division,
    r.games_played,
    r.wins,
    r.losses,
    r.ties,
    r.win_pct,
    r.points_for,
    r.points_against,
    r.point_diff,
    r.avg_point_diff,
    r.division_rank,
    r.conference_rank,
    r.league_rank,
    (LAG(r.league_rank) OVER (
        PARTITION BY r.season_year, r.team_id
        ORDER BY r.week
    ) - r.league_rank)::integer AS standing_diff,
    rs.wins AS real_wins,
    rs.losses AS real_losses,
    rs.ties AS real_ties,
    rs.league_rank AS real_league_rank,
    (rs.league_rank - r.league_rank)::integer AS rank_diff_vs_real
FROM ranked r
LEFT JOIN nfl.vw_standings rs
    ON rs.season_year = r.season_year
   AND rs.week = r.week
   AND rs.team_id = r.team_id;

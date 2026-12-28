-- NFL Schema, Core Tables (nfl.teams, nfl.games), Indexes, and Weekly Standings View (nfl.vw_standings)
-- Scope: 2023-2026 NFL Regular Season & Postseason

CREATE SCHEMA IF NOT EXISTS nfl;

-- -----------------------------------------------------------------------------
-- 1. nfl.teams (One row per NFL team)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS nfl.teams (
    id INTEGER PRIMARY KEY,
    uid VARCHAR(100),
    slug VARCHAR(100),
    abbreviation VARCHAR(10) NOT NULL UNIQUE,
    display_name VARCHAR(100) NOT NULL,
    short_display_name VARCHAR(50),
    name VARCHAR(50) NOT NULL,
    nickname VARCHAR(50),
    location VARCHAR(50) NOT NULL,
    conference VARCHAR(3) NOT NULL,
    division VARCHAR(10) NOT NULL,
    color VARCHAR(10),
    alternate_color VARCHAR(10),
    is_active BOOLEAN DEFAULT TRUE,
    is_all_star BOOLEAN DEFAULT FALSE,
    logo_url TEXT,
    logo_dark_url TEXT,
    logo_scoreboard_url TEXT,
    logo_scoreboard_dark_url TEXT,
    logos_json JSONB,
    links_json JSONB,
    raw_json JSONB,
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- -----------------------------------------------------------------------------
-- 2. nfl.games (Unified Regular Season + Playoff Schedule & Quarter Box Scores)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS nfl.games (
    id INTEGER PRIMARY KEY,
    season_year INTEGER NOT NULL,
    season_type INTEGER NOT NULL,
    week INTEGER NOT NULL,
    round_name VARCHAR(50),
    kickoff_at TIMESTAMPTZ,
    status VARCHAR(50) NOT NULL,
    status_detail VARCHAR(100),
    venue_name VARCHAR(150),
    venue_city VARCHAR(100),
    venue_state VARCHAR(50),
    is_indoor BOOLEAN,
    is_neutral_site BOOLEAN DEFAULT FALSE,
    broadcast VARCHAR(100),
    home_team_id INTEGER NOT NULL REFERENCES nfl.teams(id),
    away_team_id INTEGER NOT NULL REFERENCES nfl.teams(id),
    home_score INTEGER,
    away_score INTEGER,
    home_q1 INTEGER,
    home_q2 INTEGER,
    home_q3 INTEGER,
    home_q4 INTEGER,
    home_ot INTEGER,
    away_q1 INTEGER,
    away_q2 INTEGER,
    away_q3 INTEGER,
    away_q4 INTEGER,
    away_ot INTEGER,
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_nfl_games_season_type_week
    ON nfl.games (season_year, season_type, week);

CREATE INDEX IF NOT EXISTS idx_nfl_games_home_team_id
    ON nfl.games (home_team_id);

CREATE INDEX IF NOT EXISTS idx_nfl_games_away_team_id
    ON nfl.games (away_team_id);

CREATE INDEX IF NOT EXISTS idx_nfl_games_kickoff_at
    ON nfl.games (kickoff_at);

-- -----------------------------------------------------------------------------
-- 3. nfl.vw_standings (Weekly Cumulative Regular-Season Standings View)
-- -----------------------------------------------------------------------------
CREATE OR REPLACE VIEW nfl.vw_standings AS
WITH season_max_weeks AS (
    SELECT
        season_year,
        MAX(week) AS max_week
    FROM nfl.games
    WHERE season_type = 2
      AND status = 'STATUS_FINAL'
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
        CASE WHEN home_score > away_score THEN 1 ELSE 0 END AS w,
        CASE WHEN home_score < away_score THEN 1 ELSE 0 END AS l,
        CASE WHEN home_score = away_score THEN 1 ELSE 0 END AS t,
        home_score AS pf,
        away_score AS pa
    FROM nfl.games
    WHERE season_type = 2
      AND status = 'STATUS_FINAL'
      AND home_score IS NOT NULL
      AND away_score IS NOT NULL

    UNION ALL

    SELECT
        season_year,
        week,
        away_team_id AS team_id,
        1 AS gp,
        CASE WHEN away_score > home_score THEN 1 ELSE 0 END AS w,
        CASE WHEN away_score < home_score THEN 1 ELSE 0 END AS l,
        CASE WHEN away_score = home_score THEN 1 ELSE 0 END AS t,
        away_score AS pf,
        home_score AS pa
    FROM nfl.games
    WHERE season_type = 2
      AND status = 'STATUS_FINAL'
      AND home_score IS NOT NULL
      AND away_score IS NOT NULL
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
        SUM(COALESCE(wts.wk_pf, 0)) OVER (
            PARTITION BY sw.season_year, t.id
            ORDER BY sw.week
            ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW
        )::integer AS points_for,
        SUM(COALESCE(wts.wk_pa, 0)) OVER (
            PARTITION BY sw.season_year, t.id
            ORDER BY sw.week
            ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW
        )::integer AS points_against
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
        (points_for - points_against)::integer AS point_diff,
        ROUND((points_for - points_against) / NULLIF(games_played, 0)::numeric, 2)::real AS avg_point_diff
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
    division_rank,
    conference_rank,
    league_rank,
    (LAG(league_rank) OVER (
        PARTITION BY season_year, team_id
        ORDER BY week
    ) - league_rank)::integer AS standing_diff
FROM ranked;

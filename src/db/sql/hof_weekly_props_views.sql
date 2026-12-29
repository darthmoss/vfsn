-- =============================================================================
-- VFFL Hall of Fame: Weekly Props Scoped Views
-- Target schema: vffl
-- Views:
--   1. vffl.vw_weekly_props_scoped
--   2. vffl.vw_weekly_goat_by_position
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. vffl.vw_weekly_props_scoped
--    Recalculates all 9 Weekly Props independently for:
--      - 'VFFL'  (all 20 teams combined, PARTITION BY season_year, week)
--      - 'RED'   (league_id = 1368762211, PARTITION BY league_id, season_year, week)
--      - 'BLACK' (league_id = 958108829, PARTITION BY league_id, season_year, week)
--    Completed games only. Starters only for player awards. RANK() = 1 tie handling.
-- -----------------------------------------------------------------------------
CREATE OR REPLACE VIEW vffl.vw_weekly_props_scoped AS
WITH
    leagues_dedup AS (
        SELECT DISTINCT ON (league_id)
            league_id,
            name
        FROM vffl.leagues
        ORDER BY league_id, season_year DESC
    ),
    teams_dedup AS (
        SELECT DISTINCT ON (season_year, league_id, manager_id)
            season_year,
            league_id,
            manager_id,
            team_name
        FROM vffl.teams
        WHERE manager_id IS NOT NULL
        ORDER BY season_year, league_id, manager_id, id DESC
    ),
    completed_matchups AS (
        SELECT
            m.id AS matchup_id,
            m.season_year,
            m.week,
            m.league_id,
            m.home_manager_id,
            m.away_manager_id,
            m.home_score,
            m.away_score,
            m.home_projected,
            m.away_projected
        FROM vffl.matchups m
        WHERE
            m.home_score IS NOT NULL
            AND m.away_score IS NOT NULL
            AND (COALESCE(m.home_score, 0) > 0 OR COALESCE(m.away_score, 0) > 0)
            AND m.week > 0
            AND m.home_manager_id IS NOT NULL
            AND m.away_manager_id IS NOT NULL
    ),
    team_stats AS (
        SELECT
            cm.season_year,
            cm.week,
            cm.league_id,
            cm.home_manager_id AS manager_id,
            cm.home_score AS actual_fpts,
            cm.home_projected AS proj_fpts,
            cm.away_score AS opp_fpts,
            (cm.home_score - cm.away_score) AS margin,
            CASE
                WHEN cm.home_score > cm.away_score THEN 1
                WHEN cm.home_score < cm.away_score THEN 0
                ELSE NULL
            END AS is_winner,
            dpr.wk_opt_fpts
        FROM completed_matchups cm
        LEFT JOIN vffl.vw_div_power_rankings dpr
            ON dpr.season_year = cm.season_year
            AND dpr.league_id = cm.league_id
            AND dpr.week = cm.week
            AND dpr.manager_id = cm.home_manager_id
        UNION ALL
        SELECT
            cm.season_year,
            cm.week,
            cm.league_id,
            cm.away_manager_id AS manager_id,
            cm.away_score AS actual_fpts,
            cm.away_projected AS proj_fpts,
            cm.home_score AS opp_fpts,
            (cm.away_score - cm.home_score) AS margin,
            CASE
                WHEN cm.away_score > cm.home_score THEN 1
                WHEN cm.away_score < cm.home_score THEN 0
                ELSE NULL
            END AS is_winner,
            dpr.wk_opt_fpts
        FROM completed_matchups cm
        LEFT JOIN vffl.vw_div_power_rankings dpr
            ON dpr.season_year = cm.season_year
            AND dpr.league_id = cm.league_id
            AND dpr.week = cm.week
            AND dpr.manager_id = cm.away_manager_id
    ),
    scoped_teams AS (
        SELECT 'VFFL'::text AS scope, ts.*
        FROM team_stats ts
        UNION ALL
        SELECT 'RED'::text AS scope, ts.*
        FROM team_stats ts
        WHERE ts.league_id = 1368762211
        UNION ALL
        SELECT 'BLACK'::text AS scope, ts.*
        FROM team_stats ts
        WHERE ts.league_id = 958108829
    ),
    starter_stats AS (
        SELECT
            cm.season_year,
            cm.week,
            cm.league_id,
            mr.manager_id,
            mr.player_id,
            mr.slot_position,
            mr.actual_fpts,
            mr.proj_fpts
        FROM vffl.matchup_rosters mr
        JOIN completed_matchups cm
            ON cm.matchup_id = mr.matchup_id
        WHERE
            mr.slot_position NOT IN ('BE', 'Bench', 'IR', '20', '21')
            AND mr.actual_fpts IS NOT NULL
    ),
    scoped_starters AS (
        SELECT 'VFFL'::text AS scope, ss.*
        FROM starter_stats ss
        UNION ALL
        SELECT 'RED'::text AS scope, ss.*
        FROM starter_stats ss
        WHERE ss.league_id = 1368762211
        UNION ALL
        SELECT 'BLACK'::text AS scope, ss.*
        FROM starter_stats ss
        WHERE ss.league_id = 958108829
    ),
    -- 1. Head of the Table: Highest Scoring Team
    award_head_of_table AS (
        SELECT
            scope,
            season_year,
            week,
            league_id,
            'Head of the Table'::text AS award,
            'Highest Scoring Team'::text AS definition,
            manager_id,
            NULL::integer AS player_id,
            actual_fpts::real AS value,
            ('Proj ' || ROUND(COALESCE(proj_fpts, 0)::numeric, 2))::text AS supplemental,
            FALSE AS is_perfect_opt,
            RANK() OVER (
                PARTITION BY scope, season_year, week
                ORDER BY actual_fpts DESC
            ) AS rk
        FROM scoped_teams
    ),
    -- 2. Overachiever: Highest Margin to Projection
    award_overachiever AS (
        SELECT
            scope,
            season_year,
            week,
            league_id,
            'Overachiever'::text AS award,
            'Highest Margin to Projection'::text AS definition,
            manager_id,
            NULL::integer AS player_id,
            (actual_fpts - proj_fpts)::real AS value,
            (ROUND(actual_fpts::numeric, 2) || ' vs ' || ROUND(proj_fpts::numeric, 2) || ' proj')::text AS supplemental,
            FALSE AS is_perfect_opt,
            RANK() OVER (
                PARTITION BY scope, season_year, week
                ORDER BY ROUND((actual_fpts - proj_fpts)::numeric, 4) DESC
            ) AS rk
        FROM scoped_teams
        WHERE proj_fpts IS NOT NULL
    ),
    -- 3. Body Bag: Highest Margin of Victory
    award_body_bag AS (
        SELECT
            scope,
            season_year,
            week,
            league_id,
            'Body Bag'::text AS award,
            'Highest Margin of Victory'::text AS definition,
            manager_id,
            NULL::integer AS player_id,
            margin::real AS value,
            (ROUND(actual_fpts::numeric, 2) || ' - ' || ROUND(opp_fpts::numeric, 2))::text AS supplemental,
            FALSE AS is_perfect_opt,
            RANK() OVER (
                PARTITION BY scope, season_year, week
                ORDER BY ROUND(margin::numeric, 4) DESC
            ) AS rk
        FROM scoped_teams
        WHERE is_winner = 1
    ),
    -- 4. Tough Luck: Highest Score for a Losing Team
    award_tough_luck AS (
        SELECT
            scope,
            season_year,
            week,
            league_id,
            'Tough Luck'::text AS award,
            'Highest Score for a Losing Team'::text AS definition,
            manager_id,
            NULL::integer AS player_id,
            actual_fpts::real AS value,
            (ROUND(actual_fpts::numeric, 2) || ' - ' || ROUND(opp_fpts::numeric, 2))::text AS supplemental,
            FALSE AS is_perfect_opt,
            RANK() OVER (
                PARTITION BY scope, season_year, week
                ORDER BY actual_fpts DESC
            ) AS rk
        FROM scoped_teams
        WHERE is_winner = 0
    ),
    -- 5. Heartbreak Kid: Lowest Margin of Victory
    award_heartbreak_kid AS (
        SELECT
            scope,
            season_year,
            week,
            league_id,
            'Heartbreak Kid'::text AS award,
            'Lowest Margin of Victory'::text AS definition,
            manager_id,
            NULL::integer AS player_id,
            margin::real AS value,
            (ROUND(actual_fpts::numeric, 2) || ' - ' || ROUND(opp_fpts::numeric, 2))::text AS supplemental,
            FALSE AS is_perfect_opt,
            RANK() OVER (
                PARTITION BY scope, season_year, week
                ORDER BY ROUND(margin::numeric, 4) ASC
            ) AS rk
        FROM scoped_teams
        WHERE is_winner = 1
    ),
    -- 6. Any Given Sunday: Lowest Score for a Winning Team
    award_any_given_sunday AS (
        SELECT
            scope,
            season_year,
            week,
            league_id,
            'Any Given Sunday'::text AS award,
            'Lowest Score for a Winning Team'::text AS definition,
            manager_id,
            NULL::integer AS player_id,
            actual_fpts::real AS value,
            (ROUND(actual_fpts::numeric, 2) || ' - ' || ROUND(opp_fpts::numeric, 2))::text AS supplemental,
            FALSE AS is_perfect_opt,
            RANK() OVER (
                PARTITION BY scope, season_year, week
                ORDER BY actual_fpts ASC
            ) AS rk
        FROM scoped_teams
        WHERE is_winner = 1
    ),
    -- 7. Armchair Architect: Highest Lineup Optimization
    award_armchair_architect AS (
        SELECT
            scope,
            season_year,
            week,
            league_id,
            'Armchair Architect'::text AS award,
            'Highest Lineup Optimization'::text AS definition,
            manager_id,
            NULL::integer AS player_id,
            (actual_fpts / NULLIF(wk_opt_fpts, 0))::real AS value,
            (ROUND(actual_fpts::numeric, 2) || ' / ' || ROUND(wk_opt_fpts::numeric, 2))::text AS supplemental,
            (
                ROUND((actual_fpts / NULLIF(wk_opt_fpts, 0))::numeric, 4) >= 1.0000
                OR actual_fpts >= wk_opt_fpts
            ) AS is_perfect_opt,
            RANK() OVER (
                PARTITION BY scope, season_year, week
                ORDER BY LEAST(1.0000::numeric, ROUND((actual_fpts / NULLIF(wk_opt_fpts, 0))::numeric, 4)) DESC
            ) AS rk
        FROM scoped_teams
        WHERE COALESCE(wk_opt_fpts, 0) > 0
    ),
    -- 8. The GOAT: Highest Scoring Player (Starters Only)
    award_the_goat AS (
        SELECT
            scope,
            season_year,
            week,
            league_id,
            'The GOAT'::text AS award,
            'Highest Scoring Player'::text AS definition,
            manager_id,
            player_id,
            actual_fpts::real AS value,
            ('Proj ' || ROUND(COALESCE(proj_fpts, 0)::numeric, 2))::text AS supplemental,
            FALSE AS is_perfect_opt,
            RANK() OVER (
                PARTITION BY scope, season_year, week
                ORDER BY actual_fpts DESC
            ) AS rk
        FROM scoped_starters
    ),
    -- 9. You Shall Not Pass: Highest Scoring Defense (D/ST Starters Only)
    award_you_shall_not_pass AS (
        SELECT
            scope,
            season_year,
            week,
            league_id,
            'You Shall Not Pass'::text AS award,
            'Highest Scoring Defense'::text AS definition,
            manager_id,
            player_id,
            actual_fpts::real AS value,
            ('Proj ' || ROUND(COALESCE(proj_fpts, 0)::numeric, 2))::text AS supplemental,
            FALSE AS is_perfect_opt,
            RANK() OVER (
                PARTITION BY scope, season_year, week
                ORDER BY actual_fpts DESC
            ) AS rk
        FROM scoped_starters
        WHERE slot_position = 'D/ST'
    ),
    all_winners AS (
        SELECT scope, season_year, week, league_id, award, definition, manager_id, player_id, value, supplemental, is_perfect_opt
        FROM award_head_of_table WHERE rk = 1
        UNION ALL
        SELECT scope, season_year, week, league_id, award, definition, manager_id, player_id, value, supplemental, is_perfect_opt
        FROM award_overachiever WHERE rk = 1
        UNION ALL
        SELECT scope, season_year, week, league_id, award, definition, manager_id, player_id, value, supplemental, is_perfect_opt
        FROM award_body_bag WHERE rk = 1
        UNION ALL
        SELECT scope, season_year, week, league_id, award, definition, manager_id, player_id, value, supplemental, is_perfect_opt
        FROM award_tough_luck WHERE rk = 1
        UNION ALL
        SELECT scope, season_year, week, league_id, award, definition, manager_id, player_id, value, supplemental, is_perfect_opt
        FROM award_heartbreak_kid WHERE rk = 1
        UNION ALL
        SELECT scope, season_year, week, league_id, award, definition, manager_id, player_id, value, supplemental, is_perfect_opt
        FROM award_any_given_sunday WHERE rk = 1
        UNION ALL
        SELECT scope, season_year, week, league_id, award, definition, manager_id, player_id, value, supplemental, is_perfect_opt
        FROM award_armchair_architect WHERE rk = 1
        UNION ALL
        SELECT scope, season_year, week, league_id, award, definition, manager_id, player_id, value, supplemental, is_perfect_opt
        FROM award_the_goat WHERE rk = 1
        UNION ALL
        SELECT scope, season_year, week, league_id, award, definition, manager_id, player_id, value, supplemental, is_perfect_opt
        FROM award_you_shall_not_pass WHERE rk = 1
    )
SELECT
    w.scope,
    w.season_year,
    w.week,
    w.league_id,
    l.name::varchar(255) AS league_name,
    w.award,
    w.definition,
    w.manager_id,
    COALESCE(
        NULLIF(
            TRIM(
                CONCAT(
                    INITCAP(TRIM(m.first_name)),
                    CASE
                        WHEN NULLIF(TRIM(m.last_name), '') IS NOT NULL
                        THEN ' ' || UPPER(LEFT(TRIM(m.last_name), 1))
                        ELSE ''
                    END
                )
            ),
            ''
        ),
        m.display_name
    )::text AS manager_name,
    COALESCE(t.team_name, 'TBD')::varchar(255) AS team_name,
    w.player_id,
    p.name::varchar(255) AS player_name,
    p."position"::varchar(10) AS player_position,
    w.value::real AS value,
    w.supplemental::text AS supplemental,
    COALESCE(w.is_perfect_opt, FALSE) AS is_perfect_opt
FROM all_winners w
JOIN leagues_dedup l
    ON l.league_id = w.league_id
LEFT JOIN vffl.managers m
    ON m.id = w.manager_id
LEFT JOIN teams_dedup t
    ON t.season_year = w.season_year
    AND t.league_id = w.league_id
    AND t.manager_id = w.manager_id
LEFT JOIN vffl.players p
    ON p.id = w.player_id;


-- -----------------------------------------------------------------------------
-- 2. vffl.vw_weekly_goat_by_position
--    Highest-scoring starter per week across scope ('VFFL', 'RED', 'BLACK')
--    and position_bucket ('ALL', 'QB', 'RB', 'WR', 'TE', 'D/ST', 'K').
--    Deduplicates the same NFL player started in both Red & Black under 'VFFL'
--    scope so 1 player earns 1 GOAT credit per week, while genuine ties between
--    two different players still both rank #1 via RANK().
-- -----------------------------------------------------------------------------
CREATE OR REPLACE VIEW vffl.vw_weekly_goat_by_position AS
WITH
    leagues_dedup AS (
        SELECT DISTINCT ON (league_id)
            league_id,
            name
        FROM vffl.leagues
        ORDER BY league_id, season_year DESC
    ),
    teams_dedup AS (
        SELECT DISTINCT ON (season_year, league_id, manager_id)
            season_year,
            league_id,
            manager_id,
            team_name
        FROM vffl.teams
        WHERE manager_id IS NOT NULL
        ORDER BY season_year, league_id, manager_id, id DESC
    ),
    completed_matchups AS (
        SELECT
            m.id AS matchup_id,
            m.season_year,
            m.week,
            m.league_id
        FROM vffl.matchups m
        WHERE
            m.home_score IS NOT NULL
            AND m.away_score IS NOT NULL
            AND (COALESCE(m.home_score, 0) > 0 OR COALESCE(m.away_score, 0) > 0)
            AND m.week > 0
            AND m.home_manager_id IS NOT NULL
            AND m.away_manager_id IS NOT NULL
    ),
    starter_rows AS (
        SELECT
            cm.season_year,
            cm.week,
            cm.league_id,
            l.name::text AS league_name,
            mr.player_id,
            p.name::varchar(255) AS player_name,
            p."position"::varchar(10) AS player_position,
            mr.manager_id,
            COALESCE(
                NULLIF(
                    TRIM(
                        CONCAT(
                            INITCAP(TRIM(m.first_name)),
                            CASE
                                WHEN NULLIF(TRIM(m.last_name), '') IS NOT NULL
                                THEN ' ' || UPPER(LEFT(TRIM(m.last_name), 1))
                                ELSE ''
                            END
                        )
                    ),
                    ''
                ),
                m.display_name
            )::text AS manager_name,
            COALESCE(t.team_name, 'TBD')::text AS team_name,
            mr.actual_fpts::real AS actual_fpts,
            mr.proj_fpts::real AS proj_fpts
        FROM vffl.matchup_rosters mr
        JOIN completed_matchups cm
            ON cm.matchup_id = mr.matchup_id
        JOIN leagues_dedup l
            ON l.league_id = cm.league_id
        JOIN vffl.players p
            ON p.id = mr.player_id
        LEFT JOIN vffl.managers m
            ON m.id = mr.manager_id
        LEFT JOIN teams_dedup t
            ON t.season_year = cm.season_year
            AND t.league_id = cm.league_id
            AND t.manager_id = mr.manager_id
        WHERE
            mr.slot_position NOT IN ('BE', 'Bench', 'IR', '20', '21')
            AND mr.actual_fpts IS NOT NULL
    ),
    scoped_players AS (
        -- VFFL scope: deduplicate same NFL player started in both Red and Black in the same week
        SELECT
            'VFFL'::text AS scope,
            sr.season_year,
            sr.week,
            STRING_AGG(DISTINCT sr.league_name, ' & ' ORDER BY sr.league_name)::text AS league_name,
            sr.player_id,
            sr.player_name,
            sr.player_position,
            MIN(sr.manager_id) AS manager_id,
            STRING_AGG(DISTINCT sr.manager_name, ' / ' ORDER BY sr.manager_name)::text AS manager_name,
            STRING_AGG(DISTINCT sr.team_name, ' / ' ORDER BY sr.team_name)::text AS team_name,
            MAX(sr.actual_fpts)::real AS actual_fpts,
            MAX(sr.proj_fpts)::real AS proj_fpts
        FROM starter_rows sr
        GROUP BY
            sr.season_year,
            sr.week,
            sr.player_id,
            sr.player_name,
            sr.player_position
        UNION ALL
        -- RED scope
        SELECT
            'RED'::text AS scope,
            sr.season_year,
            sr.week,
            sr.league_name,
            sr.player_id,
            sr.player_name,
            sr.player_position,
            sr.manager_id,
            sr.manager_name,
            sr.team_name,
            sr.actual_fpts,
            sr.proj_fpts
        FROM starter_rows sr
        WHERE sr.league_id = 1368762211
        UNION ALL
        -- BLACK scope
        SELECT
            'BLACK'::text AS scope,
            sr.season_year,
            sr.week,
            sr.league_name,
            sr.player_id,
            sr.player_name,
            sr.player_position,
            sr.manager_id,
            sr.manager_name,
            sr.team_name,
            sr.actual_fpts,
            sr.proj_fpts
        FROM starter_rows sr
        WHERE sr.league_id = 958108829
    ),
    bucketed_players AS (
        SELECT
            sp.scope,
            sp.season_year,
            sp.week,
            sp.league_name,
            'ALL'::text AS position_bucket,
            sp.player_id,
            sp.player_name,
            sp.player_position,
            sp.manager_id,
            sp.manager_name,
            sp.team_name,
            sp.actual_fpts,
            sp.proj_fpts
        FROM scoped_players sp
        UNION ALL
        SELECT
            sp.scope,
            sp.season_year,
            sp.week,
            sp.league_name,
            sp.player_position::text AS position_bucket,
            sp.player_id,
            sp.player_name,
            sp.player_position,
            sp.manager_id,
            sp.manager_name,
            sp.team_name,
            sp.actual_fpts,
            sp.proj_fpts
        FROM scoped_players sp
        WHERE sp.player_position IN ('QB', 'RB', 'WR', 'TE', 'D/ST', 'K')
    ),
    ranked_goats AS (
        SELECT
            bp.*,
            RANK() OVER (
                PARTITION BY bp.scope, bp.season_year, bp.week, bp.position_bucket
                ORDER BY bp.actual_fpts DESC
            ) AS rk
        FROM bucketed_players bp
    )
SELECT
    rg.scope,
    rg.season_year,
    rg.week,
    rg.league_name,
    rg.position_bucket,
    rg.player_id,
    rg.player_name,
    rg.player_position,
    rg.manager_id,
    rg.manager_name,
    rg.team_name,
    rg.actual_fpts,
    rg.proj_fpts
FROM ranked_goats rg
WHERE rg.rk = 1;

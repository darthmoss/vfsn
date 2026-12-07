CREATE OR REPLACE VIEW vffl.vw_defense_analysis AS
WITH
    pivoted AS (
        SELECT
            pa.season_year,
            pa.nfl_id,
            n.abbrev AS nfl_abbrev,
            n.name AS nfl_name,
            COUNT(DISTINCT pa.week)::integer AS games_played,

            -- Weekly Average PVO per position (unrounded for accurate pvo_total sum)
            COALESCE(AVG(pa.pvo) FILTER (WHERE pa.pos = 'QB'), 0.0) AS raw_pvo_qb,
            COALESCE(AVG(pa.pvo) FILTER (WHERE pa.pos = 'RB'), 0.0) AS raw_pvo_rb,
            COALESCE(AVG(pa.pvo) FILTER (WHERE pa.pos = 'WR'), 0.0) AS raw_pvo_wr,
            COALESCE(AVG(pa.pvo) FILTER (WHERE pa.pos = 'TE'), 0.0) AS raw_pvo_te,
            COALESCE(AVG(pa.pvo) FILTER (WHERE pa.pos = 'K'), 0.0) AS raw_pvo_k,
            COALESCE(AVG(pa.pvo) FILTER (WHERE pa.pos = 'D/ST'), 0.0) AS raw_pvo_dst,

            -- Cumulative Season FPTS per position
            COALESCE(SUM(pa.fpts) FILTER (WHERE pa.pos = 'QB'), 0.0) AS raw_fpts_total_qb,
            COALESCE(SUM(pa.fpts) FILTER (WHERE pa.pos = 'RB'), 0.0) AS raw_fpts_total_rb,
            COALESCE(SUM(pa.fpts) FILTER (WHERE pa.pos = 'WR'), 0.0) AS raw_fpts_total_wr,
            COALESCE(SUM(pa.fpts) FILTER (WHERE pa.pos = 'TE'), 0.0) AS raw_fpts_total_te,
            COALESCE(SUM(pa.fpts) FILTER (WHERE pa.pos = 'K'), 0.0) AS raw_fpts_total_k,
            COALESCE(SUM(pa.fpts) FILTER (WHERE pa.pos = 'D/ST'), 0.0) AS raw_fpts_total_dst,

            -- Weekly Average FPTS per position
            COALESCE(AVG(pa.fpts) FILTER (WHERE pa.pos = 'QB'), 0.0) AS raw_fpts_avg_qb,
            COALESCE(AVG(pa.fpts) FILTER (WHERE pa.pos = 'RB'), 0.0) AS raw_fpts_avg_rb,
            COALESCE(AVG(pa.fpts) FILTER (WHERE pa.pos = 'WR'), 0.0) AS raw_fpts_avg_wr,
            COALESCE(AVG(pa.fpts) FILTER (WHERE pa.pos = 'TE'), 0.0) AS raw_fpts_avg_te,
            COALESCE(AVG(pa.fpts) FILTER (WHERE pa.pos = 'K'), 0.0) AS raw_fpts_avg_k,
            COALESCE(AVG(pa.fpts) FILTER (WHERE pa.pos = 'D/ST'), 0.0) AS raw_fpts_avg_dst
        FROM
            vffl.points_against pa
            JOIN vffl.nfl n ON pa.nfl_id = n.id
        WHERE
            pa.pos IN ('QB', 'RB', 'WR', 'TE', 'K', 'D/ST')
        GROUP BY
            pa.season_year,
            pa.nfl_id,
            n.abbrev,
            n.name
    )
SELECT
    p.season_year,
    p.nfl_id,
    p.nfl_abbrev,
    p.nfl_name,
    p.games_played,

    -- Vs Avg (Weekly Average PVO; pvo_total = sum of 6 positional weekly average PVOs)
    ROUND((p.raw_pvo_qb + p.raw_pvo_rb + p.raw_pvo_wr + p.raw_pvo_te + p.raw_pvo_k + p.raw_pvo_dst)::numeric, 2)::real AS pvo_total,
    ROUND(p.raw_pvo_qb::numeric, 2)::real AS pvo_qb,
    ROUND(p.raw_pvo_rb::numeric, 2)::real AS pvo_rb,
    ROUND(p.raw_pvo_wr::numeric, 2)::real AS pvo_wr,
    ROUND(p.raw_pvo_te::numeric, 2)::real AS pvo_te,
    ROUND(p.raw_pvo_k::numeric, 2)::real AS pvo_k,
    ROUND(p.raw_pvo_dst::numeric, 2)::real AS pvo_dst,

    -- Points Total (Cumulative Season FPTS)
    ROUND((p.raw_fpts_total_qb + p.raw_fpts_total_rb + p.raw_fpts_total_wr + p.raw_fpts_total_te + p.raw_fpts_total_k + p.raw_fpts_total_dst)::numeric, 2)::real AS fpts_total,
    ROUND(p.raw_fpts_total_qb::numeric, 2)::real AS fpts_total_qb,
    ROUND(p.raw_fpts_total_rb::numeric, 2)::real AS fpts_total_rb,
    ROUND(p.raw_fpts_total_wr::numeric, 2)::real AS fpts_total_wr,
    ROUND(p.raw_fpts_total_te::numeric, 2)::real AS fpts_total_te,
    ROUND(p.raw_fpts_total_k::numeric, 2)::real AS fpts_total_k,
    ROUND(p.raw_fpts_total_dst::numeric, 2)::real AS fpts_total_dst,

    -- Points Avg (Weekly Average FPTS; fpts_avg_total = sum of 6 positional weekly average FPTS)
    ROUND((p.raw_fpts_avg_qb + p.raw_fpts_avg_rb + p.raw_fpts_avg_wr + p.raw_fpts_avg_te + p.raw_fpts_avg_k + p.raw_fpts_avg_dst)::numeric, 2)::real AS fpts_avg_total,
    ROUND(p.raw_fpts_avg_qb::numeric, 2)::real AS fpts_avg_qb,
    ROUND(p.raw_fpts_avg_rb::numeric, 2)::real AS fpts_avg_rb,
    ROUND(p.raw_fpts_avg_wr::numeric, 2)::real AS fpts_avg_wr,
    ROUND(p.raw_fpts_avg_te::numeric, 2)::real AS fpts_avg_te,
    ROUND(p.raw_fpts_avg_k::numeric, 2)::real AS fpts_avg_k,
    ROUND(p.raw_fpts_avg_dst::numeric, 2)::real AS fpts_avg_dst
FROM
    pivoted p;

-- Approved index on vffl.player_stats (applied 2026-12-06 via CREATE INDEX CONCURRENTLY; non-blocking).
-- Effect (EXPLAIN ANALYZE, warm):
--   * Season-filtered reads (Player Analysis rankings: vw_player_stats WHERE season_year = X AND position = Y):
--     ~54 ms -> ~42 ms (Bitmap Index Scan on season_year instead of Seq Scan).
--   * Player-filtered reads of vw_player_stats (Player Analysis stats bundle): ~1080 ms -> ~870-965 ms only.
--     The index removes the external-merge sort before the pivot GROUP BY, but the view still pivots
--     every player_stats row because player_id cannot be pushed below the view's share windows
--     (PARTITION BY season_year, week, nfl_id). See report for the materialized-view / restructure options.
CREATE INDEX CONCURRENTLY IF NOT EXISTS player_stats_season_week_player_idx
    ON vffl.player_stats (season_year, week, player_id);

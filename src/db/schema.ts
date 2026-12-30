import { pgSchema, serial, integer, varchar, boolean, text, real, timestamp, pgView, jsonb } from "drizzle-orm/pg-core"; 

// -----------------------------------------------------------------------------
// 1. VFFL: Victra Fantasy Football League
// -----------------------------------------------------------------------------
export const vffl = pgSchema("vffl");

// League Settings & Current Week Reference Table
export const vfflLeagues = vffl.table("leagues", {
  id: serial("id").primaryKey(),
  leagueId: integer("league_id").notNull(),
  seasonYear: integer("season_year").notNull(),
  name: varchar("name", { length: 255 }).notNull(),
  teamCount: integer("team_count"),
  currentWeek: integer("current_week").notNull(),
  regSeasonCount: integer("reg_season_count"),
  scoringType: varchar("scoring_type", { length: 50 }),
});

// Draft Picks Reference Table
export const vfflDraft = vffl.table("draft", {
  id: serial("id").primaryKey(),
  seasonYear: integer("season_year").notNull(),
  leagueId: integer("league_id").notNull(),
  overallPick: integer("overall_pick").notNull(),
  roundNum: integer("round_num").notNull(),
  roundPick: integer("round_pick").notNull(),
  managerId: integer("manager_id").references(() => vfflManagers.id),
  nflId: integer("nfl_id"),
  playerId: integer("player_id").notNull(),
  pos: varchar("pos", { length: 10 })
});

// League Managers Reference Table
export const vfflManagers = vffl.table("managers", {
  id: serial("id").primaryKey(),
  espnOwnerId: varchar("espn_owner_id", { length: 255 }),
  firstName: varchar("first_name", { length: 255 }),
  lastName: varchar("last_name", { length: 255 }),
  displayName: varchar("display_name", { length: 255 }),
  primaryOwner: boolean("primary_owner").default(true),
  active: boolean("active").default(true),
});

// League Teams Reference Table
export const vfflTeams = vffl.table("teams", {
  id: serial("id").primaryKey(),
  seasonYear: integer("season_year").notNull(),
  leagueId: integer("league_id").notNull(),
  espnTeamId: integer("espn_team_id").notNull(),
  managerId: integer("manager_id").references(() => vfflManagers.id),
  teamName: varchar("team_name", { length: 255 }).notNull(),
  teamAbbrev: varchar("team_abbrev", { length: 10 }),
  logoUrl: text("logo_url"),
});

// Draft Predraft Rankings Reference Table
export const vfflPredraft = vffl.table("predraft", {
  id: serial("id").primaryKey(),
  seasonYear: integer("season_year").notNull(),
  playerId: integer("player_id").notNull().references(() => vfflPlayers.id),
  overallRank: integer("overall_rank"),
  posRank: integer("pos_rank"),
  adp: real("adp"),
  projFpts: real("proj_fpts"),
});

// The Head-to-Head Matchup
export const vfflMatchups = vffl.table("matchups", {
  id: serial("id").primaryKey(),
  seasonYear: integer("season_year").notNull(),
  leagueId: integer("league_id").notNull(),
  week: integer("week").notNull(),
  matchupType: varchar("matchup_type", { length: 50 }),
  homeManagerId: integer("home_manager_id").references(() => vfflManagers.id),
  awayManagerId: integer("away_manager_id").references(() => vfflManagers.id),
  homeScore: real("home_score"),
  awayScore: real("away_score"),
  homeProjected: real("home_projected"),
  awayProjected: real("away_projected"),
});

// The Player Roster / Lineups
export const vfflMatchupRosters = vffl.table("matchup_rosters", {
  id: serial("id").primaryKey(),
  matchupId: integer("matchup_id").notNull().references(() => vfflMatchups.id, { onDelete: "cascade" }),
  managerId: integer("manager_id").notNull().references(() => vfflManagers.id),
  playerId: integer("player_id").notNull().references(() => vfflPlayers.id),
  slotPosition: varchar("slot_position", { length: 10 }).notNull(),
  projFpts: real("proj_fpts"),
  actualFpts: real("actual_fpts"),
});

// Players Reference Table
export const vfflPlayers = vffl.table("players", {
  id: integer("id").primaryKey(),
  name: varchar("name", { length: 255 }).notNull(),
  position: varchar("position", { length: 10 }).notNull(),
  nflId: integer("nfl_id").references(() => vfflNfl.id),
});

// The Granular Stat ID Breakdown
export const vfflMatchupPlayerStats = vffl.table("matchup_player_stats", {
  id: serial("id").primaryKey(),
  rosterId: integer("roster_id").notNull().references(() => vfflMatchupRosters.id, { onDelete: "cascade" }),
  statId: varchar("stat_id", { length: 50 }).notNull(),
  statValue: real("stat_value"),
  statPoints: real("stat_points"),
});

// NFL Teams Reference Table
export const vfflNfl = vffl.table("nfl", {
  id: integer("id").primaryKey(),
  abbrev: varchar("abbrev", { length: 10 }).notNull(),
  location: varchar("location", { length: 255 }),
  name: varchar("name", { length: 255 }),
});

// The Stat ID Reference Table
export const vfflStats = vffl.table("stats", {
  statId: varchar("stat_id", { length: 50 }).primaryKey(),
  description: varchar("description", { length: 255 }).notNull(),
  abbrev: varchar("abbrev", { length: 20 }).notNull(),
  catg: varchar("catg", { length: 50 }).notNull(),
  isDisplayed: boolean("is_displayed").default(true),
});

// H2H Standings View
export const vfflVwStandings = vffl.view("vw_standings", {
  seasonYear: integer("season_year"),
  leagueId: integer("league_id"),
  week: integer("week"),
  standing: integer("standing"),
  managerId: integer("manager_id"),
  wins: integer("wins"),
  losses: integer("losses"),
  ties: integer("ties"),
  winPct: real("win_pct"),
  pointsFor: real("points_for"),
  pointsAgainst: real("points_against"),
  diff: real("diff"),
  avgDiff: real("avg_diff"),
  standingDiff: integer("standing_diff"),
  leagueName: varchar("league_name", { length: 255 }),
  managerName: text("manager_name"),
  teamName: varchar("team_name", { length: 255 }),
  streak: text("streak"),
  seed: integer("seed"),
  clinch: text("clinch"),
  magicNumber: integer("magic_number"),
}).existing();

export const vfflStandings = vfflVwStandings;

// The Division Power Rankings View
export const vfflVwDivPowerRankings = vffl.view("vw_div_power_rankings", {
  seasonYear: integer("season_year"),
  leagueId: integer("league_id"),
  week: integer("week"),
  managerId: integer("manager_id"),
  
  // Weekly Metrics
  wkApWins: integer("wk_ap_wins"),
  wkApLosses: integer("wk_ap_losses"),
  wkApTies: integer("wk_ap_ties"),
  wkApWinPct: real("wk_ap_win_pct"),
  wkActFpts: real("wk_act_fpts"),
  wkOptFpts: real("wk_opt_fpts"),
  wkEffPct: real("wk_eff_pct"),
  wkPerfVar: real("wk_perf_var"),
  wkApZ: real("wk_ap_z"),
  wkActZ: real("wk_act_z"),
  wkOptZ: real("wk_opt_z"),
  wkEffZ: real("wk_eff_z"),
  wkPerfZ: real("wk_perf_z"),
  wkPowerScore: real("wk_power_score"),
  wkPowerRank: integer("wk_power_rank"),
  wkRankDiff: integer("wk_rank_diff"),

  // Season-to-Date (STD) Metrics
  stdApWins: integer("std_ap_wins"),
  stdApLosses: integer("std_ap_losses"),
  stdApTies: integer("std_ap_ties"),
  stdApWinPct: real("std_ap_win_pct"),
  stdActFpts: real("std_act_fpts"),
  stdOptFpts: real("std_opt_fpts"),
  stdEffPct: real("std_eff_pct"),
  stdPerfVar: real("std_perf_var"),
  stdApZ: real("std_ap_z"),
  stdActZ: real("std_act_z"),
  stdOptZ: real("std_opt_z"),
  stdEffZ: real("std_eff_z"),
  stdPerfZ: real("std_perf_z"),
  stdPowerScore: real("std_power_score"),
  stdPowerRank: integer("std_power_rank"),
  stdRankDiff: integer("std_rank_diff"),

  // UI Display Columns
  leagueName: varchar("league_name", { length: 255 }),
  managerName: text("manager_name"),
  teamName: varchar("team_name", { length: 255 }),
  standing: integer("standing"),
}).existing();

export const vfflDivisionPowerRankings = vfflVwDivPowerRankings;

// The Overall Power Rankings View
export const vfflVwOverallPowerRankings = vffl.view("vw_overall_power_rankings", {
  seasonYear: integer("season_year"),
  leagueId: integer("league_id"), 
  week: integer("week"),
  managerId: integer("manager_id"),
  
  // Weekly Metrics
  wkApWins: integer("wk_ap_wins"),
  wkApLosses: integer("wk_ap_losses"),
  wkApTies: integer("wk_ap_ties"),
  wkApWinPct: real("wk_ap_win_pct"),
  wkActFpts: real("wk_act_fpts"),
  wkOptFpts: real("wk_opt_fpts"),
  wkEffPct: real("wk_eff_pct"),
  wkPerfVar: real("wk_perf_var"),
  wkApZ: real("wk_ap_z"),
  wkActZ: real("wk_act_z"),
  wkOptZ: real("wk_opt_z"),
  wkEffZ: real("wk_eff_z"),
  wkPerfZ: real("wk_perf_z"),
  wkPowerScore: real("wk_power_score"),
  wkPowerRank: integer("wk_power_rank"),
  wkRankDiff: integer("wk_rank_diff"),

  // Season-to-Date (STD) Metrics
  stdApWins: integer("std_ap_wins"),
  stdApLosses: integer("std_ap_losses"),
  stdApTies: integer("std_ap_ties"),
  stdApWinPct: real("std_ap_win_pct"),
  stdActFpts: real("std_act_fpts"),
  stdOptFpts: real("std_opt_fpts"),
  stdEffPct: real("std_eff_pct"),
  stdPerfVar: real("std_perf_var"),
  stdApZ: real("std_ap_z"),
  stdActZ: real("std_act_z"),
  stdOptZ: real("std_opt_z"),
  stdEffZ: real("std_eff_z"),
  stdPerfZ: real("std_perf_z"),
  stdPowerScore: real("std_power_score"),
  stdPowerRank: integer("std_power_rank"),
  stdRankDiff: integer("std_rank_diff"),

  // UI Display Columns
  leagueName: varchar("league_name", { length: 255 }),
  managerName: text("manager_name"),
  teamName: varchar("team_name", { length: 255 }),
  standing: integer("standing"),
}).existing();

export const vfflOverallPowerRankings = vfflVwOverallPowerRankings;

// The Transactions Table
export const vfflTransactions = vffl.table("transactions", {
  id: serial("id").primaryKey(),
  groupId: varchar("group_id", { length: 255 }).notNull(),
  seasonYear: integer("season_year").notNull(),
  leagueId: integer("league_id").notNull(),
  week: integer("week").notNull(),
  date: timestamp("date").notNull(),
  managerId: integer("manager_id").notNull().references(() => vfflManagers.id),
  actionType: varchar("action_type", { length: 50 }).notNull(),
  playerId: integer("player_id").notNull().references(() => vfflPlayers.id),
  bidAmount: integer("bid_amount").default(0),
});

// Weekly Strength of Schedule (SOS) Table
export const vfflSos = vffl.table("sos", {
  id: serial("id").primaryKey(),
  seasonYear: integer("season_year").notNull(),
  leagueId: integer("league_id").notNull(),
  week: integer("week").notNull(),
  managerId: integer("manager_id").notNull().references(() => vfflManagers.id),
  remainingGames: integer("remaining_games").notNull(),
  oppAvgWinPct: real("opp_avg_win_pct"),
  oppAvgPf: real("opp_avg_pf"),
  sosRank: integer("sos_rank"),
});

// The Finances Table
export const vfflFinances = vffl.table("finances", {
  id: serial("id").primaryKey(),
  leagueId: integer("league_id").notNull(),
  seasonYear: integer("season_year").notNull(),
  managerId: integer("manager_id").notNull().references(() => vfflManagers.id),
  entryFee: real("entry_fee").default(0),
  collected: real("collected").default(0),
  leaguePayout: real("league_payout").default(0),
  propsPayout: real("props_payout").default(0),
});

// The Player Stats Table
export const vfflPlayerStats = vffl.table("player_stats", {
  id: serial("id").primaryKey(),
  seasonYear: integer("season_year").notNull(),
  week: integer("week").notNull(),
  playerId: integer("player_id").notNull().references(() => vfflPlayers.id),
  opponentId: integer("opponent_id").references(() => vfflNfl.id),
  statId: varchar("stat_id", { length: 50 }).notNull(),
  statValue: real("stat_value"),
  statPoints: real("stat_points"),
});

// The Pivoted Weekly Player Stats View (Who Should I Start / Player Comparison)
export const vfflVwPlayerStats = vffl.view("vw_player_stats", {
  seasonYear: integer("season_year"),
  week: integer("week"),
  playerId: integer("player_id"),
  playerName: varchar("player_name", { length: 255 }),
  position: varchar("position", { length: 10 }),
  nflId: integer("nfl_id"),
  nflAbbrev: varchar("nfl_abbrev", { length: 10 }),
  nflLocation: varchar("nfl_location", { length: 255 }),
  nflName: varchar("nfl_name", { length: 255 }),
  opponentId: integer("opponent_id"),
  opponentAbbrev: varchar("opponent_abbrev", { length: 10 }),

  // All Positions
  actualFpts: real("actual_fpts"),

  // QB & Rushing
  passCmp: real("pass_cmp"),
  passAtt: real("pass_att"),
  cmpPct: real("cmp_pct"),
  passYds: real("pass_yds"),
  avgPassYds: real("avg_pass_yds"),
  passTd: real("pass_td"),
  rushAtt: real("rush_att"),
  rushYds: real("rush_yds"),
  avgRushYds: real("avg_rush_yds"),
  rushTd: real("rush_td"),

  // RB / WR / TE
  rushShare: real("rush_share"),
  rec: real("rec"),
  targets: real("targets"),
  targetShare: real("target_share"),
  recYds: real("rec_yds"),
  avgRecYds: real("avg_rec_yds"),
  recTd: real("rec_td"),

  // K
  fgAtt: real("fg_att"),
  fgMade: real("fg_made"),
  fgYdsMade: real("fg_yds_made"),
  patMade: real("pat_made"),

  // D/ST
  ptsAgainst: real("pts_against"),
  ydsAllowed: real("yds_allowed"),
  fumblesForced: real("fumbles_forced"),
  defInt: real("def_int"),
  defSacks: real("def_sacks"),
  defTd: real("def_td"),

  // Paired Stat Points (*_pts)
  passCmpPts: real("pass_cmp_pts"),
  passYdsPts: real("pass_yds_pts"),
  passTdPts: real("pass_td_pts"),
  rushAttPts: real("rush_att_pts"),
  rushYdsPts: real("rush_yds_pts"),
  rushTdPts: real("rush_td_pts"),
  recPts: real("rec_pts"),
  recYdsPts: real("rec_yds_pts"),
  recTdPts: real("rec_td_pts"),
  fgAttPts: real("fg_att_pts"),
  fgMadePts: real("fg_made_pts"),
  fgYdsMadePts: real("fg_yds_made_pts"),
  patMadePts: real("pat_made_pts"),
  ptsAgainstPts: real("pts_against_pts"),
  ydsAllowedPts: real("yds_allowed_pts"),
  fumblesForcedPts: real("fumbles_forced_pts"),
  defIntPts: real("def_int_pts"),
  defSacksPts: real("def_sacks_pts"),
  defTdPts: real("def_td_pts"),

  // Appended Columns
  dropRate: real("drop_rate"), // catch-rate proxy: 1 - rec / NULLIF(targets, 0)
}).existing();

// Division All-Play Matchups (10-Team)
export const vfflDivAllPlayMatchups = vffl.view("div_all_play_matchups", {
  seasonYear: integer("season_year"),
  leagueId: integer("league_id"),
  leagueName: varchar("league_name", { length: 50 }),
  week: integer("week"),
  
  homeMgrId: integer("home_mgr_id"),
  homeManager: text("home_manager"),
  homeTeam: text("home_team"),
  
  awayMgrId: integer("away_mgr_id"),
  awayManager: text("away_manager"),
  awayTeam: text("away_team"),
  
  homeFpts: real("home_fpts"),
  awayFpts: real("away_fpts"),
  diff: real("diff"),
}).existing();

// Overall All-Play Matchups (20-Team)
export const vfflOverallAllPlayMatchups = vffl.view("overall_all_play_matchups", {
  seasonYear: integer("season_year"),
  week: integer("week"),
  
  homeLeagueId: integer("home_league_id"),
  homeLeagueName: varchar("home_league_name", { length: 50 }),
  homeMgrId: integer("home_mgr_id"),
  homeManager: text("home_manager"),
  homeTeam: text("home_team"),
  
  awayLeagueId: integer("away_league_id"),
  awayLeagueName: varchar("away_league_name", { length: 50 }),
  awayMgrId: integer("away_mgr_id"),
  awayManager: text("away_manager"),
  awayTeam: text("away_team"),
  
  homeFpts: real("home_fpts"),
  awayFpts: real("away_fpts"),
  diff: real("diff"),
}).existing();

// Division All-Play Standings
export const vfflVwDivAllPlayStandings = vffl.view("vw_div_all_play_standings", {
  seasonYear: integer("season_year"),
  leagueId: integer("league_id"),
  week: integer("week"),
  standing: integer("standing"),
  managerId: integer("manager_id"),
  wins: integer("wins"),
  losses: integer("losses"),
  ties: integer("ties"),
  winPct: real("win_pct"),
  pointsFor: real("points_for"),
  pointsAgainst: real("points_against"),
  diff: real("diff"),
  avgDiff: real("avg_diff"),
  standingDiff: integer("standing_diff"),
  leagueName: varchar("league_name", { length: 255 }),
  managerName: text("manager_name"),
  teamName: varchar("team_name", { length: 255 }),
  avgPointsFor: real("avg_points_for"),
  avgPointsAgainst: real("avg_points_against"),
}).existing();

export const vfflDivAllPlayStandings = vfflVwDivAllPlayStandings;

// Overall All-Play Standings
export const vfflVwOverallAllPlayStandings = vffl.view("vw_overall_all_play_standings", {
  seasonYear: integer("season_year"),
  leagueId: integer("league_id"),
  week: integer("week"),
  standing: integer("standing"),
  managerId: integer("manager_id"),
  wins: integer("wins"),
  losses: integer("losses"),
  ties: integer("ties"),
  winPct: real("win_pct"),
  pointsFor: real("points_for"),
  pointsAgainst: real("points_against"),
  diff: real("diff"),
  avgDiff: real("avg_diff"),
  standingDiff: integer("standing_diff"),
  leagueName: varchar("league_name", { length: 255 }),
  managerName: text("manager_name"),
  teamName: varchar("team_name", { length: 255 }),
  avgPointsFor: real("avg_points_for"),
  avgPointsAgainst: real("avg_points_against"),
}).existing();

export const vfflOverallAllPlayStandings = vfflVwOverallAllPlayStandings;

// The Points Against View
export const vfflPointsAgainst = vffl.view("points_against", {
  seasonYear: integer("season_year"),
  week: integer("week"),
  nflId: integer("nfl_id"),
  pos: varchar("pos", { length: 10 }),
  fpts: real("fpts"),
  pvo: real("pvo"),
}).existing();

// The Baseline Standings Table
export const vfflBaselineStandings = vffl.table("baseline_standings", {
  id: serial("id").primaryKey(),
  seasonYear: integer("season_year").notNull(),
  leagueId: integer("league_id").notNull(),
  managerId: integer("manager_id").notNull().references(() => vfflManagers.id),
  standing: integer("standing").notNull(), // ESPN's draft_projected_rank
});

// Matchup Hype View
export const vfflVwMatchupHype = vffl.view("vw_matchup_hype", {
  matchupId: integer("matchup_id"),
  seasonYear: integer("season_year"),
  week: integer("week"),
  leagueName: varchar("league_name", { length: 50 }),
  
  homeMgr: text("home_mgr"),
  homeTeam: text("home_team"),
  homeLogoUrl: text("home_logo_url"),
  homeStanding: integer("home_standing"),
  homeRecord: text("home_record"),
  homeScore: real("home_score"),
  homeProjected: real("home_projected"),
  
  awayMgr: text("away_mgr"),
  awayTeam: text("away_team"),
  awayLogoUrl: text("away_logo_url"),
  awayStanding: integer("away_standing"),
  awayRecord: text("away_record"),
  awayScore: real("away_score"),
  awayProjected: real("away_projected"),
  
  homeWins: integer("home_wins"),
  homeLosses: integer("home_losses"),
  h2hLeader: text("h2h_leader"),
  lastMeetWeek: text("last_meet_week"),
  lastMeetWinner: text("last_meet_winner"),
  lastMeetScore: text("last_meet_score"),
  
  apHomeWins: integer("ap_home_wins"),
  apHomeLosses: integer("ap_home_losses"),
  apLeader: text("ap_leader"),
  
  currentStreak: integer("current_streak"),
  currentStreakTeam: text("current_streak_team"),
  
  highScoreWeek: text("high_score_week"),
  highScore: text("high_score"),
  highScoreTeam: text("high_score_team"),
  
  closeScoreWeek: text("close_score_week"),
  closeScore: text("close_score"),
  closeScoreTeam: text("close_score_team"),
  matchupRank: integer("matchup_rank"),
  matchupTitle: text("matchup_title"),
}).existing();

// This Week in History View
export const vfflVwThisWeekInHistory = vffl.view("vw_this_week_in_history", {
  leagueName: varchar("league_name", { length: 255 }),
  seasonYear: integer("season_year"),
  week: integer("week"),
  highlight: text("highlight"),
  highlightYear: integer("highlight_year"),
  highlightWeek: integer("highlight_week"),
  homeTeam: text("home_team"),
  awayTeam: text("away_team"),
  homeFpts: real("home_fpts"),
  homeProjected: real("home_projected"),
  awayFpts: real("away_fpts"),
  awayProjected: real("away_projected"),
  totalFpts: real("total_fpts"),
  victoryMargin: real("victory_margin"),
  projectionMargin: real("projection_margin"),
}).existing();

// The Weekly Props View
export const vfflVwWeeklyProps = vffl.view("vw_weekly_props", {
  seasonYear: integer("season_year"),
  week: integer("week"),
  leagueName: varchar("league_name", { length: 255 }),
  managerName: text("manager_name"),
  teamName: varchar("team_name", { length: 255 }),
  playerName: varchar("player_name", { length: 255 }),
  award: varchar("award", { length: 255 }),
  definition: varchar("definition", { length: 255 }),
  value: real("value"),
  supplemental: varchar("supplemental", { length: 255 }),
}).existing();

// Scoped Weekly Props View (VFFL 20-Team, Red Division, Black Division)
export const vfflVwWeeklyPropsScoped = vffl.view("vw_weekly_props_scoped", {
  scope: text("scope"),
  seasonYear: integer("season_year"),
  week: integer("week"),
  leagueId: integer("league_id"),
  leagueName: varchar("league_name", { length: 255 }),
  award: text("award"),
  definition: text("definition"),
  managerId: integer("manager_id"),
  managerName: text("manager_name"),
  teamName: varchar("team_name", { length: 255 }),
  playerId: integer("player_id"),
  playerName: varchar("player_name", { length: 255 }),
  playerPosition: varchar("player_position", { length: 10 }),
  value: real("value"),
  supplemental: text("supplemental"),
  isPerfectOpt: boolean("is_perfect_opt"),
}).existing();

// Positional Weekly GOAT View (VFFL, Red, Black × ALL/QB/RB/WR/TE/D/ST/K)
export const vfflVwWeeklyGoatByPosition = vffl.view("vw_weekly_goat_by_position", {
  scope: text("scope"),
  seasonYear: integer("season_year"),
  week: integer("week"),
  leagueName: text("league_name"),
  positionBucket: text("position_bucket"),
  playerId: integer("player_id"),
  playerName: varchar("player_name", { length: 255 }),
  playerPosition: varchar("player_position", { length: 10 }),
  managerId: integer("manager_id"),
  managerName: text("manager_name"),
  teamName: text("team_name"),
  actualFpts: real("actual_fpts"),
  projFpts: real("proj_fpts"),
}).existing();

// The Transactions View
export const vfflVwTransactions = vffl.view("vw_transactions", {
  groupId: varchar("group_id", { length: 255 }),
  leagueId: integer("league_id"),
  leagueName: varchar("league_name", { length: 255 }),
  seasonYear: integer("season_year"),
  week: integer("week"),
  date: timestamp("date"),
  managerId: integer("manager_id"),
  managerName: text("manager_name"),
  teamName: varchar("team_name", { length: 255 }),
  bidAmount: integer("bid_amount"),
  playersAdded: text("players_added"),
  playersAddedPos: text("players_added_pos"),
  playersAddedNfl: text("players_added_nfl"),
  playersDropped: text("players_dropped"),
  playersDroppedPos: text("players_dropped_pos"),
  playersDroppedNfl: text("players_dropped_nfl"),
  playersTraded: text("players_traded"),
  transactionType: text("transaction_type"),
}).existing();

// The Weekly Player Status Table
export const vfflWeeklyPlayerStatus = vffl.table("weekly_player_status", {
  id: serial("id").primaryKey(),
  seasonYear: integer("season_year").notNull(),
  week: integer("week").notNull(),
  playerId: integer("player_id").notNull().references(() => vfflPlayers.id),
  injuryStatus: varchar("injury_status", { length: 20 }).notNull(),
  isInjured: boolean("is_injured").notNull(),
});

// The Weekly Injury Report View
export const vfflVwInjuryReport = vffl.view("vw_injury_report", {
  seasonYear: integer("season_year").notNull(),
  week: integer("week").notNull(),
  playerId: integer("player_id").notNull(),
  playerName: varchar("player_name", { length: 255 }).notNull(),
  position: varchar("position", { length: 10 }).notNull(),
  nflTeam: varchar("nfl_team", { length: 10 }),
  injuryStatus: varchar("injury_status", { length: 20 }).notNull(),
}).existing();

// The H2H Matchups View
export const vfflVwMatchups = vffl.view("vw_matchups", {
  matchupId: integer("matchup_id"),
  leagueName: varchar("league_name", { length: 50 }),
  seasonYear: integer("season_year"),
  week: integer("week"),
  matchupType: varchar("matchup_type", { length: 50 }),
  
  homeMgr: text("home_mgr"),
  homeTeam: text("home_team"),
  homeStanding: integer("home_standing"),
  homeProjected: real("home_projected"),
  homeScore: real("home_score"),
  
  awayMgr: text("away_mgr"),
  awayTeam: text("away_team"),
  awayStanding: integer("away_standing"),
  awayProjected: real("away_projected"),
  awayScore: real("away_score"),
  mqi: real("mqi"),
  matchupRank: integer("matchup_rank"),
  matchupTitle: text("matchup_title"),
  diff: real("diff"),
  winLoss: text("win_loss"),
}).existing();

// The Matchup Rosters & Box Score Stats View
export const vfflVwMatchupRosters = vffl.view("vw_matchup_rosters", {
  matchupId: integer("matchup_id"),
  managerId: integer("manager_id"),
  slot: varchar("slot", { length: 10 }),
  playerName: varchar("player_name", { length: 255 }),
  nflTeam: varchar("nfl_team", { length: 10 }),
  position: varchar("position", { length: 10 }),
  projFpts: real("proj_fpts"),
  actualFpts: real("actual_fpts"),
  passPct: text("pass_pct"),
  passYds: real("pass_yds"),
  passTds: real("pass_tds"),
  rushYds: real("rush_yds"),
  rushTds: real("rush_tds"),
  recPct: text("rec_pct"),
  recYds: real("rec_yds"),
  recTds: real("rec_tds"),
  pa: real("pa"),
  ya: real("ya"),
  sacks: real("sacks"),
  ints: real("ints"),
  fg: text("fg"),
  fgYd: real("fg_yd"),
  pat: real("pat"),
  depth: text("depth"),
  diff: real("diff"),
}).existing();

// The Pre-Kickoff Matchup Quality Index (MQI) Ranking View
export const vfflVwMatchupRanking = vffl.view("vw_matchup_ranking", {
  matchupId: integer("matchup_id"),
  seasonYear: integer("season_year"),
  leagueId: integer("league_id"),
  leagueName: varchar("league_name", { length: 50 }),
  week: integer("week"),
  matchupType: varchar("matchup_type", { length: 50 }),

  homeMgr: text("home_mgr"),
  homeTeam: text("home_team"),
  homeStanding: integer("home_standing"),
  homeWinPct: real("home_win_pct"),
  homeProjected: real("home_projected"),

  awayMgr: text("away_mgr"),
  awayTeam: text("away_team"),
  awayStanding: integer("away_standing"),
  awayWinPct: real("away_win_pct"),
  awayProjected: real("away_projected"),

  projSpread: real("proj_spread"),
  combinedWinPct: real("combined_win_pct"),
  combinedProjected: real("combined_projected"),

  compZ: real("comp_z"),
  stakesZ: real("stakes_z"),
  shootoutZ: real("shootout_z"),
  mqi: real("mqi"),
  matchupRank: integer("matchup_rank"),
  compRank: integer("comp_rank"),
  stakesRank: integer("stakes_rank"),
  shootoutRank: integer("shootout_rank"),
}).existing();

// Weekly H2H Recaps JSONB Payload Types & Table
export interface WeeklyRecapMatchupJson {
  matchupId: number;
  matchupRank?: number | null;
  matchupTitle?: string | null;
  winningTeam: string;
  winningManager?: string;
  winningMgr?: string;
  winningScore: number;
  losingTeam: string;
  losingManager?: string;
  losingMgr?: string;
  losingScore: number;
  margin?: number;
  introParagraph: string;
  winnerParagraph: string;
  loserParagraph: string;
}

export interface WeeklyRecapDivisionJson {
  leagueName: string;
  matchups: WeeklyRecapMatchupJson[];
  weeklyPropsCommentary: string;
  standingsCommentary: string;
  playoffPictureCommentary?: string | null;
  playoffScenarioCommentary?: string | null;
  powerRankingsCommentary: string;
}

export interface WeeklyRecapJson {
  seasonYear: number;
  week: number;
  episodeTitle?: string | null;
  intro: string[] | string;
  redDivision: WeeklyRecapDivisionJson;
  blackDivision: WeeklyRecapDivisionJson;
  outro: string;
}

export const vfflWeeklyRecaps = vffl.table("weekly_recaps", {
  id: serial("id").primaryKey(),
  seasonYear: integer("season_year").notNull(),
  week: integer("week").notNull(),
  recapJson: jsonb("recap_json").$type<WeeklyRecapJson>().notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

// Weekly Podcast Episodes (audio files stored in Cloudflare R2)
export const vfflPodcasts = vffl.table("podcasts", {
  id: serial("id").primaryKey(),
  seasonYear: integer("season_year").notNull(),
  week: integer("week"),
  title: varchar("title", { length: 255 }).notNull(),
  url: text("url").notNull(),
  durationSeconds: integer("duration_seconds").notNull(),
  r2Key: text("r2_key").notNull().unique(),
  mimeType: varchar("mime_type", { length: 50 }).default("audio/mpeg").notNull(),
  episodeNumber: integer("episode_number"),
  publishedAt: timestamp("published_at").defaultNow().notNull(),
  episodeType: varchar("episode_type", { length: 50 }).default("weekly").notNull(),
});

// -----------------------------------------------------------------------------
// Manager Profiles Views
// -----------------------------------------------------------------------------

// 1. Game-Level, Season & Career Luck View
export const vfflVwManagerGameLuck = vffl.view("vw_manager_game_luck", {
  managerId: integer("manager_id"),
  managerName: text("manager_name"),
  seasonYear: integer("season_year"),
  leagueId: integer("league_id"),
  leagueName: varchar("league_name", { length: 255 }),
  week: integer("week"),
  teamName: varchar("team_name", { length: 255 }),
  opponentId: integer("opponent_id"),
  opponentName: text("opponent_name"),
  opponentTeamName: varchar("opponent_team_name", { length: 255 }),
  pointsFor: real("points_for"),
  pointsAgainst: real("points_against"),
  result: text("result"),
  wkApWins: integer("wk_ap_wins"),
  wkApLosses: integer("wk_ap_losses"),
  wkApTies: integer("wk_ap_ties"),
  wkApWinPct: real("wk_ap_win_pct"),
  wkDivRank: integer("wk_div_rank"),
  gameLuck: real("game_luck"),
  luckCategory: text("luck_category"),
  scope: text("scope"),
  deservedWins: integer("deserved_wins"),
  luckyWins: integer("lucky_wins"),
  tossUps: integer("toss_ups"),
  unluckyLosses: integer("unlucky_losses"),
  deservedLosses: integer("deserved_losses"),
}).existing();

// 2. Manager Season-by-Season History View
export const vfflVwManagerSeasonHistory = vffl.view("vw_manager_season_history", {
  // Identity
  managerId: integer("manager_id"),
  managerName: text("manager_name"),
  seasonYear: integer("season_year"),
  leagueId: integer("league_id"),
  leagueName: varchar("league_name", { length: 255 }),
  teamName: varchar("team_name", { length: 255 }),
  teamAbbrev: varchar("team_abbrev", { length: 10 }),
  logoUrl: text("logo_url"),

  // H2H
  h2hWins: integer("h2h_wins"),
  h2hLosses: integer("h2h_losses"),
  h2hTies: integer("h2h_ties"),
  h2hRecord: text("h2h_record"),
  h2hWinPct: real("h2h_win_pct"),
  pointsFor: real("points_for"),
  pointsAgainst: real("points_against"),
  avgPpg: real("avg_ppg"),

  // Division All-Play
  divApWins: integer("div_ap_wins"),
  divApLosses: integer("div_ap_losses"),
  divApTies: integer("div_ap_ties"),
  divApRecord: text("div_ap_record"),
  divApWinPct: real("div_ap_win_pct"),

  // Overall All-Play (NULL for single-league seasons)
  ovrApWins: integer("ovr_ap_wins"),
  ovrApLosses: integer("ovr_ap_losses"),
  ovrApTies: integer("ovr_ap_ties"),
  ovrApRecord: text("ovr_ap_record"),
  ovrApWinPct: real("ovr_ap_win_pct"),

  // Accolades & Playoffs
  madePlayoffs: boolean("made_playoffs"),
  isChampion: boolean("is_champion"),
  isRunnerUp: boolean("is_runner_up"),
  isPointsTitle: boolean("is_points_title"),
  playoffWins: integer("playoff_wins"),
  playoffLosses: integer("playoff_losses"),
  playoffRecord: text("playoff_record"),

  // Luck
  deservedWins: integer("deserved_wins"),
  luckyWins: integer("lucky_wins"),
  tossUps: integer("toss_ups"),
  unluckyLosses: integer("unlucky_losses"),
  deservedLosses: integer("deserved_losses"),
  seasonLuckScore: real("season_luck_score"),

  // Overall Power Ranking
  ovrPowerScore: real("ovr_power_score"),
  ovrPowerRank: integer("ovr_power_rank"),
}).existing();

// 3. Manager Career Summary & Trophy Case View
export const vfflVwManagerCareerSummary = vffl.view("vw_manager_career_summary", {
  // Identity
  managerId: integer("manager_id"),
  managerName: text("manager_name"),
  active: boolean("active"),
  totalSeasons: integer("total_seasons"),

  // Career H2H & Scoring
  h2hWins: integer("h2h_wins"),
  h2hLosses: integer("h2h_losses"),
  h2hTies: integer("h2h_ties"),
  h2hRecord: text("h2h_record"),
  h2hWinPct: real("h2h_win_pct"),
  totalPf: real("total_pf"),
  totalPa: real("total_pa"),
  avgPfPerSeason: real("avg_pf_per_season"),
  avgPpg: real("avg_ppg"),

  // Trophy Case & Playoffs
  playoffTrips: integer("playoff_trips"),
  championships: integer("championships"),
  runnerUps: integer("runner_ups"),
  pointsTitles: integer("points_titles"),
  playoffWins: integer("playoff_wins"),
  playoffLosses: integer("playoff_losses"),
  playoffRecord: text("playoff_record"),
  playoffWinPct: real("playoff_win_pct"),

  // Career All-Play
  divApWins: integer("div_ap_wins"),
  divApLosses: integer("div_ap_losses"),
  divApTies: integer("div_ap_ties"),
  divApRecord: text("div_ap_record"),
  divApWinPct: real("div_ap_win_pct"),
  ovrApWins: integer("ovr_ap_wins"),
  ovrApLosses: integer("ovr_ap_losses"),
  ovrApTies: integer("ovr_ap_ties"),
  ovrApRecord: text("ovr_ap_record"),
  ovrApWinPct: real("ovr_ap_win_pct"),

  // Career Luck
  deservedWins: integer("deserved_wins"),
  luckyWins: integer("lucky_wins"),
  tossUps: integer("toss_ups"),
  unluckyLosses: integer("unlucky_losses"),
  deservedLosses: integer("deserved_losses"),
  careerLuckScore: real("career_luck_score"),

  // Scope
  scope: text("scope"),
  seasonYear: integer("season_year"),

  // Overall Power Ranking
  ovrPowerScore: real("ovr_power_score"),
  ovrPowerRank: integer("ovr_power_rank"),
}).existing();

// 4. Manager Extreme Games (Top 5 Wins, Bottom 5 Losses & Top 5 Starter Performances by Position) View
export const vfflVwManagerExtremeGames = vffl.view("vw_manager_extreme_games", {
  managerId: integer("manager_id"),
  managerName: text("manager_name"),
  category: text("category"),
  rank: integer("rank"),
  seasonYear: integer("season_year"),
  week: integer("week"),
  leagueName: varchar("league_name", { length: 255 }),
  matchupType: varchar("matchup_type", { length: 50 }),
  teamName: varchar("team_name", { length: 255 }),
  logoUrl: text("logo_url"),
  opponentId: integer("opponent_id"),
  opponentName: text("opponent_name"),
  opponentTeamName: varchar("opponent_team_name", { length: 255 }),
  opponentLogoUrl: text("opponent_logo_url"),
  pointsFor: real("points_for"),
  pointsAgainst: real("points_against"),
  margin: real("margin"),
  playerId: integer("player_id"),
  playerName: varchar("player_name", { length: 255 }),
  playerPosition: varchar("player_position", { length: 10 }),
  slotPosition: varchar("slot_position", { length: 10 }),
  nflTeam: varchar("nfl_team", { length: 10 }),
  playerFpts: real("player_fpts"),
  playerProjFpts: real("player_proj_fpts"),
  playerMargin: real("player_margin"),
}).existing();

// 5. Manager Head-to-Head Matrix View
export const vfflVwManagerH2hMatrix = vffl.view("vw_manager_h2h_matrix", {
  scope: text("scope"),
  seasonYear: integer("season_year"),
  managerId: integer("manager_id"),
  managerName: text("manager_name"),
  opponentId: integer("opponent_id"),
  opponentName: text("opponent_name"),
  opponentActive: boolean("opponent_active"),
  wins: integer("wins"),
  losses: integer("losses"),
  ties: integer("ties"),
  record: text("record"),
  winPct: real("win_pct"),
  pointsFor: real("points_for"),
  pointsAgainst: real("points_against"),
  pointDiff: real("point_diff"),
  teamName: varchar("team_name", { length: 255 }),
  opponentTeamName: varchar("opponent_team_name", { length: 255 }),
}).existing();

// 6. Manager All-Play Matrix View
export const vfflVwManagerAllPlayMatrix = vffl.view("vw_manager_all_play_matrix", {
  scope: text("scope"),
  seasonYear: integer("season_year"),
  managerId: integer("manager_id"),
  managerName: text("manager_name"),
  opponentId: integer("opponent_id"),
  opponentName: text("opponent_name"),
  opponentActive: boolean("opponent_active"),
  wins: integer("wins"),
  losses: integer("losses"),
  ties: integer("ties"),
  record: text("record"),
  winPct: real("win_pct"),
  pointsForSum: real("points_for_sum"),
  pointsForAvg: real("points_for_avg"),
  pointsAgainstSum: real("points_against_sum"),
  pointsAgainstAvg: real("points_against_avg"),
  teamName: varchar("team_name", { length: 255 }),
  opponentTeamName: varchar("opponent_team_name", { length: 255 }),
}).existing();

// -----------------------------------------------------------------------------
// Team Analysis Views
// -----------------------------------------------------------------------------

// 1. Team Season Summary, KPIs (1-6) & Team DNA Radar View
export const vfflVwTeamSeasonAnalysis = vffl.view("vw_team_season_analysis", {
  seasonYear: integer("season_year"),
  leagueId: integer("league_id"),
  leagueName: varchar("league_name", { length: 255 }),
  managerId: integer("manager_id"),
  managerName: text("manager_name"),
  teamName: varchar("team_name", { length: 255 }),
  teamAbbrev: varchar("team_abbrev", { length: 10 }),
  logoUrl: text("logo_url"),
  teamCount: integer("team_count"),
  divTeamCount: integer("div_team_count"),
  completedWeeks: integer("completed_weeks"),
  hasTransactions: boolean("has_transactions"),

  // KPI 1: H2H
  h2hStanding: integer("h2h_standing"),
  h2hWins: integer("h2h_wins"),
  h2hLosses: integer("h2h_losses"),
  h2hTies: integer("h2h_ties"),
  h2hRecord: text("h2h_record"),
  h2hWinPct: real("h2h_win_pct"),

  // KPI 2: Division All-Play
  divApStanding: integer("div_ap_standing"),
  divApWins: integer("div_ap_wins"),
  divApLosses: integer("div_ap_losses"),
  divApTies: integer("div_ap_ties"),
  divApRecord: text("div_ap_record"),
  divApWinPct: real("div_ap_win_pct"),

  // KPI 3: Overall VFFL All-Play
  ovrApStanding: integer("ovr_ap_standing"),
  ovrApWins: integer("ovr_ap_wins"),
  ovrApLosses: integer("ovr_ap_losses"),
  ovrApTies: integer("ovr_ap_ties"),
  ovrApRecord: text("ovr_ap_record"),
  ovrApWinPct: real("ovr_ap_win_pct"),

  // KPI 4: Optimization
  totalActualFpts: real("total_actual_fpts"),
  totalOptimalFpts: real("total_optimal_fpts"),
  optPct: real("opt_pct"),

  // KPI 5: Performance
  totalProjFpts: real("total_proj_fpts"),
  perfPct: real("perf_pct"),

  // KPI 6: Power
  stdPowerScore: real("std_power_score"),
  stdPowerRank: integer("std_power_rank"),
  stdPerfVar: real("std_perf_var"),

  // Team DNA Radar (0-100 Normalized + Raw Tooltip Metrics)
  dnaActualFpts: real("dna_actual_fpts"),
  dnaOptPct: real("dna_opt_pct"),
  dnaConsistency: real("dna_consistency"),
  dnaBoom: real("dna_boom"),
  dnaLuck: real("dna_luck"),
  rawWkStddev: real("raw_wk_stddev"),
  rawTop3ApPct: real("raw_top3_ap_pct"),
  rawBoomTop3Cnt: integer("raw_boom_top3_cnt"),
  rawMaxWkFpts: real("raw_max_wk_fpts"),
  rawLuckWinPctDiff: real("raw_luck_win_pct_diff"),
}).existing();

// 2. Team Weekly Trends, Medians & Matchup/Performance Column Charts View
export const vfflVwTeamWeeklyAnalysis = vffl.view("vw_team_weekly_analysis", {
  seasonYear: integer("season_year"),
  leagueId: integer("league_id"),
  leagueName: varchar("league_name", { length: 255 }),
  managerId: integer("manager_id"),
  managerName: text("manager_name"),
  teamName: varchar("team_name", { length: 255 }),
  week: integer("week"),

  // H2H Matchup & Differential Column Chart
  matchupId: integer("matchup_id"),
  matchupType: varchar("matchup_type", { length: 50 }),
  opponentManagerId: integer("opponent_manager_id"),
  opponentManagerName: text("opponent_manager_name"),
  opponentTeamName: varchar("opponent_team_name", { length: 255 }),
  wkActualFpts: real("wk_actual_fpts"),
  opponentActualFpts: real("opponent_actual_fpts"),
  h2hDiff: real("h2h_diff"),
  h2hResult: text("h2h_result"),

  // Performance Column Chart & KPI 5 Weekly
  wkProjFpts: real("wk_proj_fpts"),
  wkPerfDiff: real("wk_perf_diff"),
  wkPerfPct: real("wk_perf_pct"),
  wkVfflMedianPerfPct: real("wk_vffl_median_perf_pct"),
  stdPerfPct: real("std_perf_pct"),
  stdVfflMedianPerfPct: real("std_vffl_median_perf_pct"),

  // KPI 1: H2H Weekly
  h2hStanding: integer("h2h_standing"),
  stdH2hWinPct: real("std_h2h_win_pct"),

  // KPI 2: Division All-Play Weekly
  divApStanding: integer("div_ap_standing"),
  wkDivApWinPct: real("wk_div_ap_win_pct"),
  wkDivApMedianWinPct: real("wk_div_ap_median_win_pct"),
  stdDivApWinPct: real("std_div_ap_win_pct"),
  stdDivApMedianWinPct: real("std_div_ap_median_win_pct"),

  // KPI 3: VFFL All-Play Weekly
  ovrApStanding: integer("ovr_ap_standing"),
  wkOvrApWinPct: real("wk_ovr_ap_win_pct"),
  wkOvrApMedianWinPct: real("wk_ovr_ap_median_win_pct"),
  stdOvrApWinPct: real("std_ovr_ap_win_pct"),
  stdOvrApMedianWinPct: real("std_ovr_ap_median_win_pct"),

  // KPI 4: Optimization Weekly
  wkOptimalFpts: real("wk_optimal_fpts"),
  wkOptPct: real("wk_opt_pct"),
  wkVfflMedianOptPct: real("wk_vffl_median_opt_pct"),
  stdOptPct: real("std_opt_pct"),
  stdVfflMedianOptPct: real("std_vffl_median_opt_pct"),

  // KPI 6: Power Weekly
  stdPowerScore: real("std_power_score"),
  stdVfflMedianPowerScore: real("std_vffl_median_power_score"),
  stdPowerRank: integer("std_power_rank"),
  wkPowerScore: real("wk_power_score"),
  wkVfflMedianWkPowerScore: real("wk_vffl_median_wk_power_score"),
}).existing();

// 3. Team Positional Scoring & League Rank Radar View
export const vfflVwTeamPositionAnalysis = vffl.view("vw_team_position_analysis", {
  seasonYear: integer("season_year"),
  leagueId: integer("league_id"),
  managerId: integer("manager_id"),
  position: varchar("position", { length: 10 }),
  posOrder: integer("pos_order"),
  totalFpts: real("total_fpts"),
  avgFpts: real("avg_fpts"),
  startsCnt: integer("starts_cnt"),
  avgPerStartFpts: real("avg_per_start_fpts"),
  posRank: integer("pos_rank"),
  teamCount: integer("team_count"),
  invRankScore: integer("inv_rank_score"),
  vfflAvgTotalFpts: real("vffl_avg_total_fpts"),
  vfflAvgWkFpts: real("vffl_avg_wk_fpts"),
}).existing();

// 4. Team Starter Acquisition Breakdown Donut View
export const vfflVwTeamAcquisitionBreakdown = vffl.view("vw_team_acquisition_breakdown", {
  seasonYear: integer("season_year"),
  leagueId: integer("league_id"),
  managerId: integer("manager_id"),
  acquisitionType: text("acquisition_type"),
  bucketOrder: integer("bucket_order"),
  actualFpts: real("actual_fpts"),
  pctShare: real("pct_share"),
  starterWeeks: integer("starter_weeks"),
  playerCount: integer("player_count"),
  hasTransactions: boolean("has_transactions"),
}).existing();

// 5. Team Player Season Leaderboard View ('STARTERS' | 'ALL')
export const vfflVwTeamPlayerSeason = vffl.view("vw_team_player_season", {
  seasonYear: integer("season_year"),
  leagueId: integer("league_id"),
  managerId: integer("manager_id"),
  scope: text("scope"),
  playerId: integer("player_id"),
  playerName: varchar("player_name", { length: 255 }),
  position: varchar("position", { length: 10 }),
  posOrder: integer("pos_order"),
  nflId: integer("nfl_id"),
  nflAbbrev: varchar("nfl_abbrev", { length: 10 }),
  acquisitionType: text("acquisition_type"),
  games: integer("games"),
  activeGames: integer("active_games"),
  actualFpts: real("actual_fpts"),
  projFpts: real("proj_fpts"),
  fptsDiff: real("fpts_diff"),
  perfPct: real("perf_pct"),
  avgActualFpts: real("avg_actual_fpts"),
  avgProjFpts: real("avg_proj_fpts"),
  posTeamRank: integer("pos_team_rank"),
}).existing();

// 6. Team Player Weekly Highlights & Positional Stat Series View
export const vfflVwTeamPlayerWeekly = vffl.view("vw_team_player_weekly", {
  seasonYear: integer("season_year"),
  leagueId: integer("league_id"),
  managerId: integer("manager_id"),
  week: integer("week"),
  playerId: integer("player_id"),
  playerName: varchar("player_name", { length: 255 }),
  position: varchar("position", { length: 10 }),
  nflId: integer("nfl_id"),
  nflAbbrev: varchar("nfl_abbrev", { length: 10 }),
  opponentId: integer("opponent_id"),
  opponentAbbrev: varchar("opponent_abbrev", { length: 10 }),
  slotPosition: varchar("slot_position", { length: 10 }),
  isStarter: boolean("is_starter"),
  acquisitionType: text("acquisition_type"),
  isActiveGame: boolean("is_active_game"),
  actualFpts: real("actual_fpts"),
  projFpts: real("proj_fpts"),
  fptsDiff: real("fpts_diff"),

  // QB & Rushing
  passCmp: real("pass_cmp"),
  passAtt: real("pass_att"),
  cmpPct: real("cmp_pct"),
  passYds: real("pass_yds"),
  avgPassYds: real("avg_pass_yds"),
  passTd: real("pass_td"),
  rushAtt: real("rush_att"),
  rushYds: real("rush_yds"),
  avgRushYds: real("avg_rush_yds"),
  rushTd: real("rush_td"),

  // RB / WR / TE
  rushShare: real("rush_share"),
  rec: real("rec"),
  targets: real("targets"),
  catchPct: real("catch_pct"),
  dropRate: real("drop_rate"),
  targetShare: real("target_share"),
  recYds: real("rec_yds"),
  avgRecYds: real("avg_rec_yds"),
  recTd: real("rec_td"),

  // K
  fgAtt: real("fg_att"),
  fgMade: real("fg_made"),
  fgYdsMade: real("fg_yds_made"),
  patMade: real("pat_made"),

  // D/ST
  ptsAgainst: real("pts_against"),
  ydsAllowed: real("yds_allowed"),
  fumblesForced: real("fumbles_forced"),
  defInt: real("def_int"),
  defSacks: real("def_sacks"),
  defTd: real("def_td"),

  // Paired Stat Points (*_pts)
  passCmpPts: real("pass_cmp_pts"),
  passYdsPts: real("pass_yds_pts"),
  passTdPts: real("pass_td_pts"),
  rushAttPts: real("rush_att_pts"),
  rushYdsPts: real("rush_yds_pts"),
  rushTdPts: real("rush_td_pts"),
  recPts: real("rec_pts"),
  recYdsPts: real("rec_yds_pts"),
  recTdPts: real("rec_td_pts"),
  fgAttPts: real("fg_att_pts"),
  fgMadePts: real("fg_made_pts"),
  fgYdsMadePts: real("fg_yds_made_pts"),
  patMadePts: real("pat_made_pts"),
  ptsAgainstPts: real("pts_against_pts"),
  ydsAllowedPts: real("yds_allowed_pts"),
  fumblesForcedPts: real("fumbles_forced_pts"),
  defIntPts: real("def_int_pts"),
  defSacksPts: real("def_sacks_pts"),
  defTdPts: real("def_td_pts"),
}).existing();

// -----------------------------------------------------------------------------
// Defense Analysis View
// -----------------------------------------------------------------------------
export const vfflVwDefenseAnalysis = vffl.view("vw_defense_analysis", {
  // Identity & Metadata
  seasonYear: integer("season_year"),
  nflId: integer("nfl_id"),
  nflAbbrev: varchar("nfl_abbrev", { length: 10 }),
  nflName: varchar("nfl_name", { length: 255 }),
  gamesPlayed: integer("games_played"),

  // Vs Avg (Weekly Average PVO)
  pvoTotal: real("pvo_total"),
  pvoQb: real("pvo_qb"),
  pvoRb: real("pvo_rb"),
  pvoWr: real("pvo_wr"),
  pvoTe: real("pvo_te"),
  pvoK: real("pvo_k"),
  pvoDst: real("pvo_dst"),

  // Points Total (Cumulative Season FPTS)
  fptsTotal: real("fpts_total"),
  fptsTotalQb: real("fpts_total_qb"),
  fptsTotalRb: real("fpts_total_rb"),
  fptsTotalWr: real("fpts_total_wr"),
  fptsTotalTe: real("fpts_total_te"),
  fptsTotalK: real("fpts_total_k"),
  fptsTotalDst: real("fpts_total_dst"),

  // Points Avg (Weekly Average FPTS)
  fptsAvgTotal: real("fpts_avg_total"),
  fptsAvgQb: real("fpts_avg_qb"),
  fptsAvgRb: real("fpts_avg_rb"),
  fptsAvgWr: real("fpts_avg_wr"),
  fptsAvgTe: real("fpts_avg_te"),
  fptsAvgK: real("fpts_avg_k"),
  fptsAvgDst: real("fpts_avg_dst"),
}).existing();

// -----------------------------------------------------------------------------
// Season Records Views
// -----------------------------------------------------------------------------
export const vfflVwSeasonRecordsBase = vffl.view("vw_season_records_base", {
  seasonYear: integer("season_year"),
  scope: text("scope"),
  seasonType: text("season_type"),
  leagueId: integer("league_id"),
  leagueName: varchar("league_name", { length: 255 }),
  managerId: integer("manager_id"),
  managerName: text("manager_name"),
  teamName: varchar("team_name", { length: 255 }),
  gamesPlayed: integer("games_played"),
  wins: integer("wins"),
  losses: integer("losses"),
  ties: integer("ties"),
  winPct: real("win_pct"),
  pointsFor: real("points_for"),
  pointsAgainst: real("points_against"),
  avgPf: real("avg_pf"),
  avgPa: real("avg_pa"),
  avgPointDiff: real("avg_point_diff"),
  medianWins: integer("median_wins"),
  medianLosses: integer("median_losses"),
  medianTies: integer("median_ties"),
  vsMedianPct: real("vs_median_pct"),
  topHalfWeeks: integer("top_half_weeks"),
  bottomHalfWeeks: integer("bottom_half_weeks"),
  topHalfPct: real("top_half_pct"),
  highScoreWeeks: integer("high_score_weeks"),
  allPlayWins: integer("all_play_wins"),
  allPlayLosses: integer("all_play_losses"),
  allPlayTies: integer("all_play_ties"),
  allPlayWinPct: real("all_play_win_pct"),
  blowoutLosses30: integer("blowout_losses_30"),
  blowoutWins30: integer("blowout_wins_30"),
  luckScore: real("luck_score"),
  actualWins: real("actual_wins"),
  deservedWins: real("deserved_wins"),
  seasonLeagueAvgPpg: real("season_league_avg_ppg"),
  scheduleIndex: real("schedule_index"),
}).existing();

export const vfflVwSeasonRecordBacking = vffl.view("vw_season_record_backing", {
  seasonYear: integer("season_year"),
  week: integer("week"),
  scope: text("scope"),
  leagueId: integer("league_id"),
  managerId: integer("manager_id"),
  managerName: text("manager_name"),
  teamName: varchar("team_name", { length: 255 }),
  opponentManagerId: integer("opponent_manager_id"),
  opponentManagerName: text("opponent_manager_name"),
  opponentTeamName: varchar("opponent_team_name", { length: 255 }),
  pointsFor: real("points_for"),
  pointsAgainst: real("points_against"),
  margin: real("margin"),
  result: text("result"),
  weeklyMedian: real("weekly_median"),
  vsMedianResult: text("vs_median_result"),
  weeklyRank: integer("weekly_rank"),
  isHighScoreWeek: boolean("is_high_score_week"),
  isTopHalf: boolean("is_top_half"),
  weeklyAllPlayWins: integer("weekly_all_play_wins"),
  weeklyAllPlayLosses: integer("weekly_all_play_losses"),
  weeklyAllPlayTies: integer("weekly_all_play_ties"),
  isBlowoutLoss30: boolean("is_blowout_loss_30"),
  isBlowoutWin30: boolean("is_blowout_win_30"),
  gameLuck: real("game_luck"),
  deservedWinProb: real("deserved_win_prob"),
  luckCategory: text("luck_category"),
}).existing();

// -----------------------------------------------------------------------------
// 2. NCAA: Pick-10 Challenge
// -----------------------------------------------------------------------------
export const ncaa = pgSchema("ncaa");

export const ncaaEntrants = ncaa.table("entrants", {
  id: serial("id").primaryKey(),
  name: varchar("name", { length: 255 }).notNull(),
});

export const ncaaTournamentBrackets = ncaa.table("tournament_brackets", {
  id: serial("id").primaryKey(),
  entrantId: integer("entrant_id").references(() => ncaaEntrants.id),
  year: integer("year").notNull(),
  picksJson: text("picks_json"), 
});

export const ncaaLegacyChamps = ncaa.table("legacy_champs", {
  id: serial("id").primaryKey(),
  year: integer("year").notNull(),
  entrantId: integer("entrant_id").references(() => ncaaEntrants.id),
});

// -----------------------------------------------------------------------------
// 3. VFGL: Victra Fantasy Golf League
// -----------------------------------------------------------------------------
export const vfgl = pgSchema("vfgl");

export const vfglUsers = vfgl.table("golf_users", {
  id: serial("id").primaryKey(),
  name: varchar("name", { length: 255 }).notNull(),
});

export const vfglRosters = vfgl.table("rosters", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").references(() => vfglUsers.id),
  tournamentName: varchar("tournament_name", { length: 255 }).notNull(),
  golferIdsJson: text("golfer_ids_json"),
});

export const vfglLiveScoring = vfgl.table("live_scoring", {
  id: serial("id").primaryKey(),
  tournamentName: varchar("tournament_name", { length: 255 }).notNull(),
  golferName: varchar("golfer_name", { length: 255 }).notNull(),
  scoreToPar: integer("score_to_par"),
  thru: varchar("thru", { length: 10 }),
});

// -----------------------------------------------------------------------------
// 4. VFCF: Victra Fantasy College Football
// -----------------------------------------------------------------------------
export const vfcf = pgSchema("vfcf");

export const vfcfManagers = vfcf.table("cfb_managers", {
  id: serial("id").primaryKey(),
  name: varchar("name", { length: 255 }).notNull(),
});

export const vfcfStandings = vfcf.table("standings", {
  id: serial("id").primaryKey(),
  managerId: integer("manager_id").references(() => vfcfManagers.id),
  seasonYear: integer("season_year").notNull(),
  wins: integer("wins").default(0),
  losses: integer("losses").default(0),
});

// -----------------------------------------------------------------------------
// 5. NFL: National Football League (2023-2026)
// -----------------------------------------------------------------------------
export const nfl = pgSchema("nfl");

// NFL Teams Reference Table
export const nflTeams = nfl.table("teams", {
  id: integer("id").primaryKey(),
  uid: varchar("uid", { length: 100 }),
  slug: varchar("slug", { length: 100 }),
  abbreviation: varchar("abbreviation", { length: 10 }).notNull().unique(),
  displayName: varchar("display_name", { length: 100 }).notNull(),
  shortDisplayName: varchar("short_display_name", { length: 50 }),
  name: varchar("name", { length: 50 }).notNull(),
  nickname: varchar("nickname", { length: 50 }),
  location: varchar("location", { length: 50 }).notNull(),
  conference: varchar("conference", { length: 3 }).notNull(),
  division: varchar("division", { length: 10 }).notNull(),
  color: varchar("color", { length: 10 }),
  alternateColor: varchar("alternate_color", { length: 10 }),
  isActive: boolean("is_active").default(true),
  isAllStar: boolean("is_all_star").default(false),
  logoUrl: text("logo_url"),
  logoDarkUrl: text("logo_dark_url"),
  logoScoreboardUrl: text("logo_scoreboard_url"),
  logoScoreboardDarkUrl: text("logo_scoreboard_dark_url"),
  logosJson: jsonb("logos_json"),
  linksJson: jsonb("links_json"),
  rawJson: jsonb("raw_json"),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow(),
});

// Unified Regular Season + Playoff Schedule & Quarter-by-Quarter Box Scores
export const nflGames = nfl.table("games", {
  id: integer("id").primaryKey(),
  seasonYear: integer("season_year").notNull(),
  seasonType: integer("season_type").notNull(),
  week: integer("week").notNull(),
  roundName: varchar("round_name", { length: 50 }),
  kickoffAt: timestamp("kickoff_at", { withTimezone: true }),
  status: varchar("status", { length: 50 }).notNull(),
  statusDetail: varchar("status_detail", { length: 100 }),
  venueName: varchar("venue_name", { length: 150 }),
  venueCity: varchar("venue_city", { length: 100 }),
  venueState: varchar("venue_state", { length: 50 }),
  isIndoor: boolean("is_indoor"),
  isNeutralSite: boolean("is_neutral_site").default(false),
  broadcast: varchar("broadcast", { length: 100 }),
  homeTeamId: integer("home_team_id").notNull().references(() => nflTeams.id),
  awayTeamId: integer("away_team_id").notNull().references(() => nflTeams.id),
  homeScore: integer("home_score"),
  awayScore: integer("away_score"),
  homeQ1: integer("home_q1"),
  homeQ2: integer("home_q2"),
  homeQ3: integer("home_q3"),
  homeQ4: integer("home_q4"),
  homeOt: integer("home_ot"),
  awayQ1: integer("away_q1"),
  awayQ2: integer("away_q2"),
  awayQ3: integer("away_q3"),
  awayQ4: integer("away_q4"),
  awayOt: integer("away_ot"),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow(),
});

// Weekly Cumulative Regular-Season Standings View
export const nflVwStandings = nfl.view("vw_standings", {
  seasonYear: integer("season_year"),
  week: integer("week"),
  teamId: integer("team_id"),
  abbreviation: varchar("abbreviation", { length: 10 }),
  displayName: varchar("display_name", { length: 100 }),
  conference: varchar("conference", { length: 3 }),
  division: varchar("division", { length: 10 }),
  gamesPlayed: integer("games_played"),
  wins: integer("wins"),
  losses: integer("losses"),
  ties: integer("ties"),
  winPct: real("win_pct"),
  pointsFor: integer("points_for"),
  pointsAgainst: integer("points_against"),
  pointDiff: integer("point_diff"),
  avgPointDiff: real("avg_point_diff"),
  divisionRank: integer("division_rank"),
  conferenceRank: integer("conference_rank"),
  leagueRank: integer("league_rank"),
  standingDiff: integer("standing_diff"),
}).existing();

// NFL Regular Season Games Re-Scored Using VFFL Fantasy Points (All Team Players + D/ST)
export const nflVwFantasyGames = nfl.view("vw_fantasy_games", {
  gameId: integer("game_id"),
  seasonYear: integer("season_year"),
  seasonType: integer("season_type"),
  week: integer("week"),
  roundName: varchar("round_name", { length: 50 }),
  kickoffAt: timestamp("kickoff_at", { withTimezone: true }),
  status: varchar("status", { length: 50 }),
  statusDetail: varchar("status_detail", { length: 100 }),
  homeTeamId: integer("home_team_id"),
  homeAbbreviation: varchar("home_abbreviation", { length: 10 }),
  homeDisplayName: varchar("home_display_name", { length: 100 }),
  awayTeamId: integer("away_team_id"),
  awayAbbreviation: varchar("away_abbreviation", { length: 10 }),
  awayDisplayName: varchar("away_display_name", { length: 100 }),
  homeScore: integer("home_score"),
  awayScore: integer("away_score"),
  realMargin: integer("real_margin"),
  realWinnerId: integer("real_winner_id"),
  homeFpts: real("home_fpts"),
  awayFpts: real("away_fpts"),
  fptsMargin: real("fpts_margin"),
  fptsWinnerId: integer("fpts_winner_id"),
  isOutcomeFlipped: boolean("is_outcome_flipped"),
  homeQbFpts: real("home_qb_fpts"),
  homeRbFpts: real("home_rb_fpts"),
  homeWrFpts: real("home_wr_fpts"),
  homeTeFpts: real("home_te_fpts"),
  homeKFpts: real("home_k_fpts"),
  homeDstFpts: real("home_dst_fpts"),
  homePlayerCount: integer("home_player_count"),
  awayQbFpts: real("away_qb_fpts"),
  awayRbFpts: real("away_rb_fpts"),
  awayWrFpts: real("away_wr_fpts"),
  awayTeFpts: real("away_te_fpts"),
  awayKFpts: real("away_k_fpts"),
  awayDstFpts: real("away_dst_fpts"),
  awayPlayerCount: integer("away_player_count"),
}).existing();

// Weekly Cumulative Regular-Season Standings Based on VFFL Fantasy Scoring
export const nflVwFantasyStandings = nfl.view("vw_fantasy_standings", {
  seasonYear: integer("season_year"),
  week: integer("week"),
  teamId: integer("team_id"),
  abbreviation: varchar("abbreviation", { length: 10 }),
  displayName: varchar("display_name", { length: 100 }),
  conference: varchar("conference", { length: 3 }),
  division: varchar("division", { length: 10 }),
  gamesPlayed: integer("games_played"),
  wins: integer("wins"),
  losses: integer("losses"),
  ties: integer("ties"),
  winPct: real("win_pct"),
  pointsFor: real("points_for"),
  pointsAgainst: real("points_against"),
  pointDiff: real("point_diff"),
  avgPointDiff: real("avg_point_diff"),
  divisionRank: integer("division_rank"),
  conferenceRank: integer("conference_rank"),
  leagueRank: integer("league_rank"),
  standingDiff: integer("standing_diff"),
  realWins: integer("real_wins"),
  realLosses: integer("real_losses"),
  realTies: integer("real_ties"),
  realLeagueRank: integer("real_league_rank"),
  rankDiffVsReal: integer("rank_diff_vs_real"),
}).existing();

// Hall of Fame: All-Pro Teams — All-Time (Weeks 1-16, Per-Game Avg, GP >= 16)
export const vfflVwAllProAllTime = vffl.view("vw_all_pro_all_time", {
  playerId: integer("player_id"),
  playerName: varchar("player_name", { length: 255 }),
  position: varchar("position", { length: 10 }),
  nflAbbrev: varchar("nfl_abbrev", { length: 10 }),
  gp: integer("gp"),
  posRank: integer("pos_rank"),
  allProTeam: integer("all_pro_team"),
  slotLabel: text("slot_label"),
  slotOrder: integer("slot_order"),
  actualFpts: real("actual_fpts"),
  projFpts: real("proj_fpts"),
  passCmp: real("pass_cmp"),
  passAtt: real("pass_att"),
  passYds: real("pass_yds"),
  passTd: real("pass_td"),
  rushYds: real("rush_yds"),
  rushTd: real("rush_td"),
  rec: real("rec"),
  targets: real("targets"),
  recYds: real("rec_yds"),
  recTd: real("rec_td"),
  ptsAgainst: real("pts_against"),
  ydsAllowed: real("yds_allowed"),
  defSacks: real("def_sacks"),
  defInt: real("def_int"),
  fumblesForced: real("fumbles_forced"),
  fgMade: real("fg_made"),
  fgAtt: real("fg_att"),
  fgYdsMade: real("fg_yds_made"),
  patMade: real("pat_made"),
}).existing();

// Hall of Fame: All-Pro Teams — By Season (Weeks 1-16, Total & Per-Game Avg)
export const vfflVwAllProSeason = vffl.view("vw_all_pro_season", {
  seasonYear: integer("season_year"),
  aggMode: text("agg_mode"),
  playerId: integer("player_id"),
  playerName: varchar("player_name", { length: 255 }),
  position: varchar("position", { length: 10 }),
  nflAbbrev: varchar("nfl_abbrev", { length: 10 }),
  gp: integer("gp"),
  posRank: integer("pos_rank"),
  allProTeam: integer("all_pro_team"),
  slotLabel: text("slot_label"),
  slotOrder: integer("slot_order"),
  actualFpts: real("actual_fpts"),
  projFpts: real("proj_fpts"),
  passCmp: real("pass_cmp"),
  passAtt: real("pass_att"),
  passYds: real("pass_yds"),
  passTd: real("pass_td"),
  rushYds: real("rush_yds"),
  rushTd: real("rush_td"),
  rec: real("rec"),
  targets: real("targets"),
  recYds: real("rec_yds"),
  recTd: real("rec_td"),
  ptsAgainst: real("pts_against"),
  ydsAllowed: real("yds_allowed"),
  defSacks: real("def_sacks"),
  defInt: real("def_int"),
  fumblesForced: real("fumbles_forced"),
  fgMade: real("fg_made"),
  fgAtt: real("fg_att"),
  fgYdsMade: real("fg_yds_made"),
  patMade: real("pat_made"),
}).existing();

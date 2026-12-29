export type NflConference = "AFC" | "NFC";
export type NflDivision = "North" | "South" | "East" | "West";
export type FantasyPosition = "QB" | "RB" | "WR" | "TE" | "D/ST" | "K";

export const FANTASY_POSITIONS: FantasyPosition[] = [
  "QB",
  "RB",
  "WR",
  "TE",
  "D/ST",
  "K",
];

export const NFL_DIVISION_ORDER: NflDivision[] = [
  "North",
  "South",
  "East",
  "West",
];

export interface NflTeamMeta {
  teamId: number;
  abbrev: string;
  location: string;
  shortDisplayName: string;
  displayName: string;
  logoUrl: string | null;
  conference: NflConference;
  division: NflDivision;
  realRecord?: string | null;
  fantasyRecord?: string | null;
}

export interface NflRealQuarterScores {
  q1: number;
  q2: number;
  q3: number;
  q4: number;
  ot: number | null;
  final: number;
}

export interface NflFantasyPositionTotals {
  QB: number;
  RB: number;
  WR: number;
  TE: number;
  "D/ST": number;
  K: number;
  total: number;
}

export interface NflFantasyPlayerContribution {
  playerId: string;
  playerName: string;
  position: FantasyPosition;
  fantasyPoints: number;
  statSummary?: string | null;
}

export interface NflMatchupCardData {
  gameId: string;
  seasonYear: number;
  week: number;
  kickoffIso: string;
  kickoffDisplay: string;
  venue: string;
  network: string;
  statusLabel: string;
  awayTeam: NflTeamMeta;
  homeTeam: NflTeamMeta;
  awayReal: NflRealQuarterScores;
  homeReal: NflRealQuarterScores;
  awayFantasy: NflFantasyPositionTotals;
  homeFantasy: NflFantasyPositionTotals;
  awayPlayers: NflFantasyPlayerContribution[];
  homePlayers: NflFantasyPlayerContribution[];
}

export interface NflStandingsRowData {
  teamId: number;
  abbrev: string;
  displayName: string;
  logoUrl: string | null;
  conference: NflConference;
  division: NflDivision;
  divRank: number;
  /** Week-over-week rank delta: positive = moved up, negative = moved down, 0 = unchanged */
  rankDiff: number;
  wins: number;
  losses: number;
  ties: number;
  winPct: number;
  pointsFor: number;
  pointsAgainst: number;
  pointsDiff: number;
  avgPoints: number;
  confRank: number;
}

export interface NflRedZonePageData {
  seasonYear: number;
  week: number;
  seasonOptions: number[];
  weekOptions: number[];
  matchups: NflMatchupCardData[];
  realStandings: NflStandingsRowData[];
  fantasyStandings: NflStandingsRowData[];
}

function espnNflLogo(abbrev: string): string {
  return `https://a.espncdn.com/i/teamlogos/nfl/500/${abbrev.toLowerCase()}.png`;
}

const TEAMS: Record<string, NflTeamMeta> = {
  BAL: {
    teamId: 33,
    abbrev: "BAL",
    location: "Baltimore",
    shortDisplayName: "Ravens",
    displayName: "Baltimore Ravens",
    logoUrl: espnNflLogo("bal"),
    conference: "AFC",
    division: "North",
  },
  CIN: {
    teamId: 4,
    abbrev: "CIN",
    location: "Cincinnati",
    shortDisplayName: "Bengals",
    displayName: "Cincinnati Bengals",
    logoUrl: espnNflLogo("cin"),
    conference: "AFC",
    division: "North",
  },
  CLE: {
    teamId: 5,
    abbrev: "CLE",
    location: "Cleveland",
    shortDisplayName: "Browns",
    displayName: "Cleveland Browns",
    logoUrl: espnNflLogo("cle"),
    conference: "AFC",
    division: "North",
  },
  PIT: {
    teamId: 23,
    abbrev: "PIT",
    location: "Pittsburgh",
    shortDisplayName: "Steelers",
    displayName: "Pittsburgh Steelers",
    logoUrl: espnNflLogo("pit"),
    conference: "AFC",
    division: "North",
  },
  HOU: {
    teamId: 34,
    abbrev: "HOU",
    location: "Houston",
    shortDisplayName: "Texans",
    displayName: "Houston Texans",
    logoUrl: espnNflLogo("hou"),
    conference: "AFC",
    division: "South",
  },
  IND: {
    teamId: 11,
    abbrev: "IND",
    location: "Indianapolis",
    shortDisplayName: "Colts",
    displayName: "Indianapolis Colts",
    logoUrl: espnNflLogo("ind"),
    conference: "AFC",
    division: "South",
  },
  JAX: {
    teamId: 30,
    abbrev: "JAX",
    location: "Jacksonville",
    shortDisplayName: "Jaguars",
    displayName: "Jacksonville Jaguars",
    logoUrl: espnNflLogo("jax"),
    conference: "AFC",
    division: "South",
  },
  TEN: {
    teamId: 10,
    abbrev: "TEN",
    location: "Tennessee",
    shortDisplayName: "Titans",
    displayName: "Tennessee Titans",
    logoUrl: espnNflLogo("ten"),
    conference: "AFC",
    division: "South",
  },
  BUF: {
    teamId: 2,
    abbrev: "BUF",
    location: "Buffalo",
    shortDisplayName: "Bills",
    displayName: "Buffalo Bills",
    logoUrl: espnNflLogo("buf"),
    conference: "AFC",
    division: "East",
  },
  MIA: {
    teamId: 15,
    abbrev: "MIA",
    location: "Miami",
    shortDisplayName: "Dolphins",
    displayName: "Miami Dolphins",
    logoUrl: espnNflLogo("mia"),
    conference: "AFC",
    division: "East",
  },
  NE: {
    teamId: 17,
    abbrev: "NE",
    location: "New England",
    shortDisplayName: "Patriots",
    displayName: "New England Patriots",
    logoUrl: espnNflLogo("ne"),
    conference: "AFC",
    division: "East",
  },
  NYJ: {
    teamId: 20,
    abbrev: "NYJ",
    location: "New York",
    shortDisplayName: "Jets",
    displayName: "New York Jets",
    logoUrl: espnNflLogo("nyj"),
    conference: "AFC",
    division: "East",
  },
  DEN: {
    teamId: 7,
    abbrev: "DEN",
    location: "Denver",
    shortDisplayName: "Broncos",
    displayName: "Denver Broncos",
    logoUrl: espnNflLogo("den"),
    conference: "AFC",
    division: "West",
  },
  KC: {
    teamId: 12,
    abbrev: "KC",
    location: "Kansas City",
    shortDisplayName: "Chiefs",
    displayName: "Kansas City Chiefs",
    logoUrl: espnNflLogo("kc"),
    conference: "AFC",
    division: "West",
  },
  LV: {
    teamId: 13,
    abbrev: "LV",
    location: "Las Vegas",
    shortDisplayName: "Raiders",
    displayName: "Las Vegas Raiders",
    logoUrl: espnNflLogo("lv"),
    conference: "AFC",
    division: "West",
  },
  LAC: {
    teamId: 24,
    abbrev: "LAC",
    location: "Los Angeles",
    shortDisplayName: "Chargers",
    displayName: "Los Angeles Chargers",
    logoUrl: espnNflLogo("lac"),
    conference: "AFC",
    division: "West",
  },
  CHI: {
    teamId: 3,
    abbrev: "CHI",
    location: "Chicago",
    shortDisplayName: "Bears",
    displayName: "Chicago Bears",
    logoUrl: espnNflLogo("chi"),
    conference: "NFC",
    division: "North",
  },
  DET: {
    teamId: 8,
    abbrev: "DET",
    location: "Detroit",
    shortDisplayName: "Lions",
    displayName: "Detroit Lions",
    logoUrl: espnNflLogo("det"),
    conference: "NFC",
    division: "North",
  },
  GB: {
    teamId: 9,
    abbrev: "GB",
    location: "Green Bay",
    shortDisplayName: "Packers",
    displayName: "Green Bay Packers",
    logoUrl: espnNflLogo("gb"),
    conference: "NFC",
    division: "North",
  },
  MIN: {
    teamId: 16,
    abbrev: "MIN",
    location: "Minnesota",
    shortDisplayName: "Vikings",
    displayName: "Minnesota Vikings",
    logoUrl: espnNflLogo("min"),
    conference: "NFC",
    division: "North",
  },
  ATL: {
    teamId: 1,
    abbrev: "ATL",
    location: "Atlanta",
    shortDisplayName: "Falcons",
    displayName: "Atlanta Falcons",
    logoUrl: espnNflLogo("atl"),
    conference: "NFC",
    division: "South",
  },
  CAR: {
    teamId: 29,
    abbrev: "CAR",
    location: "Carolina",
    shortDisplayName: "Panthers",
    displayName: "Carolina Panthers",
    logoUrl: espnNflLogo("car"),
    conference: "NFC",
    division: "South",
  },
  NO: {
    teamId: 18,
    abbrev: "NO",
    location: "New Orleans",
    shortDisplayName: "Saints",
    displayName: "New Orleans Saints",
    logoUrl: espnNflLogo("no"),
    conference: "NFC",
    division: "South",
  },
  TB: {
    teamId: 27,
    abbrev: "TB",
    location: "Tampa Bay",
    shortDisplayName: "Buccaneers",
    displayName: "Tampa Bay Buccaneers",
    logoUrl: espnNflLogo("tb"),
    conference: "NFC",
    division: "South",
  },
  DAL: {
    teamId: 6,
    abbrev: "DAL",
    location: "Dallas",
    shortDisplayName: "Cowboys",
    displayName: "Dallas Cowboys",
    logoUrl: espnNflLogo("dal"),
    conference: "NFC",
    division: "East",
  },
  NYG: {
    teamId: 19,
    abbrev: "NYG",
    location: "New York",
    shortDisplayName: "Giants",
    displayName: "New York Giants",
    logoUrl: espnNflLogo("nyg"),
    conference: "NFC",
    division: "East",
  },
  PHI: {
    teamId: 21,
    abbrev: "PHI",
    location: "Philadelphia",
    shortDisplayName: "Eagles",
    displayName: "Philadelphia Eagles",
    logoUrl: espnNflLogo("phi"),
    conference: "NFC",
    division: "East",
  },
  WAS: {
    teamId: 28,
    abbrev: "WAS",
    location: "Washington",
    shortDisplayName: "Commanders",
    displayName: "Washington Commanders",
    logoUrl: espnNflLogo("was"),
    conference: "NFC",
    division: "East",
  },
  ARI: {
    teamId: 22,
    abbrev: "ARI",
    location: "Arizona",
    shortDisplayName: "Cardinals",
    displayName: "Arizona Cardinals",
    logoUrl: espnNflLogo("ari"),
    conference: "NFC",
    division: "West",
  },
  LAR: {
    teamId: 14,
    abbrev: "LAR",
    location: "Los Angeles",
    shortDisplayName: "Rams",
    displayName: "Los Angeles Rams",
    logoUrl: espnNflLogo("lar"),
    conference: "NFC",
    division: "West",
  },
  SF: {
    teamId: 25,
    abbrev: "SF",
    location: "San Francisco",
    shortDisplayName: "49ers",
    displayName: "San Francisco 49ers",
    logoUrl: espnNflLogo("sf"),
    conference: "NFC",
    division: "West",
  },
  SEA: {
    teamId: 26,
    abbrev: "SEA",
    location: "Seattle",
    shortDisplayName: "Seahawks",
    displayName: "Seattle Seahawks",
    logoUrl: espnNflLogo("sea"),
    conference: "NFC",
    division: "West",
  },
};

function makeStandingRow(
  abbrev: string,
  divRank: number,
  rankDiff: number,
  wins: number,
  losses: number,
  ties: number,
  pf: number,
  pa: number,
  confRank: number,
  games: number
): NflStandingsRowData {
  const team = TEAMS[abbrev];
  const winPct = games > 0 ? (wins + ties * 0.5) / games : 0;
  return {
    teamId: team.teamId,
    abbrev: team.abbrev,
    displayName: team.displayName,
    logoUrl: team.logoUrl,
    conference: team.conference,
    division: team.division,
    divRank,
    rankDiff,
    wins,
    losses,
    ties,
    winPct,
    pointsFor: pf,
    pointsAgainst: pa,
    pointsDiff: Number((pf - pa).toFixed(2)),
    avgPoints: games > 0 ? Number((pf / games).toFixed(2)) : 0,
    confRank,
  };
}

export function getMockNflRedZoneData(
  seasonYear = 2025,
  week = 14
): NflRedZonePageData {
  const matchups: NflMatchupCardData[] = [
    {
      gameId: "nfl-2025-14-1",
      seasonYear,
      week,
      kickoffIso: `${seasonYear}-12-04T20:15:00-05:00`,
      kickoffDisplay: "Thu 8:15 PM ET",
      venue: "Ford Field",
      network: "Prime Video",
      statusLabel: "Final",
      awayTeam: TEAMS.GB,
      homeTeam: TEAMS.DET,
      awayReal: { q1: 7, q2: 7, q3: 7, q4: 10, ot: null, final: 31 },
      homeReal: { q1: 7, q2: 10, q3: 7, q4: 10, ot: null, final: 34 },
      awayFantasy: {
        QB: 22.8,
        RB: 28.4,
        WR: 36.2,
        TE: 14.1,
        "D/ST": 5.0,
        K: 7.0,
        total: 113.5,
      },
      homeFantasy: {
        QB: 24.4,
        RB: 35.6,
        WR: 38.9,
        TE: 12.6,
        "D/ST": 6.0,
        K: 10.0,
        total: 127.5,
      },
      awayPlayers: [
        { playerId: "gb-qb-1", playerName: "Jordan Love", position: "QB", fantasyPoints: 22.8, statSummary: "248 YDS, 3 TD" },
        { playerId: "gb-rb-1", playerName: "Josh Jacobs", position: "RB", fantasyPoints: 22.4, statSummary: "86 YDS, 2 TD" },
        { playerId: "gb-rb-2", playerName: "Emanuel Wilson", position: "RB", fantasyPoints: 6.0, statSummary: "40 YDS, 2 REC" },
        { playerId: "gb-wr-1", playerName: "Jayden Reed", position: "WR", fantasyPoints: 18.7, statSummary: "7 REC, 97 YDS" },
        { playerId: "gb-wr-2", playerName: "Christian Watson", position: "WR", fantasyPoints: 17.5, statSummary: "4 REC, 75 YDS, TD" },
        { playerId: "gb-te-1", playerName: "Tucker Kraft", position: "TE", fantasyPoints: 14.1, statSummary: "5 REC, 61 YDS, TD" },
        { playerId: "gb-dst-1", playerName: "Packers D/ST", position: "D/ST", fantasyPoints: 5.0, statSummary: "2 SK, 1 INT" },
        { playerId: "gb-k-1", playerName: "Brandon McManus", position: "K", fantasyPoints: 7.0, statSummary: "1/1 FG, 4/4 XP" },
      ],
      homePlayers: [
        { playerId: "det-qb-1", playerName: "Jared Goff", position: "QB", fantasyPoints: 24.4, statSummary: "283 YDS, 3 TD, INT" },
        { playerId: "det-rb-1", playerName: "Jahmyr Gibbs", position: "RB", fantasyPoints: 21.9, statSummary: "103 YDS, TD, 4 REC" },
        { playerId: "det-rb-2", playerName: "David Montgomery", position: "RB", fantasyPoints: 13.7, statSummary: "67 YDS, TD" },
        { playerId: "det-wr-1", playerName: "Amon-Ra St. Brown", position: "WR", fantasyPoints: 23.4, statSummary: "9 REC, 114 YDS, TD" },
        { playerId: "det-wr-2", playerName: "Jameson Williams", position: "WR", fantasyPoints: 15.5, statSummary: "5 REC, 85 YDS" },
        { playerId: "det-te-1", playerName: "Sam LaPorta", position: "TE", fantasyPoints: 12.6, statSummary: "5 REC, 54 YDS" },
        { playerId: "det-dst-1", playerName: "Lions D/ST", position: "D/ST", fantasyPoints: 6.0, statSummary: "3 SK, 1 FR" },
        { playerId: "det-k-1", playerName: "Jake Bates", position: "K", fantasyPoints: 10.0, statSummary: "2/2 FG, 4/4 XP" },
      ],
    },
    {
      gameId: "nfl-2025-14-2",
      seasonYear,
      week,
      kickoffIso: `${seasonYear}-12-07T13:00:00-05:00`,
      kickoffDisplay: "Sun 1:00 PM ET",
      venue: "Highmark Stadium",
      network: "CBS",
      statusLabel: "Final",
      awayTeam: TEAMS.CIN,
      homeTeam: TEAMS.BUF,
      awayReal: { q1: 7, q2: 10, q3: 7, q4: 10, ot: null, final: 34 },
      homeReal: { q1: 14, q2: 7, q3: 7, q4: 14, ot: null, final: 42 },
      awayFantasy: {
        QB: 29.6,
        RB: 19.2,
        WR: 44.8,
        TE: 9.4,
        "D/ST": 2.0,
        K: 8.0,
        total: 113.0,
      },
      homeFantasy: {
        QB: 36.2,
        RB: 27.5,
        WR: 31.1,
        TE: 16.8,
        "D/ST": 7.0,
        K: 6.0,
        total: 124.6,
      },
      awayPlayers: [
        { playerId: "cin-qb-1", playerName: "Joe Burrow", position: "QB", fantasyPoints: 29.6, statSummary: "344 YDS, 4 TD, INT" },
        { playerId: "cin-rb-1", playerName: "Chase Brown", position: "RB", fantasyPoints: 19.2, statSummary: "92 YDS, TD, 4 REC" },
        { playerId: "cin-wr-1", playerName: "Ja'Marr Chase", position: "WR", fantasyPoints: 28.4, statSummary: "10 REC, 134 YDS, TD" },
        { playerId: "cin-wr-2", playerName: "Tee Higgins", position: "WR", fantasyPoints: 16.4, statSummary: "6 REC, 74 YDS, TD" },
        { playerId: "cin-te-1", playerName: "Mike Gesicki", position: "TE", fantasyPoints: 9.4, statSummary: "4 REC, 54 YDS" },
        { playerId: "cin-dst-1", playerName: "Bengals D/ST", position: "D/ST", fantasyPoints: 2.0, statSummary: "2 SK" },
        { playerId: "cin-k-1", playerName: "Evan McPherson", position: "K", fantasyPoints: 8.0, statSummary: "1/1 FG, 5/5 XP" },
      ],
      homePlayers: [
        { playerId: "buf-qb-1", playerName: "Josh Allen", position: "QB", fantasyPoints: 36.2, statSummary: "312 YDS, 3 TD, 48 RUSH, TD" },
        { playerId: "buf-rb-1", playerName: "James Cook", position: "RB", fantasyPoints: 21.3, statSummary: "108 YDS, TD, 3 REC" },
        { playerId: "buf-rb-2", playerName: "Ray Davis", position: "RB", fantasyPoints: 6.2, statSummary: "42 YDS, 2 REC" },
        { playerId: "buf-wr-1", playerName: "Khalil Shakir", position: "WR", fantasyPoints: 18.9, statSummary: "8 REC, 89 YDS" },
        { playerId: "buf-wr-2", playerName: "Keon Coleman", position: "WR", fantasyPoints: 12.2, statSummary: "4 REC, 62 YDS" },
        { playerId: "buf-te-1", playerName: "Dalton Kincaid", position: "TE", fantasyPoints: 16.8, statSummary: "6 REC, 78 YDS, TD" },
        { playerId: "buf-dst-1", playerName: "Bills D/ST", position: "D/ST", fantasyPoints: 7.0, statSummary: "3 SK, 1 INT" },
        { playerId: "buf-k-1", playerName: "Tyler Bass", position: "K", fantasyPoints: 6.0, statSummary: "6/6 XP" },
      ],
    },
    {
      gameId: "nfl-2025-14-3",
      seasonYear,
      week,
      kickoffIso: `${seasonYear}-12-07T13:00:00-05:00`,
      kickoffDisplay: "Sun 1:00 PM ET",
      venue: "M&T Bank Stadium",
      network: "FOX",
      statusLabel: "Final/OT",
      awayTeam: TEAMS.PIT,
      homeTeam: TEAMS.BAL,
      awayReal: { q1: 3, q2: 10, q3: 7, q4: 7, ot: 3, final: 30 },
      homeReal: { q1: 7, q2: 10, q3: 3, q4: 7, ot: 0, final: 27 },
      awayFantasy: {
        QB: 18.9,
        RB: 21.6,
        WR: 29.5,
        TE: 11.8,
        "D/ST": 11.0,
        K: 14.0,
        total: 106.8,
      },
      homeFantasy: {
        QB: 26.5,
        RB: 25.1,
        WR: 24.0,
        TE: 14.7,
        "D/ST": 8.0,
        K: 9.0,
        total: 107.3,
      },
      awayPlayers: [
        { playerId: "pit-qb-1", playerName: "Russell Wilson", position: "QB", fantasyPoints: 18.9, statSummary: "242 YDS, 2 TD" },
        { playerId: "pit-rb-1", playerName: "Najee Harris", position: "RB", fantasyPoints: 14.2, statSummary: "82 YDS, TD" },
        { playerId: "pit-rb-2", playerName: "Jaylen Warren", position: "RB", fantasyPoints: 7.4, statSummary: "44 YDS, 3 REC" },
        { playerId: "pit-wr-1", playerName: "George Pickens", position: "WR", fantasyPoints: 20.1, statSummary: "7 REC, 101 YDS" },
        { playerId: "pit-wr-2", playerName: "Calvin Austin III", position: "WR", fantasyPoints: 9.4, statSummary: "4 REC, 54 YDS" },
        { playerId: "pit-te-1", playerName: "Pat Freiermuth", position: "TE", fantasyPoints: 11.8, statSummary: "5 REC, 48 YDS" },
        { playerId: "pit-dst-1", playerName: "Steelers D/ST", position: "D/ST", fantasyPoints: 11.0, statSummary: "5 SK, 2 INT" },
        { playerId: "pit-k-1", playerName: "Chris Boswell", position: "K", fantasyPoints: 14.0, statSummary: "4/4 FG, 2/2 XP" },
      ],
      homePlayers: [
        { playerId: "bal-qb-1", playerName: "Lamar Jackson", position: "QB", fantasyPoints: 26.5, statSummary: "258 YDS, 2 TD, 62 RUSH" },
        { playerId: "bal-rb-1", playerName: "Derrick Henry", position: "RB", fantasyPoints: 19.6, statSummary: "116 YDS, TD" },
        { playerId: "bal-rb-2", playerName: "Justice Hill", position: "RB", fantasyPoints: 5.5, statSummary: "25 YDS, 3 REC" },
        { playerId: "bal-wr-1", playerName: "Zay Flowers", position: "WR", fantasyPoints: 16.8, statSummary: "6 REC, 88 YDS" },
        { playerId: "bal-wr-2", playerName: "Rashod Bateman", position: "WR", fantasyPoints: 7.2, statSummary: "3 REC, 42 YDS" },
        { playerId: "bal-te-1", playerName: "Mark Andrews", position: "TE", fantasyPoints: 14.7, statSummary: "5 REC, 57 YDS, TD" },
        { playerId: "bal-dst-1", playerName: "Ravens D/ST", position: "D/ST", fantasyPoints: 8.0, statSummary: "4 SK, 1 FR" },
        { playerId: "bal-k-1", playerName: "Justin Tucker", position: "K", fantasyPoints: 9.0, statSummary: "2/2 FG, 3/3 XP" },
      ],
    },
    {
      gameId: "nfl-2025-14-4",
      seasonYear,
      week,
      kickoffIso: `${seasonYear}-12-07T16:25:00-05:00`,
      kickoffDisplay: "Sun 4:25 PM ET",
      venue: "Lincoln Financial Field",
      network: "CBS",
      statusLabel: "Final",
      awayTeam: TEAMS.KC,
      homeTeam: TEAMS.PHI,
      awayReal: { q1: 7, q2: 3, q3: 7, q4: 7, ot: null, final: 24 },
      homeReal: { q1: 10, q2: 7, q3: 7, q4: 3, ot: null, final: 27 },
      awayFantasy: {
        QB: 21.4,
        RB: 16.8,
        WR: 27.3,
        TE: 15.9,
        "D/ST": 7.0,
        K: 6.0,
        total: 94.4,
      },
      homeFantasy: {
        QB: 25.1,
        RB: 28.9,
        WR: 30.4,
        TE: 9.8,
        "D/ST": 9.0,
        K: 9.0,
        total: 112.2,
      },
      awayPlayers: [
        { playerId: "kc-qb-1", playerName: "Patrick Mahomes", position: "QB", fantasyPoints: 21.4, statSummary: "268 YDS, 2 TD, 28 RUSH" },
        { playerId: "kc-rb-1", playerName: "Isiah Pacheco", position: "RB", fantasyPoints: 16.8, statSummary: "88 YDS, TD" },
        { playerId: "kc-wr-1", playerName: "Xavier Worthy", position: "WR", fantasyPoints: 16.5, statSummary: "5 REC, 85 YDS" },
        { playerId: "kc-wr-2", playerName: "Rashee Rice", position: "WR", fantasyPoints: 10.8, statSummary: "5 REC, 58 YDS" },
        { playerId: "kc-te-1", playerName: "Travis Kelce", position: "TE", fantasyPoints: 15.9, statSummary: "6 REC, 69 YDS, TD" },
        { playerId: "kc-dst-1", playerName: "Chiefs D/ST", position: "D/ST", fantasyPoints: 7.0, statSummary: "3 SK, 1 INT" },
        { playerId: "kc-k-1", playerName: "Harrison Butker", position: "K", fantasyPoints: 6.0, statSummary: "1/1 FG, 3/3 XP" },
      ],
      homePlayers: [
        { playerId: "phi-qb-1", playerName: "Jalen Hurts", position: "QB", fantasyPoints: 25.1, statSummary: "232 YDS, 2 TD, 44 RUSH, TD" },
        { playerId: "phi-rb-1", playerName: "Saquon Barkley", position: "RB", fantasyPoints: 28.9, statSummary: "139 YDS, TD, 4 REC" },
        { playerId: "phi-wr-1", playerName: "A.J. Brown", position: "WR", fantasyPoints: 19.8, statSummary: "7 REC, 98 YDS" },
        { playerId: "phi-wr-2", playerName: "DeVonta Smith", position: "WR", fantasyPoints: 10.6, statSummary: "5 REC, 56 YDS" },
        { playerId: "phi-te-1", playerName: "Dallas Goedert", position: "TE", fantasyPoints: 9.8, statSummary: "4 REC, 58 YDS" },
        { playerId: "phi-dst-1", playerName: "Eagles D/ST", position: "D/ST", fantasyPoints: 9.0, statSummary: "4 SK, 1 INT" },
        { playerId: "phi-k-1", playerName: "Jake Elliott", position: "K", fantasyPoints: 9.0, statSummary: "2/2 FG, 3/3 XP" },
      ],
    },
    {
      gameId: "nfl-2025-14-5",
      seasonYear,
      week,
      kickoffIso: `${seasonYear}-12-07T20:20:00-05:00`,
      kickoffDisplay: "Sun 8:20 PM ET",
      venue: "Levi's Stadium",
      network: "NBC",
      statusLabel: "Final",
      awayTeam: TEAMS.LAR,
      homeTeam: TEAMS.SF,
      awayReal: { q1: 7, q2: 10, q3: 3, q4: 10, ot: null, final: 30 },
      homeReal: { q1: 7, q2: 7, q3: 7, q4: 3, ot: null, final: 24 },
      awayFantasy: {
        QB: 22.1,
        RB: 24.4,
        WR: 39.2,
        TE: 8.6,
        "D/ST": 6.0,
        K: 11.0,
        total: 111.3,
      },
      homeFantasy: {
        QB: 19.5,
        RB: 26.8,
        WR: 25.4,
        TE: 16.4,
        "D/ST": 5.0,
        K: 6.0,
        total: 99.1,
      },
      awayPlayers: [
        { playerId: "lar-qb-1", playerName: "Matthew Stafford", position: "QB", fantasyPoints: 22.1, statSummary: "294 YDS, 3 TD" },
        { playerId: "lar-rb-1", playerName: "Kyren Williams", position: "RB", fantasyPoints: 24.4, statSummary: "114 YDS, TD, 4 REC" },
        { playerId: "lar-wr-1", playerName: "Puka Nacua", position: "WR", fantasyPoints: 25.7, statSummary: "9 REC, 127 YDS, TD" },
        { playerId: "lar-wr-2", playerName: "Cooper Kupp", position: "WR", fantasyPoints: 13.5, statSummary: "5 REC, 65 YDS" },
        { playerId: "lar-te-1", playerName: "Tyler Higbee", position: "TE", fantasyPoints: 8.6, statSummary: "4 REC, 46 YDS" },
        { playerId: "lar-dst-1", playerName: "Rams D/ST", position: "D/ST", fantasyPoints: 6.0, statSummary: "3 SK" },
        { playerId: "lar-k-1", playerName: "Joshua Karty", position: "K", fantasyPoints: 11.0, statSummary: "3/3 FG, 2/2 XP" },
      ],
      homePlayers: [
        { playerId: "sf-qb-1", playerName: "Brock Purdy", position: "QB", fantasyPoints: 19.5, statSummary: "248 YDS, 2 TD, INT" },
        { playerId: "sf-rb-1", playerName: "Christian McCaffrey", position: "RB", fantasyPoints: 26.8, statSummary: "98 YDS, TD, 6 REC" },
        { playerId: "sf-wr-1", playerName: "Deebo Samuel", position: "WR", fantasyPoints: 14.2, statSummary: "5 REC, 72 YDS" },
        { playerId: "sf-wr-2", playerName: "Jauan Jennings", position: "WR", fantasyPoints: 11.2, statSummary: "4 REC, 62 YDS" },
        { playerId: "sf-te-1", playerName: "George Kittle", position: "TE", fantasyPoints: 16.4, statSummary: "6 REC, 74 YDS, TD" },
        { playerId: "sf-dst-1", playerName: "49ers D/ST", position: "D/ST", fantasyPoints: 5.0, statSummary: "2 SK, 1 FR" },
        { playerId: "sf-k-1", playerName: "Jake Moody", position: "K", fantasyPoints: 6.0, statSummary: "1/1 FG, 3/3 XP" },
      ],
    },
    {
      gameId: "nfl-2025-14-6",
      seasonYear,
      week,
      kickoffIso: `${seasonYear}-12-08T20:15:00-05:00`,
      kickoffDisplay: "Mon 8:15 PM ET",
      venue: "NRG Stadium",
      network: "ESPN / ABC",
      statusLabel: "Final",
      awayTeam: TEAMS.DAL,
      homeTeam: TEAMS.HOU,
      awayReal: { q1: 3, q2: 7, q3: 7, q4: 3, ot: null, final: 20 },
      homeReal: { q1: 7, q2: 10, q3: 7, q4: 7, ot: null, final: 31 },
      awayFantasy: {
        QB: 17.8,
        RB: 14.2,
        WR: 28.4,
        TE: 10.1,
        "D/ST": 4.0,
        K: 8.0,
        total: 82.5,
      },
      homeFantasy: {
        QB: 23.7,
        RB: 24.9,
        WR: 33.1,
        TE: 11.4,
        "D/ST": 10.0,
        K: 7.0,
        total: 110.1,
      },
      awayPlayers: [
        { playerId: "dal-qb-1", playerName: "Dak Prescott", position: "QB", fantasyPoints: 17.8, statSummary: "238 YDS, 1 TD, INT" },
        { playerId: "dal-rb-1", playerName: "Rico Dowdle", position: "RB", fantasyPoints: 14.2, statSummary: "78 YDS, 4 REC" },
        { playerId: "dal-wr-1", playerName: "CeeDee Lamb", position: "WR", fantasyPoints: 21.6, statSummary: "8 REC, 106 YDS" },
        { playerId: "dal-wr-2", playerName: "Jalen Tolbert", position: "WR", fantasyPoints: 6.8, statSummary: "3 REC, 38 YDS" },
        { playerId: "dal-te-1", playerName: "Jake Ferguson", position: "TE", fantasyPoints: 10.1, statSummary: "5 REC, 51 YDS" },
        { playerId: "dal-dst-1", playerName: "Cowboys D/ST", position: "D/ST", fantasyPoints: 4.0, statSummary: "2 SK" },
        { playerId: "dal-k-1", playerName: "Brandon Aubrey", position: "K", fantasyPoints: 8.0, statSummary: "2/2 FG, 2/2 XP" },
      ],
      homePlayers: [
        { playerId: "hou-qb-1", playerName: "C.J. Stroud", position: "QB", fantasyPoints: 23.7, statSummary: "286 YDS, 3 TD" },
        { playerId: "hou-rb-1", playerName: "Joe Mixon", position: "RB", fantasyPoints: 24.9, statSummary: "119 YDS, 2 TD" },
        { playerId: "hou-wr-1", playerName: "Nico Collins", position: "WR", fantasyPoints: 22.8, statSummary: "7 REC, 118 YDS, TD" },
        { playerId: "hou-wr-2", playerName: "Tank Dell", position: "WR", fantasyPoints: 10.3, statSummary: "4 REC, 63 YDS" },
        { playerId: "hou-te-1", playerName: "Dalton Schultz", position: "TE", fantasyPoints: 11.4, statSummary: "5 REC, 64 YDS" },
        { playerId: "hou-dst-1", playerName: "Texans D/ST", position: "D/ST", fantasyPoints: 10.0, statSummary: "4 SK, 2 INT" },
        { playerId: "hou-k-1", playerName: "Ka'imi Fairbairn", position: "K", fantasyPoints: 7.0, statSummary: "1/1 FG, 4/4 XP" },
      ],
    },
  ];

  const gamesPlayed = Math.max(1, Math.min(week, 17));

  const realStandings: NflStandingsRowData[] = [
    // AFC North
    makeStandingRow("PIT", 1, 1, 10, 3, 0, 318, 236, 3, gamesPlayed),
    makeStandingRow("BAL", 2, -1, 9, 5, 0, 388, 312, 5, gamesPlayed),
    makeStandingRow("CIN", 3, 0, 5, 8, 0, 349, 362, 10, gamesPlayed),
    makeStandingRow("CLE", 4, 0, 3, 10, 0, 231, 336, 14, gamesPlayed),
    // AFC South
    makeStandingRow("HOU", 1, 0, 9, 5, 0, 324, 274, 4, gamesPlayed),
    makeStandingRow("IND", 2, 0, 6, 7, 0, 267, 294, 8, gamesPlayed),
    makeStandingRow("TEN", 3, 1, 3, 10, 0, 234, 342, 13, gamesPlayed),
    makeStandingRow("JAX", 4, -1, 3, 10, 0, 240, 355, 15, gamesPlayed),
    // AFC East
    makeStandingRow("BUF", 1, 0, 11, 2, 0, 396, 265, 2, gamesPlayed),
    makeStandingRow("MIA", 2, 0, 6, 7, 0, 265, 281, 9, gamesPlayed),
    makeStandingRow("NYJ", 3, 0, 3, 10, 0, 250, 311, 12, gamesPlayed),
    makeStandingRow("NE", 4, 0, 3, 10, 0, 221, 319, 16, gamesPlayed),
    // AFC West
    makeStandingRow("KC", 1, 0, 12, 1, 0, 314, 242, 1, gamesPlayed),
    makeStandingRow("LAC", 2, 0, 8, 5, 0, 281, 211, 6, gamesPlayed),
    makeStandingRow("DEN", 3, 0, 8, 5, 0, 305, 233, 7, gamesPlayed),
    makeStandingRow("LV", 4, 0, 2, 11, 0, 235, 352, 11, gamesPlayed),
    // NFC North
    makeStandingRow("DET", 1, 0, 12, 1, 0, 418, 241, 1, gamesPlayed),
    makeStandingRow("MIN", 2, 0, 11, 2, 0, 346, 243, 4, gamesPlayed),
    makeStandingRow("GB", 3, 0, 9, 4, 0, 355, 272, 6, gamesPlayed),
    makeStandingRow("CHI", 4, 0, 4, 9, 0, 254, 294, 13, gamesPlayed),
    // NFC South
    makeStandingRow("TB", 1, 1, 7, 6, 0, 363, 309, 5, gamesPlayed),
    makeStandingRow("ATL", 2, -1, 6, 7, 0, 284, 326, 9, gamesPlayed),
    makeStandingRow("NO", 3, 0, 5, 8, 0, 291, 308, 11, gamesPlayed),
    makeStandingRow("CAR", 4, 0, 3, 10, 0, 231, 376, 15, gamesPlayed),
    // NFC East
    makeStandingRow("PHI", 1, 0, 11, 2, 0, 344, 238, 2, gamesPlayed),
    makeStandingRow("WAS", 2, 0, 8, 5, 0, 368, 294, 7, gamesPlayed),
    makeStandingRow("DAL", 3, 0, 5, 8, 0, 271, 362, 12, gamesPlayed),
    makeStandingRow("NYG", 4, 0, 2, 11, 0, 198, 306, 16, gamesPlayed),
    // NFC West
    makeStandingRow("SEA", 1, 0, 8, 5, 0, 301, 282, 3, gamesPlayed),
    makeStandingRow("LAR", 2, 1, 7, 6, 0, 298, 314, 8, gamesPlayed),
    makeStandingRow("ARI", 3, -1, 6, 7, 0, 287, 291, 10, gamesPlayed),
    makeStandingRow("SF", 4, 0, 6, 7, 0, 308, 297, 14, gamesPlayed),
  ];

  const fantasyStandings: NflStandingsRowData[] = [
    // AFC North
    makeStandingRow("BAL", 1, 0, 11, 3, 0, 1624.5, 1388.2, 2, gamesPlayed),
    makeStandingRow("CIN", 2, 1, 9, 4, 0, 1512.8, 1419.4, 4, gamesPlayed),
    makeStandingRow("PIT", 3, -1, 8, 5, 0, 1344.2, 1296.0, 6, gamesPlayed),
    makeStandingRow("CLE", 4, 0, 4, 9, 0, 1118.6, 1348.5, 14, gamesPlayed),
    // AFC South
    makeStandingRow("HOU", 1, 0, 9, 5, 0, 1446.1, 1312.9, 5, gamesPlayed),
    makeStandingRow("IND", 2, 0, 6, 7, 0, 1244.0, 1298.7, 9, gamesPlayed),
    makeStandingRow("JAX", 3, 1, 4, 9, 0, 1168.4, 1386.2, 12, gamesPlayed),
    makeStandingRow("TEN", 4, -1, 3, 10, 0, 1094.7, 1364.1, 15, gamesPlayed),
    // AFC East
    makeStandingRow("BUF", 1, 0, 12, 1, 0, 1698.4, 1294.6, 1, gamesPlayed),
    makeStandingRow("MIA", 2, 0, 7, 6, 0, 1318.5, 1272.3, 8, gamesPlayed),
    makeStandingRow("NYJ", 3, 0, 4, 9, 0, 1188.9, 1310.4, 11, gamesPlayed),
    makeStandingRow("NE", 4, 0, 2, 11, 0, 1042.3, 1352.8, 16, gamesPlayed),
    // AFC West
    makeStandingRow("KC", 1, 0, 10, 3, 0, 1482.6, 1284.1, 3, gamesPlayed),
    makeStandingRow("DEN", 2, 1, 8, 5, 0, 1336.4, 1228.5, 7, gamesPlayed),
    makeStandingRow("LAC", 3, -1, 6, 7, 0, 1268.2, 1240.9, 10, gamesPlayed),
    makeStandingRow("LV", 4, 0, 3, 10, 0, 1134.8, 1402.0, 13, gamesPlayed),
    // NFC North
    makeStandingRow("DET", 1, 0, 12, 1, 0, 1742.6, 1268.4, 1, gamesPlayed),
    makeStandingRow("MIN", 2, 0, 10, 3, 0, 1538.2, 1294.0, 3, gamesPlayed),
    makeStandingRow("GB", 3, 0, 9, 4, 0, 1492.7, 1318.5, 5, gamesPlayed),
    makeStandingRow("CHI", 4, 0, 4, 9, 0, 1196.4, 1362.1, 13, gamesPlayed),
    // NFC South
    makeStandingRow("TB", 1, 0, 8, 5, 0, 1510.3, 1392.4, 6, gamesPlayed),
    makeStandingRow("ATL", 2, 0, 6, 7, 0, 1322.8, 1384.6, 9, gamesPlayed),
    makeStandingRow("NO", 3, 0, 5, 8, 0, 1276.1, 1344.2, 11, gamesPlayed),
    makeStandingRow("CAR", 4, 0, 2, 11, 0, 1084.5, 1478.9, 16, gamesPlayed),
    // NFC East
    makeStandingRow("PHI", 1, 0, 11, 2, 0, 1584.9, 1254.2, 2, gamesPlayed),
    makeStandingRow("WAS", 2, 0, 9, 4, 0, 1504.2, 1342.8, 4, gamesPlayed),
    makeStandingRow("DAL", 3, 0, 4, 9, 0, 1218.7, 1446.3, 12, gamesPlayed),
    makeStandingRow("NYG", 4, 0, 2, 11, 0, 1024.6, 1372.5, 15, gamesPlayed),
    // NFC West
    makeStandingRow("LAR", 1, 1, 8, 5, 0, 1412.4, 1348.2, 7, gamesPlayed),
    makeStandingRow("SF", 2, -1, 7, 6, 0, 1398.6, 1332.9, 8, gamesPlayed),
    makeStandingRow("SEA", 3, 0, 6, 7, 0, 1310.5, 1328.4, 10, gamesPlayed),
    makeStandingRow("ARI", 4, 0, 5, 8, 0, 1264.1, 1354.7, 14, gamesPlayed),
  ];

  return {
    seasonYear,
    week,
    seasonOptions: [2025, 2024, 2023],
    weekOptions: Array.from({ length: 18 }, (_, i) => i + 1),
    matchups,
    realStandings,
    fantasyStandings,
  };
}

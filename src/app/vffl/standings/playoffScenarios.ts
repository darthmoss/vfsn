import type { H2HStandingsRow } from "./mockData";
import { getPlayoffStartWeek, type PlayoffMatchupRecord } from "./playoffs";

export type ScenarioRaceType = "BYE" | "PLAYOFFS";

export type ScenarioStatusTag =
  | "Win & Bye"
  | "Win & In"
  | "Controls Destiny"
  | "Needs Help"
  | "Longshot";

export interface UpcomingOpponent {
  week: number;
  opponentManagerId: number;
  opponentTeamName: string;
  opponentStanding: number;
  opponentRecord: string;
}

export interface TiebreakerComparison {
  rivalManagerId: number;
  rivalTeamName: string;
  rivalStanding: number;
  /** Positive = this team leads rival in PF; negative = this team trails. */
  pfDiff: number;
  rivalPointsFor: number;
}

export interface TeamPlayoffScenario {
  managerId: number;
  standing: number;
  teamName: string;
  managerName: string;
  record: string;
  pointsFor: number;
  raceType: ScenarioRaceType;
  statusTag: ScenarioStatusTag;
  upcomingMatchups: UpcomingOpponent[];
  /** Primary path to clinch (usually the win / win-out scenario). */
  primaryPath: string;
  /** Optional fallback path (e.g. if they lose / go 1-1). */
  secondaryPath: string | null;
  /** Direct PF tiebreaker comparisons against rivals they can tie at the cutoff. */
  tiebreakers: TiebreakerComparison[];
}

export interface PlayoffScenarioSummary {
  seasonYear: number;
  completedWeek: number;
  lastRegWeek: number;
  weeksRemaining: number;
  openByeSpots: number;
  openPlayoffSpots: number;
  byeHeadline: string | null;
  bubbleHeadline: string | null;
  byeRace: TeamPlayoffScenario[];
  playoffBubble: TeamPlayoffScenario[];
}

interface TeamState {
  idx: number;
  managerId: number;
  standing: number;
  teamName: string;
  managerName: string;
  wins: number;
  losses: number;
  ties: number;
  effWins: number;
  pointsFor: number;
  record: string;
}

interface SimGame {
  week: number;
  homeIdx: number;
  awayIdx: number;
}

interface OutcomeEval {
  mask: number;
  teamWinsAdded: number;
  status: "CLEAN_IN" | "TIE" | "OUT";
  /** True if team finishes inside top-K using current PF as tiebreaker. */
  inWithCurrentPf: boolean;
  /** Rivals tied with this team at the exact same final win total when status === "TIE". */
  tiedRivalIdxs: number[];
  /** Number of spots available among the tied group (1 .. tiedRivalIdxs.length). */
  spotsForTiedGroup: number;
  /** Final effective win total for this team in this outcome. */
  finalEffWins: number;
}

function formatRecord(wins: number, losses: number, ties: number): string {
  return ties > 0 ? `${wins}-${losses}-${ties}` : `${wins}-${losses}`;
}

function formatFinalRecord(team: TeamState, winsAdded: number, gamesPlayed: number): string {
  const finalWins = team.wins + winsAdded;
  const finalLosses = team.losses + (gamesPlayed - winsAdded);
  return formatRecord(finalWins, finalLosses, team.ties);
}

function formatPts(val: number): string {
  return Math.abs(val).toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function formatList(items: string[], conjunction: "and" | "or" = "and"): string {
  if (items.length === 0) return "";
  if (items.length === 1) return items[0];
  if (items.length === 2) return `${items[0]} ${conjunction} ${items[1]}`;
  return `${items.slice(0, -1).join(", ")}, ${conjunction} ${items[items.length - 1]}`;
}

/**
 * Find single-game conditions (outside the team's own game(s)) that are ALWAYS true
 * across a non-empty subset of outcomes. Returns concise clauses like "Kenosha Kickers loses".
 */
function findForcedExternalConditions(
  outcomes: OutcomeEval[],
  ownGameIndices: Set<number>,
  games: SimGame[],
  teams: TeamState[],
  teamIdx: number,
  infinitive = false
): string[] {
  if (outcomes.length === 0) return [];
  const forced: string[] = [];

  for (let g = 0; g < games.length; g++) {
    if (ownGameIndices.has(g)) continue;
    let allHomeWin = true;
    let allAwayWin = true;
    for (const o of outcomes) {
      const homeWon = ((o.mask >> g) & 1) === 1;
      if (homeWon) allAwayWin = false;
      else allHomeWin = false;
      if (!allHomeWin && !allAwayWin) break;
    }

    if (allHomeWin || allAwayWin) {
      const game = games[g];
      const winner = teams[allHomeWin ? game.homeIdx : game.awayIdx];
      const loser = teams[allHomeWin ? game.awayIdx : game.homeIdx];
      const loseVerb = infinitive ? "lose" : "loses";
      const winVerb = infinitive ? "win" : "wins";
      // Phrase relative to the higher-seeded / contending team (the one losing usually reads clearest)
      if (loser.standing < winner.standing || loser.effWins >= teams[teamIdx].effWins) {
        forced.push(`${loser.teamName} ${loseVerb}`);
      } else {
        forced.push(`${winner.teamName} ${winVerb}`);
      }
    }
  }

  return forced;
}

/**
 * Find a single external team losing (or winning) that by itself guarantees CLEAN_IN
 * within a given personal-outcome bucket (e.g., "if Cooper's Troopers loses").
 */
function findSingleHelpCleanClinchers(
  bucket: OutcomeEval[],
  ownGameIndices: Set<number>,
  games: SimGame[],
  teams: TeamState[],
  teamIdx: number
): string[] {
  const helpers: string[] = [];
  for (let g = 0; g < games.length; g++) {
    if (ownGameIndices.has(g)) continue;
    const homeOutcomes = bucket.filter((o) => ((o.mask >> g) & 1) === 1);
    const awayOutcomes = bucket.filter((o) => ((o.mask >> g) & 1) === 0);

    if (homeOutcomes.length > 0 && homeOutcomes.every((o) => o.status === "CLEAN_IN")) {
      const loser = teams[games[g].awayIdx];
      const winner = teams[games[g].homeIdx];
      helpers.push(
        loser.effWins >= teams[teamIdx].effWins - 1
          ? `${loser.teamName} loses`
          : `${winner.teamName} wins`
      );
    } else if (awayOutcomes.length > 0 && awayOutcomes.every((o) => o.status === "CLEAN_IN")) {
      const loser = teams[games[g].homeIdx];
      const winner = teams[games[g].awayIdx];
      helpers.push(
        loser.effWins >= teams[teamIdx].effWins - 1
          ? `${loser.teamName} loses`
          : `${winner.teamName} wins`
      );
    }
  }
  return helpers;
}

function buildTiebreakerNote(
  team: TeamState,
  tiedRivals: TeamState[],
  spotsForTiedGroup: number
): string {
  if (tiedRivals.length === 0) return "via PF tiebreaker";

  const sorted = [...tiedRivals].sort((a, b) => b.pointsFor - a.pointsFor);
  const aheadOf = sorted.filter((r) => team.pointsFor >= r.pointsFor);
  const behind = sorted.filter((r) => team.pointsFor < r.pointsFor);

  if (behind.length === 0) {
    // Leads every tied rival
    const closest = aheadOf[0];
    const lead = team.pointsFor - closest.pointsFor;
    if (tiedRivals.length === 1) {
      return `holds a +${formatPts(lead)} PF edge over ${closest.teamName}`;
    }
    return `leads all tied contenders in PF (+${formatPts(lead)} over ${closest.teamName})`;
  }

  // How many rivals must this team beat in PF?
  // Total tied teams = 1 + tiedRivals.length; need to finish in top `spotsForTiedGroup`.
  // That means at most (spotsForTiedGroup - 1) rivals can finish ahead of this team.
  const maxRivalsAhead = Math.max(0, spotsForTiedGroup - 1);
  if (behind.length <= maxRivalsAhead) {
    // Currently INSIDE the tiebreaker cutoff!
    const closestBehind = aheadOf[0];
    if (closestBehind) {
      const cushion = team.pointsFor - closestBehind.pointsFor;
      return `holds a +${formatPts(cushion)} PF cushion over ${closestBehind.teamName}`;
    }
    return "currently holds the PF tiebreaker";
  }

  // Currently OUTSIDE the tiebreaker cutoff — identify the nearest target to pass
  // Need to pass at least (behind.length - maxRivalsAhead) of the teams ahead.
  const behindAsc = [...behind].sort((a, b) => a.pointsFor - b.pointsFor);
  const passCount = behind.length - maxRivalsAhead;
  const easiestTarget = behindAsc[Math.min(passCount - 1, behindAsc.length - 1)];
  const deficit = easiestTarget.pointsFor - team.pointsFor;
  return `trails ${easiestTarget.teamName} by ${formatPts(deficit)} PF`;
}

function evaluateTeamRace(
  team: TeamState,
  teams: TeamState[],
  games: SimGame[],
  cutoffK: number,
  raceType: ScenarioRaceType,
  weeksRemaining: number
): TeamPlayoffScenario | null {
  const totalMasks = 1 << games.length;
  const ownGames: { gameIdx: number; game: SimGame; isHome: boolean; opp: TeamState }[] = [];

  for (let g = 0; g < games.length; g++) {
    const game = games[g];
    if (game.homeIdx === team.idx) {
      ownGames.push({ gameIdx: g, game, isHome: true, opp: teams[game.awayIdx] });
    } else if (game.awayIdx === team.idx) {
      ownGames.push({ gameIdx: g, game, isHome: false, opp: teams[game.homeIdx] });
    }
  }
  const ownGameIndices = new Set(ownGames.map((og) => og.gameIdx));
  const ownGameCount = ownGames.length;

  const evaluations: OutcomeEval[] = [];
  let canMake = false;
  let alwaysCleanIn = true;

  for (let mask = 0; mask < totalMasks; mask++) {
    const finalWins = teams.map((t) => t.effWins);
    let teamWinsAdded = 0;

    for (let g = 0; g < games.length; g++) {
      const homeWon = ((mask >> g) & 1) === 1;
      const winnerIdx = homeWon ? games[g].homeIdx : games[g].awayIdx;
      finalWins[winnerIdx] += 1;
      if (winnerIdx === team.idx) teamWinsAdded += 1;
    }

    const myWins = finalWins[team.idx];
    let strictlyAhead = 0;
    const tiedRivalIdxs: number[] = [];

    for (let i = 0; i < teams.length; i++) {
      if (i === team.idx) continue;
      if (finalWins[i] > myWins) strictlyAhead += 1;
      else if (finalWins[i] === myWins) tiedRivalIdxs.push(i);
    }

    let status: OutcomeEval["status"];
    let inWithCurrentPf = false;
    let spotsForTiedGroup = 0;

    if (strictlyAhead + tiedRivalIdxs.length < cutoffK) {
      status = "CLEAN_IN";
      inWithCurrentPf = true;
    } else if (strictlyAhead >= cutoffK) {
      status = "OUT";
      inWithCurrentPf = false;
      alwaysCleanIn = false;
    } else {
      status = "TIE";
      alwaysCleanIn = false;
      spotsForTiedGroup = cutoffK - strictlyAhead;
      const tiedAheadPf = tiedRivalIdxs.filter(
        (rIdx) =>
          teams[rIdx].pointsFor > team.pointsFor ||
          (teams[rIdx].pointsFor === team.pointsFor && teams[rIdx].managerId < team.managerId)
      ).length;
      inWithCurrentPf = tiedAheadPf < spotsForTiedGroup;
    }

    if (status !== "OUT") canMake = true;

    evaluations.push({
      mask,
      teamWinsAdded,
      status,
      inWithCurrentPf,
      tiedRivalIdxs,
      spotsForTiedGroup,
      finalEffWins: myWins,
    });
  }

  // Skip teams already mathematically locked in or mathematically eliminated by schedule
  if (!canMake || alwaysCleanIn) {
    return null;
  }

  const upcomingMatchups: UpcomingOpponent[] = ownGames
    .sort((a, b) => a.game.week - b.game.week)
    .map((og) => ({
      week: og.game.week,
      opponentManagerId: og.opp.managerId,
      opponentTeamName: og.opp.teamName,
      opponentStanding: og.opp.standing,
      opponentRecord: og.opp.record,
    }));

  const targetNoun = raceType === "BYE" ? "a Bye" : "a playoff spot";
  const shortTarget = raceType === "BYE" ? "a Bye" : "in";

  // Collect all direct tiebreaker rivals across surviving TIE outcomes
  const rivalFreq = new Map<number, number>();
  for (const ev of evaluations) {
    if (ev.status === "TIE") {
      for (const rIdx of ev.tiedRivalIdxs) {
        rivalFreq.set(rIdx, (rivalFreq.get(rIdx) ?? 0) + 1);
      }
    }
  }

  const tiebreakers: TiebreakerComparison[] = Array.from(rivalFreq.entries())
    .sort((a, b) => {
      // Prioritize rivals with highest PF proximity / frequency
      const diffA = Math.abs(team.pointsFor - teams[a[0]].pointsFor);
      const diffB = Math.abs(team.pointsFor - teams[b[0]].pointsFor);
      return b[1] - a[1] || diffA - diffB;
    })
    .slice(0, 4)
    .map(([rIdx]) => ({
      rivalManagerId: teams[rIdx].managerId,
      rivalTeamName: teams[rIdx].teamName,
      rivalStanding: teams[rIdx].standing,
      pfDiff: Number((team.pointsFor - teams[rIdx].pointsFor).toFixed(2)),
      rivalPointsFor: Number(teams[rIdx].pointsFor.toFixed(2)),
    }));

  // --- Build paths and statusTag ---
  const winOutBucket = evaluations.filter((e) => e.teamWinsAdded === ownGameCount);
  const winOutCleanAll = winOutBucket.length > 0 && winOutBucket.every((e) => e.status === "CLEAN_IN");
  const winOutInWithCurrentPfAll =
    winOutBucket.length > 0 && winOutBucket.every((e) => e.inWithCurrentPf);
  const winOutSurviving = winOutBucket.filter((e) => e.status !== "OUT");

  const oppNames = upcomingMatchups.map((u) => u.opponentTeamName);
  const beatOppPhrase =
    oppNames.length === 1
      ? `vs. ${oppNames[0]}`
      : `vs. ${formatList(oppNames, "and")}`;

  let statusTag: ScenarioStatusTag;
  let primaryPath: string;
  let secondaryPath: string | null = null;

  if (winOutCleanAll) {
    statusTag = raceType === "BYE" ? "Win & Bye" : "Win & In";
    primaryPath =
      weeksRemaining === 1
        ? `Clinches ${targetNoun} with a win ${beatOppPhrase}.`
        : `Clinches ${targetNoun} by winning out (${beatOppPhrase}).`;
  } else if (winOutInWithCurrentPfAll) {
    statusTag = "Controls Destiny";
    const cleanSubset = winOutBucket.filter((e) => e.status === "CLEAN_IN");
    const tieSubset = winOutBucket.filter((e) => e.status === "TIE");
    const singleHelpers = findSingleHelpCleanClinchers(
      winOutBucket,
      ownGameIndices,
      games,
      teams,
      team.idx
    );
    const forcedClean =
      cleanSubset.length > 0
        ? findForcedExternalConditions(cleanSubset, ownGameIndices, games, teams, team.idx)
        : [];
    const tiedRivals = Array.from(
      new Set(tieSubset.flatMap((e) => e.tiedRivalIdxs))
    ).map((i) => teams[i]);
    const minSpots = Math.min(...tieSubset.map((e) => e.spotsForTiedGroup));
    const pfNote = buildTiebreakerNote(team, tiedRivals, minSpots);
    const finalRec = formatFinalRecord(team, ownGameCount, ownGameCount);

    if (singleHelpers.length > 0) {
      primaryPath = `Must ${weeksRemaining === 1 ? "win" : "win out"} ${beatOppPhrase} (${finalRec}) — clinches outright if ${formatList(singleHelpers.slice(0, 2), "or")}, or via PF tiebreaker (${pfNote}).`;
    } else if (forcedClean.length > 0 && cleanSubset.length > 0) {
      primaryPath = `Must ${weeksRemaining === 1 ? "win" : "win out"} ${beatOppPhrase} (${finalRec}) — clinches outright if ${formatList(forcedClean.slice(0, 2), "and")}, or via PF tiebreaker (${pfNote}).`;
    } else {
      primaryPath = `Must ${weeksRemaining === 1 ? "win" : "win out"} ${beatOppPhrase} (${finalRec}) — ${pfNote}.`;
    }
  } else {
    // Needs help and/or PF comeback even when winning out
    const forcedHelpInf = findForcedExternalConditions(
      winOutSurviving,
      ownGameIndices,
      games,
      teams,
      team.idx,
      true
    );
    const cleanSubset = winOutBucket.filter((e) => e.status === "CLEAN_IN");
    const tieSubset = winOutBucket.filter((e) => e.status === "TIE");
    const forcedClean =
      cleanSubset.length > 0
        ? findForcedExternalConditions(cleanSubset, ownGameIndices, games, teams, team.idx, false)
        : [];
    const tiedRivals = Array.from(
      new Set(tieSubset.flatMap((e) => e.tiedRivalIdxs))
    ).map((i) => teams[i]);
    const minSpots =
      tieSubset.length > 0 ? Math.min(...tieSubset.map((e) => e.spotsForTiedGroup)) : 1;
    const pfNote =
      tieSubset.length > 0 ? buildTiebreakerNote(team, tiedRivals, minSpots) : null;
    const finalRec = formatFinalRecord(team, ownGameCount, ownGameCount);

    // Check if Longshot: never in with current PF, and minimum PF needed to clear cutoff in any tie outcome > 75
    const anyInCurrentPf = evaluations.some((e) => e.inWithCurrentPf);
    let minPfNeeded = Infinity;
    for (const ev of tieSubset) {
      const rivalPfs = ev.tiedRivalIdxs
        .map((rIdx) => teams[rIdx].pointsFor)
        .sort((a, b) => b - a);
      const cutoffPf = rivalPfs[ev.spotsForTiedGroup - 1];
      if (cutoffPf !== undefined) {
        minPfNeeded = Math.min(minPfNeeded, Math.max(0, cutoffPf - team.pointsFor));
      }
    }

    statusTag =
      !anyInCurrentPf && cleanSubset.length === 0 && minPfNeeded > 75
        ? "Longshot"
        : "Needs Help";

    const winVerb = weeksRemaining === 1 ? `beat ${oppNames[0]}` : `win out (${beatOppPhrase})`;

    if (cleanSubset.length > 0 && forcedClean.length > 0) {
      const cleanClause = formatList(forcedClean.slice(0, 2), "and");
      if (pfNote) {
        primaryPath = `Must ${winVerb} (${finalRec}) — clinches outright if ${cleanClause}, or via PF tiebreaker (${pfNote}).`;
      } else {
        primaryPath = `Must ${winVerb} (${finalRec}) and have ${formatList(
          findForcedExternalConditions(cleanSubset, ownGameIndices, games, teams, team.idx, true).slice(0, 2),
          "and"
        )}.`;
      }
    } else if (forcedHelpInf.length > 0) {
      const helpClause = formatList(forcedHelpInf.slice(0, 2), "and");
      if (pfNote && cleanSubset.length === 0) {
        primaryPath = `Must ${winVerb} (${finalRec}) and have ${helpClause}, plus win PF tiebreaker (${pfNote}).`;
      } else if (pfNote) {
        primaryPath = `Must ${winVerb} (${finalRec}) and have ${helpClause} (${pfNote}).`;
      } else {
        primaryPath = `Must ${winVerb} (${finalRec}) and have ${helpClause}.`;
      }
    } else if (pfNote) {
      primaryPath = `Must ${winVerb} (${finalRec}) and win a PF tiebreaker (${pfNote}).`;
    } else {
      primaryPath = `Must ${winVerb} (${finalRec}) and get help across the division.`;
    }
  }

  // --- Secondary / fallback path (Loss when 1 wk left, or 1-1 when 2 wks left) ---
  if (ownGameCount >= 1) {
    const fallbackWins = ownGameCount - 1;
    const fallbackBucket = evaluations.filter((e) => e.teamWinsAdded === fallbackWins);
    const fallbackSurviving = fallbackBucket.filter((e) => e.status !== "OUT");

    if (fallbackSurviving.length > 0) {
      const fallbackRec = formatFinalRecord(team, fallbackWins, ownGameCount);
      const fallbackLabel =
        weeksRemaining === 1
          ? `With a loss (${fallbackRec})`
          : `At 1-1 (${fallbackRec})`;

      const fallbackCleanAll = fallbackBucket.every((e) => e.status === "CLEAN_IN");
      const fallbackCleanSubset = fallbackBucket.filter((e) => e.status === "CLEAN_IN");
      const fallbackTieSubset = fallbackBucket.filter((e) => e.status === "TIE");

      if (fallbackCleanAll) {
        secondaryPath = `${fallbackLabel}, still clinches ${targetNoun}.`;
      } else {
        const singleHelpers = findSingleHelpCleanClinchers(
          fallbackBucket,
          ownGameIndices,
          games,
          teams,
          team.idx
        );
        const forcedCleanFallback =
          fallbackCleanSubset.length > 0
            ? findForcedExternalConditions(fallbackCleanSubset, ownGameIndices, games, teams, team.idx, false)
            : [];
        const forcedHelp = findForcedExternalConditions(
          fallbackSurviving,
          ownGameIndices,
          games,
          teams,
          team.idx,
          false
        );
        const tiedRivals = Array.from(
          new Set(fallbackTieSubset.flatMap((e) => e.tiedRivalIdxs))
        ).map((i) => teams[i]);
        const minSpots =
          fallbackTieSubset.length > 0
            ? Math.min(...fallbackTieSubset.map((e) => e.spotsForTiedGroup))
            : 1;
        const pfNote =
          fallbackTieSubset.length > 0
            ? buildTiebreakerNote(team, tiedRivals, minSpots)
            : null;

        if (singleHelpers.length > 0) {
          secondaryPath = pfNote
            ? `${fallbackLabel}, still ${shortTarget} if ${formatList(singleHelpers.slice(0, 2), "or")} (or via PF tiebreaker — ${pfNote}).`
            : `${fallbackLabel}, still ${shortTarget} if ${formatList(singleHelpers.slice(0, 2), "or")}.`;
        } else if (fallbackCleanSubset.length > 0 && forcedCleanFallback.length > 0) {
          secondaryPath = pfNote
            ? `${fallbackLabel}, clinches if ${formatList(forcedCleanFallback.slice(0, 2), "and")} (otherwise ${pfNote}).`
            : `${fallbackLabel}, clinches if ${formatList(forcedCleanFallback.slice(0, 2), "and")}.`;
        } else if (forcedHelp.length > 0) {
          const helpClause = formatList(forcedHelp.slice(0, 2), "and");
          secondaryPath = pfNote
            ? `${fallbackLabel}, needs ${helpClause} (${pfNote}).`
            : `${fallbackLabel}, needs ${helpClause}.`;
        } else if (fallbackCleanSubset.length > 0 && pfNote) {
          secondaryPath = `${fallbackLabel}, still alive via help or PF tiebreaker (${pfNote}).`;
        } else if (pfNote) {
          secondaryPath = `${fallbackLabel}, drops to a ${fallbackRec} PF tiebreaker (${pfNote}).`;
        }
      }
    } else if (weeksRemaining === 1 && !winOutCleanAll) {
      secondaryPath = `Eliminated from ${raceType === "BYE" ? "Bye contention" : "playoffs"} with a loss.`;
    }
  }

  return {
    managerId: team.managerId,
    standing: team.standing,
    teamName: team.teamName,
    managerName: team.managerName,
    record: team.record,
    pointsFor: Number(team.pointsFor.toFixed(2)),
    raceType,
    statusTag,
    upcomingMatchups,
    primaryPath,
    secondaryPath,
    tiebreakers,
  };
}

export interface BuildPlayoffScenariosInput {
  seasonYear: number;
  completedWeek: number;
  standingsRows: H2HStandingsRow[];
  remainingMatchups: PlayoffMatchupRecord[];
}

/**
 * Compute deterministic Bye-Week clinch scenarios and Playoff Bubble paths
 * for the final 1–2 weeks of the regular season.
 * Returns null outside that window or when no races remain undecided.
 */
export function buildPlayoffScenarios({
  seasonYear,
  completedWeek,
  standingsRows,
  remainingMatchups,
}: BuildPlayoffScenariosInput): PlayoffScenarioSummary | null {
  const lastRegWeek = getPlayoffStartWeek(seasonYear) - 1;
  const weeksRemaining = lastRegWeek - completedWeek;

  // Only show in the final 1–2 weeks of the regular season
  if (weeksRemaining < 1 || weeksRemaining > 2) {
    return null;
  }

  if (standingsRows.length === 0) {
    return null;
  }

  const teams: TeamState[] = standingsRows
    .filter((r) => r.managerId !== null)
    .map((r, idx) => {
      const wins = r.wins ?? 0;
      const losses = r.losses ?? 0;
      const ties = r.ties ?? 0;
      return {
        idx,
        managerId: r.managerId as number,
        standing: r.standing ?? idx + 1,
        teamName: (r.teamName ?? "Unknown Team").trim(),
        managerName: (r.managerName ?? "").trim(),
        wins,
        losses,
        ties,
        effWins: wins + ties * 0.5,
        pointsFor: r.pointsFor ?? 0,
        record: formatRecord(wins, losses, ties),
      };
    });

  const idxByManager = new Map<number, number>();
  for (const t of teams) {
    idxByManager.set(t.managerId, t.idx);
  }

  const games: SimGame[] = remainingMatchups
    .filter(
      (m) =>
        m.matchupType === "Regular Season" &&
        m.week > completedWeek &&
        m.week <= lastRegWeek &&
        m.homeManagerId !== null &&
        m.awayManagerId !== null
    )
    .map((m) => ({
      week: m.week,
      homeIdx: idxByManager.get(m.homeManagerId as number) ?? -1,
      awayIdx: idxByManager.get(m.awayManagerId as number) ?? -1,
    }))
    .filter((g) => g.homeIdx >= 0 && g.awayIdx >= 0);

  // Guard against missing schedule data or oversized bitmask (> 12 games)
  if (games.length === 0 || games.length > 12) {
    return null;
  }

  // Count how many teams have already mathematically clinched Bye (top-2) or Playoffs (top-6)
  // under the exact schedule
  const byeRace: TeamPlayoffScenario[] = [];
  const playoffBubble: TeamPlayoffScenario[] = [];

  // Pre-count locked-in teams across the exact schedule
  let lockedByes = 0;
  let lockedPlayoffs = 0;
  const totalMasks = 1 << games.length;

  for (const team of teams) {
    let alwaysTop2 = true;
    let alwaysTop6 = true;
    for (let mask = 0; mask < totalMasks; mask++) {
      const finalWins = teams.map((t) => t.effWins);
      for (let g = 0; g < games.length; g++) {
        const winnerIdx = ((mask >> g) & 1) === 1 ? games[g].homeIdx : games[g].awayIdx;
        finalWins[winnerIdx] += 1;
      }
      const myWins = finalWins[team.idx];
      let strictlyAhead = 0;
      let tied = 0;
      for (let i = 0; i < teams.length; i++) {
        if (i === team.idx) continue;
        if (finalWins[i] > myWins) strictlyAhead += 1;
        else if (finalWins[i] === myWins) tied += 1;
      }
      if (strictlyAhead + tied >= 2) alwaysTop2 = false;
      if (strictlyAhead + tied >= 6) alwaysTop6 = false;
      if (!alwaysTop2 && !alwaysTop6) break;
    }
    if (alwaysTop2) lockedByes += 1;
    if (alwaysTop6) lockedPlayoffs += 1;
  }

  const openByeSpots = Math.max(0, 2 - lockedByes);
  const openPlayoffSpots = Math.max(0, 6 - lockedPlayoffs);

  for (const team of teams) {
    if (openByeSpots > 0) {
      const byeScenario = evaluateTeamRace(
        team,
        teams,
        games,
        2,
        "BYE",
        weeksRemaining
      );
      if (byeScenario) byeRace.push(byeScenario);
    }

    if (openPlayoffSpots > 0) {
      const playoffScenario = evaluateTeamRace(
        team,
        teams,
        games,
        6,
        "PLAYOFFS",
        weeksRemaining
      );
      if (playoffScenario) playoffBubble.push(playoffScenario);
    }
  }

  if (byeRace.length === 0 && playoffBubble.length === 0) {
    return null;
  }

  const byeHeadline =
    byeRace.length > 0
      ? `${byeRace.length} ${byeRace.length === 1 ? "team" : "teams"} fighting for ${openByeSpots === 1 ? "the final Bye spot" : `${openByeSpots} Bye spots`}`
      : null;

  const bubbleHeadline =
    playoffBubble.length > 0
      ? `${playoffBubble.length} ${playoffBubble.length === 1 ? "team" : "teams"} alive for ${openPlayoffSpots === 1 ? "the final playoff spot" : `the final ${openPlayoffSpots} playoff spots`}`
      : null;

  return {
    seasonYear,
    completedWeek,
    lastRegWeek,
    weeksRemaining,
    openByeSpots,
    openPlayoffSpots,
    byeHeadline,
    bubbleHeadline,
    byeRace,
    playoffBubble,
  };
}

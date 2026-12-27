import type { Delivery, MatchResult, Score } from "@krikbuzz/shared";
export type { Delivery } from "@krikbuzz/shared";

export const teams = [
  {
    name: "Harbour Kites",
    players: [
      "Avi",
      "Neel",
      "Rohan",
      "Kabir",
      "Jai",
      "Samir",
      "Dev",
      "Anik",
      "Tej",
      "Om",
      "Ishan",
    ],
  },
  {
    name: "Hill Comets",
    players: [
      "Milan",
      "Zain",
      "Aryan",
      "Nikhil",
      "Yash",
      "Ved",
      "Rishi",
      "Kunal",
      "Adi",
      "Ravi",
      "Parth",
    ],
  },
];

function startInnings(batting: 0 | 1) {
  const team = teams[batting];
  const opposition = teams[1 - batting];
  return {
    team: team.name,
    runs: 0,
    extras: 0,
    wickets: 0,
    legalBalls: 0,
    striker: 0,
    nonStriker: 1,
    bowler: 0,
    freeHit: false,
    batters: team.players.map((name) => ({
      name,
      runs: 0,
      balls: 0,
      fours: 0,
      sixes: 0,
      out: false,
    })),
    bowlers: opposition.players
      .slice(-5)
      .map((name) => ({ name, legalBalls: 0, runs: 0, wickets: 0 })),
  };
}

type Innings = ReturnType<typeof startInnings>;

export interface Match {
  cycleId: number;
  seq: number;
  firstInnings: Innings | null;
  current: Innings;
  target: number | null;
}

export function createMatch(): Match {
  return {
    cycleId: 1,
    seq: 0,
    firstInnings: null,
    current: startInnings(0),
    target: null,
  };
}

export function strikeRate(runs: number, balls: number) {
  return balls ? (runs * 100) / balls : null;
}
export function economy(runs: number, legalBalls: number) {
  return legalBalls ? (runs * 6) / legalBalls : null;
}

export function scorecard({ runs, wickets, legalBalls }: Innings): Score {
  return {
    runs,
    wickets,
    legalBalls,
    overs: Math.floor(legalBalls / 6) + "." + (legalBalls % 6),
    runRate: economy(runs, legalBalls) ?? 0,
  };
}

function swapEnds(innings: Innings) {
  [innings.striker, innings.nonStriker] = [innings.nonStriker, innings.striker];
}

function result(first: Innings, second: Innings): MatchResult {
  if (second.runs > first.runs)
    return { winner: second.team, byWickets: 10 - second.wickets };
  if (first.runs > second.runs)
    return { winner: first.team, byRuns: first.runs - second.runs };
  return { winner: null };
}

export function applyDelivery(match: Match, delivery: Delivery) {
  const innings = structuredClone(match.current);
  const batter = innings.batters[innings.striker];
  const bowler = innings.bowlers[innings.bowler];
  const over = Math.floor(innings.legalBalls / 6) + 1;
  const noBall = typeof delivery === "object";
  const isLegal = delivery !== "wide" && !noBall;
  const extras = isLegal ? 0 : 1;
  let battingRuns = noBall
    ? delivery.noBall
    : typeof delivery === "number"
      ? delivery
      : 0;
  // The penalty can win the chase before the hit. Otherwise only boundaries
  // count in full once the winning run would have been completed.
  if (match.target !== null) {
    const needed = match.target - innings.runs - extras;
    if (needed === 0) battingRuns = 0;
    else if (needed === 1 && (battingRuns === 2 || battingRuns === 3))
      battingRuns = 1;
    else if (needed === 2 && battingRuns === 3) battingRuns = 2;
  }
  const totalRuns = battingRuns + extras;

  if (delivery === "wicket" && innings.freeHit)
    throw new Error("Wicket on free hit");

  innings.runs += totalRuns;
  innings.extras += extras;
  bowler.runs += totalRuns;
  batter.runs += battingRuns;
  if (delivery !== "wide") batter.balls++;
  if (battingRuns === 4) batter.fours++;
  if (battingRuns === 6) batter.sixes++;
  if (isLegal) {
    innings.legalBalls++;
    bowler.legalBalls++;
    innings.freeHit = false;
  }
  if (noBall) innings.freeHit = true;

  if (delivery === "wicket") {
    batter.out = true;
    bowler.wickets++;
    innings.wickets++;
    if (innings.wickets < 10) innings.striker = innings.wickets + 1;
  }

  const seq = match.seq + 1;
  const inningsNumber: 1 | 2 = match.firstInnings ? 2 : 1;
  const ball = {
    cycleId: match.cycleId,
    seq,
    innings: inningsNumber,
    over,
    batter: batter.name,
    bowler: bowler.name,
    delivery: noBall
      ? { noBall: battingRuns }
      : typeof delivery === "number"
        ? battingRuns
        : delivery,
    isLegal,
    battingRuns,
    extras,
    totalRuns,
    scoreAfter: scorecard(innings),
  };
  const chased = match.target !== null && innings.runs >= match.target;
  if (innings.wickets === 10 || innings.legalBalls === 120 || chased) {
    if (!match.firstInnings) {
      const state: Match = {
        ...match,
        seq,
        firstInnings: innings,
        current: startInnings(1),
        target: innings.runs + 1,
      };
      return { state, ball, completed: null };
    }
    const completed = {
      cycleId: match.cycleId,
      first: match.firstInnings,
      second: innings,
      result: result(match.firstInnings, innings),
    };
    const state = { ...createMatch(), cycleId: match.cycleId + 1, seq };
    return { state, ball, completed };
  }

  if (battingRuns % 2 === 1) swapEnds(innings);
  if (isLegal && innings.legalBalls % 6 === 0) {
    swapEnds(innings);
    // Five bowlers in order gives each at most four non-consecutive overs.
    innings.bowler = over % innings.bowlers.length;
  }
  return { state: { ...match, seq, current: innings }, ball, completed: null };
}

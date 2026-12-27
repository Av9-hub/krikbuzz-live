type Runs = 0 | 1 | 2 | 3 | 4 | 6;
export type Delivery = Runs | "wide" | "wicket" | { noBall: Runs };

export interface Score {
  runs: number;
  wickets: number;
  legalBalls: number;
  overs: string;
  runRate: number;
}

export interface MatchSummary {
  id: string;
  cycleId: number;
  lastSeq: number;
  status: "LIVE";
  innings: 1 | 2;
  target: number | null;
  score: Score;
}

export type MatchResult =
  | { winner: string; byRuns: number }
  | { winner: string; byWickets: number }
  | { winner: null };

export interface MatchBall {
  matchId: string;
  cycleId: number;
  seq: number;
  innings: 1 | 2;
  over: number;
  batter: string;
  bowler: string;
  delivery: Delivery;
  isLegal: boolean;
  battingRuns: number;
  extras: number;
  totalRuns: number;
  scoreAfter: Score;
  inningsEnded: boolean;
  commentary?: import("./ai.js").Commentary;
  result?: MatchResult;
}

export type MatchesResponse = { matches: MatchSummary[] };
export type SimulateResponse = { ball: MatchBall };
export type BallsResponse = { balls: (MatchBall & { createdAt: string })[] };

export type BallEvent = MatchBall & { type: "ball" };
export interface ReplayComplete {
  type: "replay_complete";
  matchId: string;
  lastSeq: number;
}

export interface InningsCard {
  team: string;
  score: Score;
  extras: number;
  batters: {
    name: string;
    runs: number;
    balls: number;
    fours: number;
    sixes: number;
    out: boolean;
    active: boolean;
    striking: boolean;
    strikeRate: number | null;
  }[];
  bowlers: {
    name: string;
    legalBalls: number;
    runs: number;
    wickets: number;
    economy: number | null;
    active: boolean;
  }[];
}
export interface MatchCard {
  lastSeq: number;
  cycleId: number;
  opponent: string;
  current: InningsCard;
  first: InningsCard | null;
  target: number | null;
}

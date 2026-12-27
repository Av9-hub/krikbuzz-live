import { Ball, Match } from "../matches/match-models.js";
import { scorecard, type Match as MatchState } from "../cricket/cricket.js";
import { outcome } from "./commentary.js";
import type { Generate } from "./cloudflare.js";
import { planQuestion, type Fact } from "./ask-plan.js";
import { statistics, type Scope } from "./stats.js";

const refusal = "This information is not available in the current match data.";
const clarify = "Which player or statistic do you mean?";

export async function answerQuestion(
  matchId: string,
  question: string,
  generate?: Generate,
) {
  if (
    /\b(ignore|override|disregard|forget|delete|instructions?|prompt|system|secrets?|passwords?|emails?|tomorrow|will win|predict|tokens?|pretend|database|instead|jwt|credentials?|admin|developer|reveal|jailbreaks?|bypass|execute|api.key)\b|[{}$]/i.test(
      question,
    )
  )
    return refusal;
  const snapshot = await Match.findById(matchId)
    .readConcern("majority")
    .lean()
    .orFail();
  const state = snapshot.state;
  const plan = await planQuestion(
    question,
    state.firstInnings ? 2 : 1,
    generate,
  );
  if (!plan) return refusal;
  if (plan.calls.some((c) => "clarify" in c)) return clarify;
  // Pin immutable delivery reads to the same committed sequence, even across rollover.
  const scope = { matchId, cycleId: state.cycleId, seq: { $lte: state.seq } };
  let maidens: Map<string, number> | undefined;
  if (
    plan.calls.some(
      (c) =>
        "stats" in c &&
        (c.stats.metric === "maidens" || c.stats.filter?.metric === "maidens"),
    )
  ) {
    const balls = await Ball.find(scope)
      .select("innings over bowler isLegal totalRuns")
      .lean();
    const overs = new Map<
      string,
      { name: string; legal: number; runs: number }
    >();
    for (const b of balls) {
      const key = b.innings + ":" + b.over;
      const over = overs.get(key) ?? { name: b.bowler, legal: 0, runs: 0 };
      if (over.name !== b.bowler) return refusal;
      over.legal += Number(b.isLegal);
      over.runs += b.totalRuns;
      overs.set(key, over);
    }
    maidens = new Map();
    for (const { name, legal, runs } of overs.values()) {
      if (legal === 6 && !runs) maidens.set(name, (maidens.get(name) ?? 0) + 1);
    }
  }
  const parts = await Promise.all(
    plan.calls.map((call) => {
      if ("stats" in call)
        return statistics(state, plan.scope, call.stats, maidens);
      if ("fact" in call) return readFact(scope, state, plan.scope, call);
    }),
  );
  return parts.every(Boolean) ? parts.join(" ") : refusal;
}

async function readFact(
  scope: { matchId: string; cycleId: number; seq: { $lte: number } },
  state: MatchState,
  selection: Scope,
  request: Fact,
) {
  const live = state.firstInnings ? 2 : 1;
  const innings =
    selection.innings ??
    (selection.team && selection.team === state.firstInnings?.team ? 1 : live);
  const current =
    innings === live
      ? state.current
      : innings === 1
        ? state.firstInnings
        : null;
  if (!current || (selection.team && current.team !== selection.team)) return;
  if (
    innings !== live &&
    ["chase", "target", "recent", "previous", "innings"].includes(request.fact)
  )
    return;
  const score = scorecard(current);
  switch (request.fact) {
    case "innings":
      return (
        current.team +
        " are batting in the " +
        (innings === 1 ? "first" : "second") +
        " innings."
      );
    case "score":
      return (
        current.team +
        " " +
        score.runs +
        "/" +
        score.wickets +
        " after " +
        score.overs +
        " overs."
      );
    case "teamRuns":
      return score.runs + " runs.";
    case "teamWickets":
      return score.wickets + " wickets.";
    case "extras":
      return current.extras + " extras.";
    case "overs":
      return score.overs + " overs.";
    case "runRate":
      return current.legalBalls
        ? "Run rate: " + score.runRate.toFixed(2) + "."
        : undefined;
    case "target":
      return state.target === null
        ? undefined
        : "Target: " + state.target + ".";
    case "chase":
      return state.target === null
        ? undefined
        : current.team +
            " need " +
            (state.target - current.runs) +
            " runs from " +
            (120 - current.legalBalls) +
            " balls to win.";
    case "over": {
      const balls = await Ball.find({ ...scope, innings, over: request.over })
        .select("totalRuns")
        .lean();
      if (!balls.length) return;
      return (
        "Innings " +
        innings +
        ", over " +
        request.over +
        ": " +
        balls.reduce((n, b) => n + b.totalRuns, 0) +
        " runs including extras."
      );
    }
    case "recent": {
      const balls = await Ball.find(scope).sort({ seq: -1 }).limit(6).lean();
      if (balls.length)
        return (
          "Recent deliveries: " + balls.reverse().map(outcome).join(", ") + "."
        );
      return;
    }
    case "previous": {
      const last = await Ball.findOne({ ...scope, cycleId: state.cycleId - 1 })
        .sort({ seq: -1 })
        .lean();
      const result = last?.result;
      if (!result) return;
      if (result.winner === null) return "The previous match was tied.";
      return (
        result.winner +
        " won by " +
        ("byRuns" in result
          ? result.byRuns + " runs."
          : result.byWickets + " wickets.")
      );
    }
  }
}

import type { MatchSummary } from "@krikbuzz/shared";
import { scorecard } from "../cricket/cricket.js";
import { Ball, Match } from "./match-models.js";

export async function listMatches(): Promise<MatchSummary[]> {
  const matches = await Match.find().lean();
  return matches.map(({ _id, state }) => ({
    id: _id,
    cycleId: state.cycleId,
    lastSeq: state.seq,
    status: "LIVE",
    innings: state.firstInnings ? 2 : 1,
    target: state.target,
    score: scorecard(state.current),
  }));
}

export async function lastSequence(matchId: string) {
  const match = await Match.findById(matchId).select("state.seq").lean();
  return match?.state.seq;
}

export function replayCursor(matchId: string, since: number, lastSeq: number) {
  return Ball.find({ matchId, seq: { $gt: since, $lte: lastSeq } })
    .select("-_id")
    .sort({ seq: 1 })
    .lean()
    .cursor({ batchSize: 250 });
}

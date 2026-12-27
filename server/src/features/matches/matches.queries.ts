import { z } from "zod";
import type { MatchCard, InningsCard, MatchSummary } from "@krikbuzz/shared";
import { teams, scorecard, economy, strikeRate } from "../cricket/cricket.js";
import { Ball, Match } from "./match-models.js";

export const cursor = z
  .string()
  .regex(/^\d+$/)
  .transform(Number)
  .pipe(z.number().int().nonnegative());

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
  const match = await Match.findById(matchId)
    .readConcern("majority")
    .select("state.seq")
    .lean();
  return match?.state.seq;
}

export function replayCursor(
  matchId: string,
  since: number,
  lastSeq: number,
  includeCreatedAt = true,
) {
  return Ball.find({ matchId, seq: { $gt: since, $lte: lastSeq } })
    .readConcern("majority")
    .select(includeCreatedAt ? "-_id" : "-_id -createdAt")
    .sort({ seq: 1 })
    .lean()
    .cursor({ batchSize: 250 });
}

function inningsCard(
  i: Parameters<typeof scorecard>[0],
  live: boolean,
): InningsCard {
  return {
    team: i.team,
    score: scorecard(i),
    extras: i.extras,
    batters: i.batters.map(
      ({ name, runs, balls, fours, sixes, out }, index) => ({
        name,
        runs,
        balls,
        strikeRate: strikeRate(runs, balls),
        fours,
        sixes,
        out,
        active: live && (index === i.striker || index === i.nonStriker),
        striking: live && index === i.striker,
      }),
    ),
    bowlers: i.bowlers.map(({ name, legalBalls, runs, wickets }, index) => ({
      name,
      legalBalls,
      runs,
      wickets,
      economy: economy(runs, legalBalls),
      active: live && index === i.bowler,
    })),
  };
}
export async function matchCard(id: string): Promise<MatchCard | null> {
  const match = await Match.findById(id).readConcern("majority").lean();
  if (!match) return null;
  const { seq, cycleId, current, firstInnings, target } = match.state;
  return {
    lastSeq: seq,
    cycleId,
    target,
    opponent: teams[firstInnings ? 0 : 1].name,
    current: inningsCard(current, true),
    first: firstInnings ? inningsCard(firstInnings, false) : null,
  };
}

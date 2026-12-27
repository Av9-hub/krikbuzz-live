import type { MatchBall } from "@krikbuzz/shared";
import { CommentaryJob, fallback } from "../ai/commentary.js";
import { Prediction, settlePredictions } from "../predictions/predictions.js";
import mongoose, { type ClientSession } from "mongoose";
import {
  applyDelivery,
  createMatch,
  type Match as MatchState,
} from "../cricket/cricket.js";
import { generateDelivery } from "../cricket/delivery.js";
import { Ball, Match, MatchCycle, Over } from "./match-models.js";

const matchId = "demo";
// Leave time for timer jitter and the database commit within the 3s target.
export const deliveryIntervalMs = 2700;
const transactionOptions = { writeConcern: { w: "majority" as const } };

async function startCycle(state: MatchState, session: ClientSession) {
  const key = { matchId, cycleId: state.cycleId };
  await new MatchCycle({ ...key, status: "LIVE", first: state.current }).save({
    session,
  });
  await new Over({ ...key, innings: 1, over: 1 }).save({ session });
}

export async function initializeDemo() {
  await Promise.all([
    Match.init(),
    MatchCycle.init(),
    Ball.init(),
    CommentaryJob.init(),
    Over.init(),
    Prediction.init(),
  ]);
  await mongoose.connection.transaction(async (session) => {
    if (await Match.exists({ _id: matchId }).session(session)) return;
    const state = createMatch();
    await new Match({ _id: matchId, state }).save({ session });
    await startCycle(state, session);
  }, transactionOptions);
}

async function updateOver(
  ball: ReturnType<typeof applyDelivery>["ball"],
  inningsEnded: boolean,
  session: ClientSession,
) {
  const { cycleId, innings, over, isLegal, totalRuns } = ball;
  const key = { matchId, cycleId, innings, over };
  const finished =
    inningsEnded || (isLegal && ball.scoreAfter.legalBalls % 6 === 0);
  // Return the previous status so even a wide locks an over exactly once.
  const previous = await Over.findOneAndUpdate(
    { ...key, status: { $in: ["OPEN", "LOCKED"] } },
    {
      $inc: { totalRuns, legalBalls: Number(isLegal) },
      status: finished ? "SETTLED" : "LOCKED",
    },
    { session, returnDocument: "before" },
  ).orFail();
  if (finished)
    await settlePredictions(key, previous.totalRuns + totalRuns, session);
  if (inningsEnded) {
    await Prediction.updateMany(
      { matchId, cycleId, innings, over: { $gt: over }, status: "PENDING" },
      { status: "VOID", points: 0, settledAt: new Date() },
      { session },
    );
    await Over.updateMany(
      { matchId, cycleId, innings, status: "OPEN" },
      { status: "VOID" },
      { session },
    );
    if (innings === 1)
      await new Over({ ...key, innings: 2, over: 1 }).save({ session });
  } else if (previous.status === "OPEN" && over < 20) {
    await new Over({ ...key, over: over + 1 }).save({ session });
  }
  return finished || previous.status === "OPEN";
}

async function commitDelivery(generate: typeof generateDelivery) {
  return mongoose.connection.transaction(async (session) => {
    const { state: before } = await Match.findById(matchId)
      .session(session)
      .lean()
      .orFail();
    const { state, ball, completed } = applyDelivery(
      before,
      generate(before.current.freeHit),
    );
    const inningsEnded =
      completed !== null || (ball.innings === 1 && state.firstInnings !== null);
    const saved = await Match.updateOne(
      { _id: matchId, "state.seq": before.seq },
      { state },
      { session },
    );
    if (!saved.matchedCount) throw new Error("Match state changed");

    const cycle = completed
      ? {
          first: completed.first,
          second: completed.second,
          result: completed.result,
          status: "COMPLETED",
        }
      : {
          first: state.firstInnings ?? state.current,
          second: state.firstInnings ? state.current : null,
        };
    const updated = await MatchCycle.updateOne(
      { matchId, cycleId: ball.cycleId, status: "LIVE" },
      cycle,
      { session },
    );
    if (!updated.matchedCount) throw new Error("Missing active cycle");
    const refresh = await updateOver(ball, inningsEnded, session);
    if (completed) await startCycle(state, session);
    const record = {
      matchId,
      ...ball,
      inningsEnded,
      result: completed?.result,
    };
    const scored = { ...record, commentary: fallback(record) };
    await new Ball(scored).save({ session });
    await new CommentaryJob({
      _id: matchId + ":" + ball.seq,
      matchId,
      ballSeq: ball.seq,
    }).save({ session });
    return { record: scored, refresh };
  }, transactionOptions);
}

export function createSimulator(
  generate = generateDelivery,
  publish?: (ball: MatchBall, refresh: boolean) => void,
) {
  let pending = Promise.resolve();
  function simulate() {
    const task = pending.then(async () => {
      const { record: ball, refresh } = await commitDelivery(generate);
      // Publish once, outside MongoDB retries and before the next queued delivery.
      publish?.(ball, refresh);
      return ball;
    });
    // The caller sees failures, but a failed write must not block later ticks.
    pending = task.then(
      () => {},
      () => {},
    );
    return task;
  }

  function start() {
    let busy = false;
    const timer = setInterval(async () => {
      if (busy) return;
      busy = true;
      try {
        await simulate();
      } catch {
        console.error(
          "Demo delivery failed. Will read committed state on next tick.",
        );
      } finally {
        busy = false;
      }
    }, deliveryIntervalMs);
    return () => clearInterval(timer);
  }
  return { simulate, start, drain: () => pending };
}

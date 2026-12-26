import mongoose from "mongoose";
import type { CommentaryEvent } from "@krikbuzz/shared";
import { Ball } from "../matches/match-models.js";
import { CommentaryJob, batchSize, generateLines } from "./commentary.js";
import type { Generate } from "./cloudflare.js";

const maxAttempts = 3;
export async function processBatch(
  generate: Generate,
  publish: (event: CommentaryEvent) => void,
) {
  const now = new Date();
  const expired = { status: "PROCESSING" as const, leaseUntil: { $lte: now } };
  await CommentaryJob.updateMany(
    { ...expired, attempts: { $gte: maxAttempts } },
    { status: "FAILED", lastError: "lease expired" },
  );
  const ready = {
    $or: [{ status: "PENDING" as const, nextRetryAt: { $lte: now } }, expired],
    attempts: { $lt: maxAttempts },
  };
  const rows = await CommentaryJob.find(ready)
    .sort({ nextRetryAt: 1 })
    .limit(batchSize)
    .lean();
  // Wait up to ten seconds for a full batch, even if no further balls arrive.
  if (
    !rows.length ||
    (rows.length < batchSize &&
      now.getTime() - rows[0].nextRetryAt.getTime() < 10000)
  )
    return;
  const jobs = [];
  for (const row of rows) {
    const job = await CommentaryJob.findOneAndUpdate(
      { _id: row._id, ...ready },
      {
        $inc: { attempts: 1 },
        status: "PROCESSING",
        leaseUntil: new Date(Date.now() + 30000),
      },
      { returnDocument: "after" },
    ).lean();
    if (job) jobs.push(job);
  }
  if (!jobs.length) return;
  const balls = await Ball.find({
    $or: jobs.map((j) => ({ matchId: j.matchId, seq: j.ballSeq })),
  })
    .sort({ seq: 1 })
    .lean();
  let lines = new Map<number, string>();
  let failure = "invalid output";
  try {
    if (balls.length) lines = await generateLines(balls, generate);
  } catch {
    failure = "provider unavailable";
  }
  for (const job of jobs) {
    const ball = balls.find(
      (b) => b.matchId === job.matchId && b.seq === job.ballSeq,
    );
    const text = lines.get(job.ballSeq);
    // The attempt number fences off late writes from a previous lease holder.
    const owner = {
      _id: job._id,
      status: "PROCESSING" as const,
      attempts: job.attempts,
    };
    if (!ball || !text) {
      await CommentaryJob.updateOne(owner, {
        status: job.attempts >= maxAttempts ? "FAILED" : "PENDING",
        lastError: failure,
        nextRetryAt: new Date(Date.now() + 30000 * job.attempts),
        $unset: { leaseUntil: 1 },
      });
      continue;
    }
    const event: CommentaryEvent = {
      type: "commentary",
      matchId: job.matchId,
      cycleId: ball.cycleId,
      ballSeq: job.ballSeq,
      commentary: { source: "ai", text },
    };
    const committed = await mongoose.connection.transaction(
      async (session) => {
        const saved = await CommentaryJob.updateOne(
          owner,
          { status: "COMPLETED", $unset: { leaseUntil: 1, lastError: 1 } },
          { session },
        );
        if (!saved.matchedCount) return false;
        await Ball.updateOne(
          { matchId: job.matchId, seq: job.ballSeq },
          { commentary: event.commentary },
          { session },
        ).orFail();
        return true;
      },
      { writeConcern: { w: "majority" } },
    );
    if (committed) publish(event);
  }
}

export function startCommentary(
  generate: Generate | undefined,
  publish: (event: CommentaryEvent) => void,
) {
  let active: Promise<void> | undefined;
  const timer = setInterval(() => {
    if (!generate || active) return;
    active = processBatch(generate, publish)
      .catch(() => {
        console.error(
          "Commentary worker failed. Unfinished leases will expire.",
        );
      })
      .finally(() => {
        active = undefined;
      });
  }, 1000);
  return () => {
    clearInterval(timer);
    return active;
  };
}

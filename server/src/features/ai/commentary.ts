import type { Generate } from "./cloudflare.js";
import { Schema, model } from "mongoose";
import type { MatchBall, Commentary } from "@krikbuzz/shared";

const schema = new Schema(
  {
    _id: { type: String, required: true },
    matchId: { type: String, required: true },
    ballSeq: { type: Number, required: true },
    status: {
      type: String,
      enum: ["PENDING", "PROCESSING", "COMPLETED", "FAILED"],
      default: "PENDING",
    },
    attempts: { type: Number, default: 0 },
    nextRetryAt: { type: Date, default: Date.now },
    leaseUntil: Date,
    lastError: String,
  },
  { collection: "aiJobs", versionKey: false },
);
schema.index({ status: 1, nextRetryAt: 1 });
schema.index({ status: 1, leaseUntil: 1 });
export const CommentaryJob = model("CommentaryJob", schema);

const runs = [
  "no runs",
  "one run",
  "two runs",
  "three runs",
  "four",
  "",
  "six",
];
export function outcome(ball: MatchBall) {
  if (ball.delivery === "wide") return "wide";
  if (ball.delivery === "wicket") return "wicket";
  if (!ball.isLegal)
    return ball.battingRuns
      ? "no-ball plus " + runs[ball.battingRuns]
      : "no-ball";
  return ball.battingRuns === 0 ? "dot ball" : runs[ball.battingRuns];
}
export function fallback(ball: MatchBall): Commentary {
  return {
    source: "fallback",
    text: ball.bowler + " to " + ball.batter + ": " + outcome(ball) + ".",
  };
}

// The schema and local check share the same permitted vocabulary.
// Names come from the fixed cricket roster, never from user input.
function linePattern(ball: MatchBall) {
  const event = outcome(ball);
  const player =
    ball.delivery === "wicket" || !ball.isLegal ? ball.bowler : ball.batter;
  const verbs =
    event === "wide"
      ? "bowls a|sends down a"
      : event === "wicket"
        ? "takes a|claims a"
        : !ball.isLegal
          ? "bowls a|delivers a"
          : event === "dot ball"
            ? "faces a|plays a"
            : "scores|gets|adds";
  return "^" + player + " (" + verbs + ") " + event + "[.!]$";
}

export const batchSize = 4;
export async function generateLines(balls: MatchBall[], generate: Generate) {
  const input = balls.map((ball, i) => {
    const player =
      !ball.isLegal || ball.delivery === "wicket" ? ball.bowler : ball.batter;
    return i + 1 + " " + player + " " + outcome(ball);
  });
  const properties = Object.fromEntries(
    balls.map((b, i) => [
      String(i + 1),
      { type: "string", pattern: linePattern(b) },
    ]),
  );
  const raw = await generate(
    "Write one concise factual cricket commentary sentence per row in a JSON object keyed by ID. Follow each pattern exactly.",
    input.join("\n"),
    100,
    {
      type: "object",
      properties,
      required: Object.keys(properties),
      additionalProperties: false,
    },
  );
  const rows: unknown = JSON.parse(raw);
  const accepted = new Map<number, string>();
  if (!rows || typeof rows !== "object" || Array.isArray(rows)) return accepted;
  // JSON.parse keeps the last duplicate. Count decoded keys, including escaped IDs.
  const keys = Array.from(
    raw.matchAll(/("(?:\\.|[^"\\])*")\s*:/g),
    (m) => JSON.parse(m[1]) as string,
  );
  balls.forEach((ball, i) => {
    const key = String(i + 1);
    if (keys.filter((k) => k === key).length !== 1) return;
    const line = (rows as Record<string, unknown>)[key];
    if (typeof line === "string" && new RegExp(linePattern(ball)).test(line))
      accepted.set(ball.seq, line);
  });
  return accepted;
}

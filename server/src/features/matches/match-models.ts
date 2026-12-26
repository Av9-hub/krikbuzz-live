import type { MatchBall } from "@krikbuzz/shared";
import { model, Schema } from "mongoose";
import type { Match as MatchState } from "../cricket/cricket.js";

// Store the engine snapshot intact. Only the simulator writes it.
export const Match = model(
  "Match",
  new Schema<{ _id: string; state: MatchState }>(
    {
      _id: String,
      state: { type: Schema.Types.Mixed, required: true },
    },
    { timestamps: true },
  ),
);

const cycleKey = {
  matchId: { type: String, required: true },
  cycleId: { type: Number, required: true },
};
const overKey = {
  ...cycleKey,
  innings: { type: Number, required: true, enum: [1, 2] },
  over: { type: Number, required: true, min: 1, max: 20 },
};

const cycleSchema = new Schema(
  {
    ...cycleKey,
    status: { type: String, enum: ["LIVE", "COMPLETED"], required: true },
    first: Schema.Types.Mixed,
    second: Schema.Types.Mixed,
    result: Schema.Types.Mixed,
  },
  { timestamps: true, collection: "matchCycles" },
);
cycleSchema.index({ matchId: 1, cycleId: 1 }, { unique: true });
export const MatchCycle = model("MatchCycle", cycleSchema);

const ballSchema = new Schema<MatchBall & { createdAt: Date }>(
  {
    ...overKey,
    seq: { type: Number, required: true, min: 1 },
    batter: String,
    bowler: String,
    delivery: { type: Schema.Types.Mixed, required: true },
    isLegal: Boolean,
    battingRuns: Number,
    extras: Number,
    totalRuns: Number,
    scoreAfter: { type: Schema.Types.Mixed, required: true },
    inningsEnded: Boolean,
    commentary: { type: Schema.Types.Mixed },
    result: Schema.Types.Mixed,
  },
  { timestamps: { createdAt: true, updatedAt: false }, versionKey: false },
);
ballSchema.index({ matchId: 1, seq: 1 }, { unique: true });
ballSchema.index({ matchId: 1, cycleId: 1, innings: 1, over: 1, seq: 1 });
export const Ball = model("Ball", ballSchema);

const overSchema = new Schema(
  {
    ...overKey,
    totalRuns: { type: Number, default: 0 },
    predictionCount: { type: Number, default: 0 },
    legalBalls: { type: Number, default: 0 },
    status: {
      type: String,
      enum: ["OPEN", "LOCKED", "SETTLED", "VOID"],
      default: "OPEN",
    },
  },
  { timestamps: true },
);
overSchema.index(
  { matchId: 1, cycleId: 1, innings: 1, over: 1 },
  { unique: true },
);
export const Over = model("Over", overSchema);

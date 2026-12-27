import mongoose, { model, Schema, type ClientSession } from "mongoose";
import type {
  RecentPrediction,
  Bucket,
  PredictionRequest,
  Leaderboard,
  PredictionWindow,
} from "@krikbuzz/shared";
import { Match, Over } from "../matches/match-models.js";

export const buckets = ["0-5", "6-10", "11+"] as const;
const schema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, required: true },
    matchId: { type: String, required: true },
    cycleId: { type: Number, required: true },
    innings: { type: Number, required: true },
    over: { type: Number, required: true },
    bucket: { type: String, enum: buckets, required: true },
    status: {
      type: String,
      enum: ["PENDING", "SETTLED", "VOID"],
      default: "PENDING",
    },
    points: { type: Number, default: 0 },
    settledAt: Date,
  },
  { timestamps: true },
);
schema.index(
  { userId: 1, matchId: 1, cycleId: 1, innings: 1, over: 1 },
  { unique: true },
);
schema.index({ matchId: 1, cycleId: 1, innings: 1, over: 1, status: 1 });
schema.index({ matchId: 1, cycleId: 1, status: 1, userId: 1 });
export const Prediction = model("Prediction", schema);

// Two overs can be pending at once. Keep the previous result visible too.
export async function recentPredictions(
  matchId: string,
  userId: string,
): Promise<RecentPrediction[]> {
  return Prediction.find({ matchId, userId })
    .readConcern("majority")
    .sort({ cycleId: -1, innings: -1, over: -1 })
    .limit(3)
    .select("-_id cycleId innings over bucket status points")
    .lean();
}

export async function readPrediction(
  matchId: string,
  userId: string,
  window: PredictionWindow,
) {
  const pick = await Prediction.findOne({ matchId, userId, ...window }).lean();
  return pick ? { ...window, bucket: pick.bucket, status: pick.status } : null;
}

export async function submitPrediction(
  matchId: string,
  userId: string,
  input: PredictionRequest,
) {
  // Pin the cycle across transaction retries, including requests without cycleId.
  const match = await Match.findById(matchId).select("state.cycleId").lean();
  if (!match) return "missing";
  const cycleId = match.state.cycleId;
  if (input.cycleId !== undefined && input.cycleId !== cycleId) return "locked";
  const key = { matchId, cycleId, innings: input.innings, over: input.over };
  try {
    return await mongoose.connection.transaction(
      async (session) => {
        // A read alone would allow the first delivery to commit between check and insert.
        const result = await Over.updateOne(
          { ...key, status: "OPEN" },
          { $inc: { predictionCount: 1 } },
          { session },
        );
        if (!result.matchedCount) return "locked" as const;
        await new Prediction({ ...key, userId, bucket: input.bucket }).save({
          session,
        });
        return { ...key, bucket: input.bucket };
      },
      { writeConcern: { w: "majority" } },
    );
  } catch (error) {
    if (error instanceof Error && "code" in error && error.code === 11000)
      return "duplicate";
    throw error;
  }
}

export function pointsFor(bucket: Bucket, total: number) {
  const actual = total <= 5 ? 0 : total <= 10 ? 1 : 2;
  const distance = Math.abs(buckets.indexOf(bucket) - actual);
  return distance === 0 ? 10 : distance === 1 ? 3 : 0;
}

export async function settlePredictions(
  key: PredictionWindow & { matchId: string },
  total: number,
  session: ClientSession,
) {
  const settledAt = new Date();
  for (const bucket of buckets) {
    await Prediction.updateMany(
      { ...key, status: "PENDING", bucket },
      { status: "SETTLED", points: pointsFor(bucket, total), settledAt },
      { session },
    );
  }
}

export async function readLeaderboard(
  matchId: string,
): Promise<Leaderboard | null> {
  return mongoose.connection.transaction(
    async (session) => {
      const match = await Match.findById(matchId).session(session).lean();
      if (!match) return null;
      const { cycleId, seq } = match.state;
      const open = await Over.findOne({ matchId, cycleId, status: "OPEN" })
        .session(session)
        .lean();
      const rows = await Prediction.aggregate<{
        userId: string;
        name: string;
        points: number;
      }>([
        { $match: { matchId, cycleId, status: "SETTLED" } },
        { $group: { _id: "$userId", points: { $sum: "$points" } } },
        { $sort: { points: -1, _id: 1 } },
        {
          $lookup: {
            from: "users",
            localField: "_id",
            foreignField: "_id",
            as: "user",
          },
        },
        {
          $project: {
            _id: 0,
            userId: { $toString: "$_id" },
            name: { $first: "$user.name" },
            points: 1,
          },
        },
      ]).session(session);
      let rank = 0;
      return {
        cycleId,
        lastSeq: seq,
        open: open ? { cycleId, innings: open.innings, over: open.over } : null,
        leaderboard: rows.map((row, i) => {
          if (row.points !== rows[i - 1]?.points) rank = i + 1;
          return { ...row, rank };
        }),
      };
    },
    { readConcern: { level: "snapshot" } },
  );
}

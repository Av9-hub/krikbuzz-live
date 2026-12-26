import { Schema, model, Types } from "mongoose";
import { z } from "zod";
import type { ChatEvent, ChatHistory, PublicUser } from "@krikbuzz/shared";
import { Match } from "../matches/match-models.js";

const schema = new Schema(
  {
    matchId: { type: String, required: true },
    cycleId: { type: Number, required: true },
    userId: { type: Schema.Types.ObjectId, required: true },
    name: { type: String, required: true },
    text: { type: String, required: true },
    createdAt: { type: Date, default: Date.now, required: true },
  },
  {
    collection: "chatMessages",
    versionKey: false,
    writeConcern: { w: "majority" },
  },
);
schema.index({ matchId: 1, createdAt: -1, _id: -1 });
export const ChatMessage = model("ChatMessage", schema);

export interface ChatOptions {
  moderate?: (text: string, signal: AbortSignal) => Promise<unknown>;
  publish?: (event: ChatEvent) => void;
}

export function createChatLimiter() {
  const attempts = new Map<string, number[]>();
  let nextCleanup = 0;
  return (userId: string, now = Date.now()) => {
    const cutoff = now - 10000;
    if (now >= nextCleanup) {
      for (const [id, times] of attempts)
        if (times[times.length - 1] <= cutoff) attempts.delete(id);
      nextCleanup = now + 10000;
    }
    const recent = (attempts.get(userId) ?? []).filter((time) => time > cutoff);
    if (recent.length >= 5) return false;
    recent.push(now);
    attempts.set(userId, recent);
    return true;
  };
}

const decision = z.strictObject({ decision: z.enum(["allow", "block"]) });
export async function postChat(
  matchId: string,
  user: PublicUser,
  text: string,
  options: ChatOptions,
) {
  if (!options.moderate) return "unavailable";
  let result;
  try {
    const signal = AbortSignal.timeout(5000);
    result = decision.safeParse(await options.moderate(text, signal));
    if (signal.aborted || !result.success) return "unavailable";
  } catch {
    return "unavailable";
  }
  if (result.data.decision === "block") return "blocked";
  // Moderation can span a cycle boundary. Tag the message after approval.
  const match = await Match.findById(matchId)
    .select("state.cycleId")
    .lean()
    .orFail();
  const cycleId = match.state.cycleId;
  const saved = await new ChatMessage({
    matchId,
    cycleId,
    userId: user.id,
    name: user.name,
    text,
  }).save();
  const message = publicMessage(saved);
  options.publish?.({ type: "chat", matchId, cycleId, message });
  return message;
}

function publicMessage(row: {
  _id: Types.ObjectId;
  name: string;
  text: string;
  createdAt: Date;
}) {
  return {
    id: row._id.toString(),
    name: row.name,
    text: row.text,
    createdAt: row.createdAt.toISOString(),
  };
}

export async function history(
  matchId: string,
  limit: number,
  before?: string,
): Promise<ChatHistory> {
  const query = ChatMessage.find({ matchId });
  if (before) {
    const [time, id] = before.split(".");
    const createdAt = new Date(Number(time));
    query.or([
      { createdAt: { $lt: createdAt } },
      { createdAt, _id: { $lt: new Types.ObjectId(id) } },
    ]);
  }
  const rows = await query
    .sort({ createdAt: -1, _id: -1 })
    .limit(limit + 1)
    .lean();
  const last = rows[limit - 1];
  return {
    messages: rows.slice(0, limit).map(publicMessage),
    nextCursor:
      rows.length > limit ? last.createdAt.getTime() + "." + last._id : null,
  };
}

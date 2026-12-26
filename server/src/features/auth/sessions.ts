import { createHash, randomBytes, randomUUID } from "node:crypto";
import jwt from "jsonwebtoken";
import mongoose, { Schema, model } from "mongoose";
import type { AuthResponse, PublicUser } from "@krikbuzz/shared";
import { User } from "./user.js";

const day = 86400000;
const expiry = { type: Date, required: true, expires: 0 } as const;
export const AuthSession = model(
  "AuthSession",
  new Schema({
    userId: { type: Schema.Types.ObjectId, required: true },
    role: { type: String, required: true },
    digest: { type: String, required: true, unique: true },
    absoluteExpiry: { type: Date, required: true },
    expiresAt: expiry,
  }),
);
export const SpentToken = model(
  "SpentToken",
  new Schema({
    _id: { type: String, required: true },
    sessionId: { type: Schema.Types.ObjectId, required: true },
    expiresAt: expiry,
  }),
);

function digest(value: string) {
  return createHash("sha256").update(value).digest("hex");
}

function grant(
  secret: string,
  { id, email, name, role }: PublicUser,
  sid: string,
  refresh: string,
  expiresAt: Date,
) {
  const token = jwt.sign({ sid }, secret, {
    subject: id,
    jwtid: randomUUID(),
    algorithm: "HS256",
    expiresIn: "15m",
  });
  const body: AuthResponse = { token, user: { id, email, name, role } };
  return { body, refresh, expiresAt };
}

export async function startSession(
  secret: string,
  user: PublicUser,
  session?: mongoose.ClientSession,
) {
  const refresh = randomBytes(32).toString("base64url");
  const now = Date.now();
  const absoluteExpiry = new Date(now + (user.role === "admin" ? 1 : 30) * day);
  const expiresAt = new Date(Math.min(+absoluteExpiry, now + 7 * day));
  const record = await new AuthSession({
    userId: user.id,
    role: user.role,
    digest: digest(refresh),
    expiresAt,
    absoluteExpiry,
  }).save({ session });
  return grant(secret, user, record.id, refresh, absoluteExpiry);
}

export async function activeSession(sid: string, user: PublicUser) {
  const now = new Date();
  const filter = {
    _id: sid,
    userId: user.id,
    expiresAt: { $gt: now },
    absoluteExpiry: { $gt: now },
  };
  if (user.role === "admin")
    return AuthSession.exists({ ...filter, role: "admin" });
  // Cap the sliding deadline in MongoDB so concurrent activity cannot shorten it.
  return AuthSession.findOneAndUpdate(
    filter,
    [
      {
        $set: {
          expiresAt: {
            $min: [
              "$absoluteExpiry",
              { $max: ["$expiresAt", new Date(+now + 7 * day)] },
            ],
          },
        },
      },
    ],
    { updatePipeline: true },
  ).select("_id");
}

export async function revoke(refresh: string) {
  const hash = digest(refresh);
  // A concurrent rotation may already have consumed this cookie.
  const deleted = await AuthSession.deleteOne({ digest: hash });
  if (!deleted.deletedCount) {
    const spent = await SpentToken.findById(hash);
    if (spent) await AuthSession.deleteOne({ _id: spent.sessionId });
  }
}

export async function rotate(secret: string, refresh: string) {
  const hash = digest(refresh);
  const current = await AuthSession.findOne({ digest: hash });
  if (!current) {
    await revoke(refresh);
    return null;
  }
  const user = await User.findById(current.userId);
  if (!user || (user.role === "admin" && current.role !== "admin")) {
    await AuthSession.deleteOne({ _id: current.id });
    return null;
  }
  const next = randomBytes(32).toString("base64url");
  return mongoose.connection.transaction(async (session) => {
    const now = new Date();
    const expiresAt = new Date(
      Math.min(+current.absoluteExpiry, +now + 7 * day),
    );
    // Only one request that observed the current digest may replace it.
    const result = await AuthSession.updateOne(
      {
        _id: current.id,
        digest: hash,
        expiresAt: { $gt: now },
        absoluteExpiry: { $gt: now },
      },
      { $set: { digest: digest(next), expiresAt } },
      { session },
    );
    if (!result.modifiedCount)
      return current.expiresAt <= now || current.absoluteExpiry <= now
        ? null
        : ("conflict" as const);
    await new SpentToken({
      _id: hash,
      sessionId: current.id,
      expiresAt: current.absoluteExpiry,
    }).save({ session });
    return grant(secret, user, current.id, next, current.absoluteExpiry);
  });
}

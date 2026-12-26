import bcrypt from "bcrypt";
import { startSession } from "./sessions.js";
import mongoose from "mongoose";
import { z } from "zod";
import type { Role } from "@krikbuzz/shared";
import { User } from "./user.js";

export const credentials = z.object({
  email: z.string().trim().toLowerCase().max(254).email(),
  // bcrypt ignores input beyond 72 bytes, including parts of multibyte characters.
  password: z
    .string()
    .min(1)
    .refine((value) => Buffer.byteLength(value) <= 72),
});

export const registration = credentials.extend({
  name: z.string().trim().min(1).max(80),
  password: credentials.shape.password.min(8),
});

export async function createUser(
  input: z.infer<typeof registration>,
  role: Role,
  session?: mongoose.ClientSession,
) {
  const passwordHash = await bcrypt.hash(input.password, 12);
  return new User({
    email: input.email,
    name: input.name,
    passwordHash,
    role,
  }).save({ session });
}

export async function signup(
  input: z.infer<typeof registration>,
  secret: string,
) {
  try {
    return await mongoose.connection.transaction(async (session) =>
      startSession(secret, await createUser(input, "fan", session), session),
    );
  } catch (error) {
    if (
      error instanceof mongoose.mongo.MongoServerError &&
      error.code === 11000
    )
      return null;
    throw error;
  }
}

export async function login(
  input: z.infer<typeof credentials>,
  secret: string,
) {
  const user = await User.findOne({ email: input.email }).select(
    "+passwordHash",
  );
  if (!user || !(await bcrypt.compare(input.password, user.passwordHash)))
    return null;
  return startSession(secret, user);
}

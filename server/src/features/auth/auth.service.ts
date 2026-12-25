import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import mongoose from "mongoose";
import { z } from "zod";
import type { AuthResponse, PublicUser, Role } from "@krikbuzz/shared";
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
) {
  const passwordHash = await bcrypt.hash(input.password, 12);
  return User.create({
    email: input.email,
    name: input.name,
    passwordHash,
    role,
  });
}

function issueToken(
  secret: string,
  { id, email, name, role }: PublicUser,
): AuthResponse {
  const token = jwt.sign({}, secret, {
    subject: id,
    expiresIn: "1h",
    algorithm: "HS256",
  });
  return { token, user: { id, email, name, role } };
}

export async function signup(
  input: z.infer<typeof registration>,
  secret: string,
) {
  try {
    return issueToken(secret, await createUser(input, "fan"));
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
  return issueToken(secret, user);
}

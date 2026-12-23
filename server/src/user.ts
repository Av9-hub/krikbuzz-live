import bcrypt from "bcrypt";
import { model, Schema } from "mongoose";
import { z } from "zod";
import type { Role } from "@krikbuzz/shared";

const userSchema = new Schema(
  {
    email: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
      unique: true,
    },
    name: { type: String, required: true, trim: true },
    passwordHash: { type: String, required: true, select: false },
    role: {
      type: String,
      enum: ["fan", "admin"],
      required: true,
      default: "fan",
    },
  },
  { timestamps: true },
);

export const User = model("User", userSchema);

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

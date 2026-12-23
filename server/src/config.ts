import { z } from "zod";

export const configSchema = z.object({
  JWT_SECRET: z.string().trim().min(32),
  PORT: z.coerce.number().int().min(1).max(65535).default(4000),
  MONGODB_URI: z
    .string()
    .trim()
    .regex(/^mongodb(\+srv)?:\/\/[^\s/?#]+(?:[/?]\S*)?$/),
  CLIENT_ORIGIN: z
    .url({ protocol: /^https?$/ })
    .refine((value) => URL.parse(value)?.origin === value)
    .default("http://localhost:5173"),
});

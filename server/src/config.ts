import { z } from "zod";

export const configSchema = z.object({
  TRUST_LOCAL_PROXY: z.enum(["true", "false"]).optional(),
  MATCH_AI_ENABLED: z.enum(["true", "false"]).optional(),
  CLOUDFLARE_WORKERS_FREE: z.enum(["true", "false"]).optional(),
  CLOUDFLARE_ACCOUNT_ID: z
    .string()
    .trim()
    .regex(/^([a-f0-9]{32})?$/)
    .optional(),
  CLOUDFLARE_API_TOKEN: z.string().trim().optional(),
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

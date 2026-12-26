import { z } from "zod";

export interface FreeConfig {
  CLOUDFLARE_WORKERS_FREE?: string;
  CLOUDFLARE_ACCOUNT_ID?: string;
  CLOUDFLARE_API_TOKEN?: string;
  MATCH_AI_ENABLED?: string;
}
export type Generate = (
  instruction: string,
  data: string,
  maxTokens: number,
  schema?: object,
  signal?: AbortSignal,
) => Promise<string>;
const result = z.object({
  success: z.literal(true),
  result: z.object({
    choices: z
      .array(
        z.object({
          message: z.object({ content: z.string().trim().min(1) }),
          finish_reason: z.literal("stop").optional(),
        }),
      )
      .length(1),
    usage: z.unknown().optional(),
  }),
});
const metrics = z.object({
  prompt_tokens: z.number().int().nonnegative(),
  completion_tokens: z.number().int().nonnegative(),
  neurons: z.number().nonnegative(),
});
export type Usage = z.infer<typeof metrics>;

export function granite(
  config: FreeConfig,
  measure?: (usage: Usage) => void,
): Generate | undefined {
  const {
    CLOUDFLARE_WORKERS_FREE: free,
    CLOUDFLARE_ACCOUNT_ID: id,
    CLOUDFLARE_API_TOKEN: token,
  } = config;
  if (free !== "true" || !id || !token) return;
  const url =
    "https://api.cloudflare.com/client/v4/accounts/" +
    id +
    "/ai/run/@cf/ibm-granite/granite-4.0-h-micro";
  let pausedUntil = 0;
  return async (instruction, data, maxTokens, schema, signal) => {
    if (Date.now() < pausedUntil) throw Error("AI rate limited");
    const response = await fetch(url, {
      method: "POST",
      signal: signal ?? AbortSignal.timeout(5000),
      redirect: "error",
      headers: {
        Authorization: "Bearer " + token,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        messages: [
          { role: "system", content: instruction },
          { role: "user", content: data },
        ],
        max_tokens: maxTokens,
        temperature: 0,
        response_format: schema
          ? { type: "json_schema", json_schema: schema }
          : undefined,
      }),
    });
    if (response.status === 429) pausedUntil = Date.now() + 60000;
    if (!response.ok) throw Error("AI unavailable");
    const generated = result.parse(await response.json()).result;
    if (measure) measure(metrics.parse(generated.usage));
    return generated.choices[0].message.content;
  };
}
export function matchAI(config: FreeConfig, measure?: (usage: Usage) => void) {
  return config.MATCH_AI_ENABLED === "true"
    ? granite(config, measure)
    : undefined;
}

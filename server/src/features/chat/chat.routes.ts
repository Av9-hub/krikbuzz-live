import { createAttemptLimiter } from "../../attempt-limiter.js";
import { Router } from "express";
import { z } from "zod";
import type { ChatResponse } from "@krikbuzz/shared";
import { authenticate, requireRole } from "../auth/authorization.js";
import { history, postChat, type ChatOptions } from "./chat.js";

const body = z.strictObject({
  text: z
    .string()
    .trim()
    .min(1)
    .max(280)
    .refine(
      (text) =>
        !/\p{Cs}/u.test(text) &&
        /[^\p{C}\p{Z}]/u.test(text) &&
        !/[\p{Cc}\u202a-\u202e\u2066-\u2069]/u.test(text),
    ),
});
const page = z.strictObject({
  limit: z
    .string()
    .regex(/^[1-9]\d?$/)
    .transform(Number)
    .pipe(z.number().max(50))
    .optional(),
  before: z
    .string()
    .regex(/^\d{13}\.[a-f0-9]{24}$/)
    .optional(),
});
const missing = { code: "NOT_FOUND", message: "Match not found." };
export function chatRouter(secret: string, options: ChatOptions) {
  const router = Router();
  const consume = createAttemptLimiter();
  router.get("/:id/chat", async (req, res) => {
    if (req.params.id !== "demo") return res.status(404).json(missing);
    const parsed = page.safeParse(req.query);
    if (!parsed.success)
      return res
        .status(400)
        .json({ code: "INVALID_PAGE", message: "Invalid chat page." });
    res.json(
      await history(req.params.id, parsed.data.limit ?? 20, parsed.data.before),
    );
  });
  router.post(
    "/:id/chat",
    authenticate(secret),
    requireRole("fan", "admin"),
    async (req, res) => {
      if (req.params.id !== "demo") return res.status(404).json(missing);
      const parsed = body.safeParse(req.body);
      if (!parsed.success)
        return res.status(400).json({
          code: "INVALID_CHAT",
          message: "Enter a single message of 1 to 280 characters.",
        });
      const user = req.user!;
      if (!consume(user.id))
        return res.status(429).json({
          code: "CHAT_LIMIT",
          message: "Five attempts per ten seconds. Please wait.",
        });
      const result = await postChat(
        req.params.id,
        user,
        parsed.data.text,
        options,
      );
      if (result === "blocked")
        return res.status(422).json({
          code: "CHAT_BLOCKED",
          message: "Please keep the discussion respectful.",
        });
      if (result === "unavailable")
        return res.status(503).json({
          code: "MODERATION_UNAVAILABLE",
          message: "Moderation unavailable. Message not posted.",
        });
      res.status(201).json({ message: result } satisfies ChatResponse);
    },
  );
  return router;
}

import { Router } from "express";
import { z } from "zod";
import type { AskResponse, CommentaryItem } from "@krikbuzz/shared";
import { authenticate, requireRole } from "../auth/authorization.js";
import { Ball } from "../matches/match-models.js";
import { cursor } from "../matches/matches.queries.js";
import { createAttemptLimiter } from "../../attempt-limiter.js";
import { answerQuestion } from "./ask.js";
import type { Generate } from "./cloudflare.js";
const body = z.strictObject({ question: z.string().trim().min(1).max(250) });
const missing = { code: "NOT_FOUND", message: "Match not found." };
export function aiRouter(secret: string, generate?: Generate) {
  const router = Router();
  const consume = createAttemptLimiter();
  router.post(
    "/:id/ask",
    authenticate(secret),
    requireRole("fan", "admin"),
    async (req, res) => {
      if (req.params.id !== "demo") return res.status(404).json(missing);
      const parsed = body.safeParse(req.body);
      if (!parsed.success)
        return res.status(400).json({
          code: "INVALID_QUESTION",
          message: "Enter a question up to 250 characters.",
        });
      if (!consume(req.user!.id))
        return res.status(429).json({
          code: "ASK_LIMIT",
          message: "Please wait before asking again.",
        });
      res.json({
        answer: await answerQuestion(
          req.params.id,
          parsed.data.question,
          generate,
        ),
      } satisfies AskResponse);
    },
  );
  router.get("/:id/commentary", async (req, res) => {
    if (req.params.id !== "demo") return res.status(404).json(missing);
    const before = cursor.optional().safeParse(req.query.before);
    if (!before.success)
      return res
        .status(400)
        .json({ code: "INVALID_CURSOR", message: "Invalid ball cursor." });
    const rows = await Ball.find({
      matchId: req.params.id,
      seq: { $lt: before.data ?? Number.MAX_SAFE_INTEGER },
      commentary: { $exists: true },
    })
      .select("seq cycleId commentary")
      .sort({ seq: -1 })
      .limit(10)
      .lean();
    res.json(
      rows.map((b) => ({
        ballSeq: b.seq,
        cycleId: b.cycleId,
        commentary: b.commentary!,
      })) satisfies CommentaryItem[],
    );
  });
  return router;
}

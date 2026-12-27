import { Router } from "express";
import { z } from "zod";
import { authenticate, requireRole } from "../auth/authorization.js";
import {
  buckets,
  readLeaderboard,
  recentPredictions,
  readPrediction,
  submitPrediction,
} from "./predictions.js";
import type { MyPrediction } from "@krikbuzz/shared";

const windowQuery = z.strictObject({
  cycleId: z.coerce.number().int().positive(),
  innings: z.coerce.number().int().min(1).max(2),
  over: z.coerce.number().int().min(1).max(20),
});

const body = z.strictObject({
  innings: z.number().int().min(1).max(2),
  over: z.number().int().min(1).max(20),
  bucket: z.enum(buckets),
  cycleId: z.number().int().positive().optional(),
});
const missing = { code: "NOT_FOUND", message: "Match not found." };
export function predictionRouter(secret: string) {
  const router = Router();
  router.get(
    "/:id/predictions/me",
    authenticate(secret),
    requireRole("fan", "admin"),
    async (req, res) => {
      const window = windowQuery.safeParse(req.query);
      if (!window.success)
        return res.status(400).json({
          code: "INVALID_WINDOW",
          message: "Invalid prediction window.",
        });
      const prediction: MyPrediction | null = await readPrediction(
        String(req.params.id),
        req.user!.id,
        window.data,
      );
      res.set("Cache-Control", "private, no-store").json({ prediction });
    },
  );
  router.get(
    "/:id/predictions/recent",
    authenticate(secret),
    requireRole("fan", "admin"),
    async (req, res) => {
      const predictions = await recentPredictions(
        String(req.params.id),
        req.user!.id,
      );
      res.set("Cache-Control", "private, no-store").json({ predictions });
    },
  );
  router.post(
    "/:id/predictions",
    authenticate(secret),
    requireRole("fan", "admin"),
    async (req, res) => {
      const parsed = body.safeParse(req.body);
      if (!parsed.success)
        return res
          .status(400)
          .json({ code: "INVALID_PREDICTION", message: "Invalid prediction." });
      const result = await submitPrediction(
        String(req.params.id),
        req.user!.id,
        parsed.data,
      );
      if (result === "missing") return res.status(404).json(missing);
      if (result === "locked")
        return res.status(409).json({
          code: "PREDICTION_LOCKED",
          message: "This over is not open.",
        });
      if (result === "duplicate")
        return res.status(409).json({
          code: "DUPLICATE_PREDICTION",
          message: "Already predicted this over.",
        });
      res.status(201).json({ prediction: result });
    },
  );
  router.get("/:id/leaderboard", async (req, res) => {
    const result = await readLeaderboard(req.params.id);
    if (!result) return res.status(404).json(missing);
    res.json(result);
  });
  return router;
}

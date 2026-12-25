import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { Router } from "express";
import { z } from "zod";
import { authenticate, requireRole } from "../auth/authorization.js";
import type { MatchesResponse, SimulateResponse } from "@krikbuzz/shared";
import { lastSequence, listMatches, replayCursor } from "./matches.queries.js";
import type { createSimulator } from "./simulator.js";

const cursor = z
  .string()
  .regex(/^\d+$/)
  .transform(Number)
  .pipe(z.number().int().nonnegative());

async function* replay(matchId: string, since: number, lastSeq: number) {
  const balls = replayCursor(matchId, since, lastSeq);
  yield '{"balls":[';
  let separator = "";
  try {
    for await (const ball of balls) {
      yield separator + JSON.stringify(ball);
      separator = ",";
    }
    yield "]}";
  } finally {
    await balls.close();
  }
}

export function matchRouter(
  secret: string,
  simulator: ReturnType<typeof createSimulator>,
) {
  const router = Router();
  router.use((_req, res, next) => {
    res.set("Cache-Control", "no-store");
    next();
  });
  router.get("/", async (_req, res) => {
    res.json({ matches: await listMatches() } satisfies MatchesResponse);
  });

  router.get("/:id/balls", async (req, res) => {
    const since = cursor.safeParse(req.query.since ?? "0");
    if (!since.success)
      return res.status(400).json({
        code: "INVALID_SINCE",
        message: "Expected a non-negative integer.",
      });
    const lastSeq = await lastSequence(req.params.id);
    if (lastSeq === undefined)
      return res
        .status(404)
        .json({ code: "NOT_FOUND", message: "Match not found." });
    res.type("json");
    await pipeline(
      Readable.from(replay(req.params.id, since.data, lastSeq)),
      res,
    );
  });

  router.post(
    "/:id/simulate",
    authenticate(secret),
    requireRole("admin"),
    async (req, res) => {
      if (req.params.id !== "demo")
        return res
          .status(404)
          .json({ code: "NOT_FOUND", message: "Match not found." });
      res.json({ ball: await simulator.simulate() } satisfies SimulateResponse);
    },
  );
  return router;
}

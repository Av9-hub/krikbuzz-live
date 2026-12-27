import { authRouter } from "./features/auth/auth.routes.js";
import { chatRouter } from "./features/chat/chat.routes.js";
import type { ChatOptions } from "./features/chat/chat.js";
import { aiRouter } from "./features/ai/ai.routes.js";
import type { Generate } from "./features/ai/cloudflare.js";
import cors from "cors";
import express, { type ErrorRequestHandler } from "express";
import helmet from "helmet";
import type { HealthResponse } from "@krikbuzz/shared";
import { databaseReady } from "./database.js";
import { matchRouter } from "./features/matches/matches.routes.js";
import { createSimulator } from "./features/matches/simulator.js";

const handleError: ErrorRequestHandler = (error: unknown, _req, res, next) => {
  if (res.headersSent) return next(error);
  const status =
    error instanceof Error && "status" in error ? error.status : 500;
  if (status === 413) {
    res
      .status(413)
      .json({ code: "BODY_TOO_LARGE", message: "Request body too large." });
  } else if (status === 400 || status === 415) {
    res
      .status(status)
      .json({ code: "INVALID_BODY", message: "Invalid request body." });
  } else {
    res
      .status(500)
      .json({ code: "INTERNAL_ERROR", message: "Internal server error." });
  }
};

export function createApp(
  clientOrigin: string,
  jwtSecret: string,
  simulator = createSimulator(),
  chat: ChatOptions = {},
  generate?: Generate,
  behindLocalProxy = false,
) {
  const app = express();
  // Caddy overwrites forwarded headers and is the only public entry point.
  if (behindLocalProxy) app.set("trust proxy", "loopback");
  app.use(helmet()); //middleware | when we send response to browser,it includes HTTP headers. Helmet configures these headers to reduce common security risks.
  app.use(cors({ origin: [clientOrigin], credentials: true }));
  app.use(express.json({ limit: "16kb" })); //parses incoming paylaod data from json to js object and limit the size of incoming request body to 16kb || default 100kb

  app.use("/api/auth", authRouter(jwtSecret, clientOrigin));
  app.use("/api/matches", matchRouter(jwtSecret, simulator));
  app.use("/api/matches", chatRouter(jwtSecret, chat));

  app.use("/api/matches", aiRouter(jwtSecret, generate));
  app.get("/api/health", async (_req, res) => {
    res.set("Cache-Control", "no-store");
    if (!(await databaseReady())) {
      res
        .status(503)
        .json({ code: "NOT_READY", message: "Service unavailable." });
      return;
    }
    res.json({ status: "ok" } satisfies HealthResponse);
  });

  app.use((_req, res) => {
    res.status(404).json({ code: "NOT_FOUND", message: "Route not found." });
  });
  app.use(handleError);
  return app;
}

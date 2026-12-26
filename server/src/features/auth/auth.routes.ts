import { rotate, revoke, type startSession } from "./sessions.js";
import { Router, type Request, type Response } from "express";
import { credentials, registration, signup, login } from "./auth.service.js";

const cookie = "__Host-krikbuzz";
const options = {
  secure: true,
  httpOnly: true,
  sameSite: "strict",
  path: "/",
} as const;
function readCookie(req: Request) {
  return req
    .get("cookie")
    ?.match(/(?:^|;\s*)__Host-krikbuzz=([\w-]{43})(?:;|$)/)?.[1];
}
function sendGrant(
  res: Response,
  result: Awaited<ReturnType<typeof startSession>>,
) {
  return res
    .cookie(cookie, result.refresh, { ...options, expires: result.expiresAt })
    .json(result.body);
}
export function authRouter(secret: string, clientOrigin: string) {
  const router = Router();
  const attempts = new Map<string, number>();
  let resetAt = Date.now() + 60000;
  router.use((req, res, next) => {
    res.set("Cache-Control", "no-store");
    const origin = req.get("origin");
    const cookieAction = req.path
      .toLowerCase()
      .replace(/\/$/, "")
      .match(/^\/(refresh|logout)$/);
    if (
      (origin !== undefined && origin !== clientOrigin) ||
      (cookieAction && (origin !== clientOrigin || req.get("X-CSRF") !== "1"))
    ) {
      return res
        .status(403)
        .json({ code: "CSRF", message: "Request rejected." });
    }
    if (Date.now() >= resetAt) {
      attempts.clear();
      resetAt = Date.now() + 60000;
    }
    const key = (cookieAction ? cookieAction[1] : "credentials") + ":" + req.ip;
    const count = (attempts.get(key) ?? 0) + 1;
    attempts.set(key, count);
    if (count > (cookieAction ? 60 : 20))
      return res
        .set("Retry-After", String(Math.ceil((resetAt - Date.now()) / 1000)))
        .status(429)
        .json({ code: "RATE_LIMIT", message: "Try again later." });
    next();
  });
  router.post("/refresh", async (req, res) => {
    const value = readCookie(req);
    const result = value ? await rotate(secret, value) : null;
    if (result === "conflict")
      return res.status(409).json({
        code: "REFRESH_CONFLICT",
        message: "Session already renewed.",
      });
    if (!result)
      return res
        .status(401)
        .json({ code: "UNAUTHORIZED", message: "Session unavailable." });
    return sendGrant(res, result);
  });
  router.post("/logout", async (req, res) => {
    const value = readCookie(req);
    if (value) await revoke(value);
    return res.clearCookie(cookie, options).sendStatus(204);
  });
  router.post("/signup", async (req, res) => {
    const input = registration.safeParse(req.body);
    if (!input.success) {
      return res
        .status(400)
        .json({ code: "INVALID_SIGNUP", message: "Invalid signup details." });
    }

    const result = await signup(input.data, secret);
    if (!result)
      return res
        .status(409)
        .json({ code: "EMAIL_TAKEN", message: "Email already registered." });
    return sendGrant(res.status(201), result);
  });
  router.post("/login", async (req, res) => {
    const input = credentials.safeParse(req.body);
    if (!input.success) {
      return res
        .status(400)
        .json({ code: "INVALID_LOGIN", message: "Invalid login details." });
    }

    const result = await login(input.data, secret);
    if (!result) {
      return res.status(401).json({
        code: "INVALID_CREDENTIALS",
        message: "Invalid email or password.",
      });
    }
    return sendGrant(res, result);
  });

  return router;
}

import type { RequestHandler } from "express";
import { activeSession } from "./sessions.js";
import jwt from "jsonwebtoken";
import type { PublicUser, Role } from "@krikbuzz/shared";
import { User } from "./user.js";

declare module "express-serve-static-core" {
  interface Request {
    user?: PublicUser;
  }
}

export function authenticate(secret: string): RequestHandler {
  return async (req, res, next) => {
    const token = req.get("Authorization")?.match(/^Bearer (\S+)$/i)?.[1];
    const unauthorized = () =>
      res.status(401).json({
        code: "UNAUTHORIZED",
        message: "Valid bearer token required.",
      });
    if (!token) return unauthorized();

    let payload;
    try {
      payload = jwt.verify(token, secret, { algorithms: ["HS256"] });
    } catch {
      return unauthorized();
    }
    if (
      typeof payload === "string" ||
      typeof payload.exp !== "number" ||
      typeof payload.sid !== "string" ||
      !/^[a-f\d]{24}$/i.test(payload.sid) ||
      typeof payload.sub !== "string" ||
      !/^[a-f\d]{24}$/i.test(payload.sub)
    )
      return unauthorized();

    const user = await User.findById(payload.sub);
    if (!user || !(await activeSession(payload.sid, user)))
      return unauthorized();
    req.user = {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
    };
    next();
  };
}

export function requireRole(...roles: Role[]): RequestHandler {
  return (req, res, next) => {
    if (!req.user)
      return res
        .status(401)
        .json({ code: "UNAUTHORIZED", message: "Authentication required." });
    if (!roles.includes(req.user.role))
      return res
        .status(403)
        .json({ code: "FORBIDDEN", message: "Access denied." });
    next();
  };
}

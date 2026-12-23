import bcrypt from "bcrypt";
import { Router } from "express";
import jwt from "jsonwebtoken";
import mongoose from "mongoose";
import type { AuthResponse, PublicUser } from "@krikbuzz/shared";
import { credentials, createUser, registration, User } from "./user.js";

export function authRouter(secret: string) {
  const router = Router();

  function issueToken({ id, email, name, role }: PublicUser): AuthResponse {
    const token = jwt.sign({}, secret, {
      subject: id,
      expiresIn: "1h",
      algorithm: "HS256",
    });
    return { token, user: { id, email, name, role } };
  }

  router.post("/signup", async (req, res) => {
    const input = registration.safeParse(req.body);
    if (!input.success) {
      return res
        .status(400)
        .json({ code: "INVALID_SIGNUP", message: "Invalid signup details." });
    }
    try {
      const user = await createUser(input.data, "fan");
      return res
        .set("Cache-Control", "no-store")
        .status(201)
        .json(issueToken(user));
    } catch (error) {
      if (
        error instanceof mongoose.mongo.MongoServerError &&
        error.code === 11000
      ) {
        return res
          .status(409)
          .json({ code: "EMAIL_TAKEN", message: "Email already registered." });
      }
      throw error;
    }
  });

  router.post("/login", async (req, res) => {
    const input = credentials.safeParse(req.body);
    if (!input.success) {
      return res
        .status(400)
        .json({ code: "INVALID_LOGIN", message: "Invalid login details." });
    }
    const user = await User.findOne({ email: input.data.email }).select(
      "+passwordHash",
    );
    if (
      !user ||
      !(await bcrypt.compare(input.data.password, user.passwordHash))
    ) {
      return res.status(401).json({
        code: "INVALID_CREDENTIALS",
        message: "Invalid email or password.",
      });
    }
    return res.set("Cache-Control", "no-store").json(issueToken(user));
  });

  return router;
}

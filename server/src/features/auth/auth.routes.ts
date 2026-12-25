import { Router } from "express";
import { credentials, registration, signup, login } from "./auth.service.js";

export function authRouter(secret: string) {
  const router = Router();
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
    return res.set("Cache-Control", "no-store").status(201).json(result);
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
    return res.set("Cache-Control", "no-store").json(result);
  });

  return router;
}

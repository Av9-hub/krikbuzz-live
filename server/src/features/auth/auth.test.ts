import { execFile } from "node:child_process";
import { randomBytes } from "node:crypto";
import { promisify } from "node:util";
import bcrypt from "bcrypt";
import express from "express";
import jwt from "jsonwebtoken";
import mongoose from "mongoose";
import { MongoMemoryReplSet } from "mongodb-memory-server-core";
import request from "supertest";
import { afterAll, beforeAll, expect, test } from "vitest";
import { createApp } from "../../app.js";
import { authenticate, requireRole } from "./authorization.js";
import { connectDatabase } from "../../database.js";
import { AuthSession, SpentToken } from "./sessions.js";
import { User } from "./user.js";

const secret = randomBytes(32).toString("hex");
const password = randomBytes(20).toString("hex");
const app = createApp("http://localhost:5173", secret);
const signup = "/api/auth/signup";
const login = "/api/auth/login";
let replica: MongoMemoryReplSet;
let uri: string;

// Exercise middleware without publishing any extra application routes.
const protectedApp = express();
protectedApp.use(authenticate(secret));
protectedApp.get("/fan", requireRole("fan", "admin"), (req, res) =>
  res.json(req.user),
);
protectedApp.get("/admin", requireRole("admin"), (_req, res) =>
  res.sendStatus(204),
);

beforeAll(async () => {
  replica = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
  uri = replica.getUri("auth_test");
  await connectDatabase(uri);
  await Promise.all([User.init(), AuthSession.init(), SpentToken.init()]);
}, 600_000);

afterAll(async () => {
  await mongoose.disconnect();
  await replica?.stop();
});

test("public signup and login return only safe fan fields even with role injection", async () => {
  const email = "fan@example.org";
  const result = await request(app)
    .post(signup)
    .send({
      email: " FAN@Example.org ",
      name: " Fan ",
      password,
      role: "admin",
      passwordHash: "ignored",
    })
    .expect(201);
  const stored = await User.findOne({ email }).select("+passwordHash").orFail();
  expect(await bcrypt.compare(password, stored.passwordHash)).toBe(true);
  expect((await User.findById(stored.id))?.passwordHash).toBeUndefined();
  const user = { id: stored.id, name: "Fan", email, role: "fan" };
  const loggedIn = await request(app)
    .post(login)
    .send({ email: "FAN@example.org", password, role: "admin" })
    .expect(200);
  for (const { body } of [result, loggedIn]) {
    expect(body).toEqual({ token: expect.any(String), user });
    expect(jwt.verify(body.token, secret)).toEqual({
      sub: user.id,
      sid: expect.any(String),
      jti: expect.any(String),
      iat: expect.any(Number),
      exp: expect.any(Number),
    });
    await request(protectedApp)
      .get("/fan")
      .auth(body.token, { type: "bearer" })
      .expect(200, user);
    await request(protectedApp)
      .get("/admin")
      .auth(body.token, { type: "bearer" })
      .expect(403);
  }
});

test("concurrent normalized duplicates produce one account", async () => {
  const responses = await Promise.all(
    ["dup@example.org", " DUP@example.org "].map((email) =>
      request(app).post(signup).send({ email, password, name: "Fan" }),
    ),
  );
  expect(responses.map((r) => r.status).sort()).toEqual([201, 409]);
  expect(await User.countDocuments({ email: "dup@example.org" })).toBe(1);
});

test("rejects invalid bodies and passwords exceeding bcrypt's byte limit", async () => {
  const valid = { email: "input@example.org", name: "Fan", password };
  for (const invalid of [
    { name: " " },
    { email: "bad" },
    { password: "short" },
    { password: "é".repeat(37) },
  ]) {
    await request(app)
      .post(signup)
      .send({ ...valid, ...invalid })
      .expect(400);
  }
  await request(app)
    .post(login)
    .send({ email: { $ne: null }, password })
    .expect(400);
});

test("wrong password and unknown account have the same response", async () => {
  const email = "login@example.org";
  await request(app)
    .post(signup)
    .send({ email, password, name: "Login" })
    .expect(201);
  const wrong = await request(app)
    .post(login)
    .send({ email, password: "wrong-password" })
    .expect(401);
  await request(app)
    .post(login)
    .send({ email: "absent@example.org", password })
    .expect(401, wrong.body);
});

test("missing, malformed, expired and forged tokens are unauthorized", async () => {
  const { body } = await request(app)
    .post(signup)
    .send({ email: "jwt@example.org", password, name: "JWT" })
    .expect(201);
  const sub = body.user.id;
  const { sid } = jwt.verify(body.token, secret) as jwt.JwtPayload;
  await request(protectedApp).get("/admin").expect(401);
  for (const token of [
    "invalid",
    jwt.sign({ sub, sid }, secret, { expiresIn: -1 }),
    jwt.sign({ sub, sid }, secret + "x", { expiresIn: 60 }),
    jwt.sign({ sub, sid }, secret),
  ]) {
    await request(protectedApp)
      .get("/fan")
      .auth(token, { type: "bearer" })
      .expect(401);
  }
  const escalated = jwt.sign({ sub, sid, role: "admin" }, secret, {
    expiresIn: 60,
  });
  await request(protectedApp)
    .get("/admin")
    .auth(escalated, { type: "bearer" })
    .expect(403);
  await User.deleteOne({ _id: sub });
  await request(protectedApp)
    .get("/fan")
    .auth(body.token, { type: "bearer" })
    .expect(401);
});

test("admin seed is insert-only and role changes take effect immediately", async () => {
  const email = "admin@example.org";
  const seed = () =>
    promisify(execFile)(
      process.execPath,
      ["--import", "tsx", "server/src/seed-admin.ts"],
      {
        env: {
          ...process.env,
          MONGODB_URI: uri,
          ADMIN_EMAIL: email,
          ADMIN_PASSWORD: password,
          ADMIN_NAME: "Admin",
        },
      },
    );
  await seed();
  const { body } = await request(app)
    .post(login)
    .send({ email, password })
    .expect(200);
  expect(body.user.role).toBe("admin");
  const adminSession = await AuthSession.findOne({
    userId: body.user.id,
  }).orFail();
  expect(+adminSession.absoluteExpiry - Date.now()).toBeCloseTo(86400000, -4);
  expect(adminSession.expiresAt).toEqual(adminSession.absoluteExpiry);
  await request(protectedApp)
    .get("/admin")
    .auth(body.token, { type: "bearer" })
    .expect(204);
  await User.updateOne({ email }, { role: "fan" });
  await expect(seed()).rejects.toMatchObject({ code: 1 });
  await request(protectedApp)
    .get("/admin")
    .auth(body.token, { type: "bearer" })
    .expect(403);
}, 15000);

const origin = "http://localhost:5173";
const refresh = "/api/auth/refresh";
const logout = "/api/auth/logout";
function cookieRequest(cookie: string, path = refresh) {
  return request(app)
    .post(path)
    .set("Origin", origin)
    .set("X-CSRF", "1")
    .set("Cookie", cookie);
}
async function register(name: string) {
  const response = await request(app)
    .post(signup)
    .send({ name, password, email: name + "@example.org" })
    .expect(201);
  const header = response.get("Set-Cookie")![0];
  return {
    header,
    cookie: header.split(";")[0],
    token: response.body.token as string,
    userId: response.body.user.id as string,
  };
}

test("short bearer, private cookie, hashed rotation and replay revocation", async () => {
  const { header, cookie, token, userId } = await register("rotation");
  for (const flag of ["Secure", "HttpOnly", "SameSite=Strict", "Path=/"])
    expect(header).toContain(flag);
  const payload = jwt.verify(token, secret) as jwt.JwtPayload;
  expect(payload.exp! - payload.iat!).toBe(900);
  const record = await AuthSession.findOne({ userId }).orFail();
  expect(record.digest).toMatch(/^[a-f0-9]{64}$/);
  expect(JSON.stringify(record)).not.toContain(cookie.split("=")[1]);
  expect(+record.absoluteExpiry - Date.now()).toBeCloseTo(30 * 86400000, -4);
  expect(+record.expiresAt - Date.now()).toBeCloseTo(7 * 86400000, -4);
  const renewed = await cookieRequest(cookie).expect(200);
  const next = renewed.get("Set-Cookie")![0].split(";")[0];
  expect(next).not.toBe(cookie);
  expect(renewed.body).toEqual({
    token: expect.any(String),
      user: expect.objectContaining({ id: userId, name: "rotation" }),
  });
  await cookieRequest(cookie).expect(401);
  await cookieRequest(next).expect(401);
  await request(app)
    .post("/api/matches/demo/simulate")
    .auth(renewed.body.token, { type: "bearer" })
    .expect(401);
});

test("cookie operations require origin and custom header, logout revokes bearer", async () => {
  const { cookie, token } = await register("logout");
  for (const path of [refresh, logout]) {
    await request(app)
      .post(path)
      .set("Cookie", cookie)
      .set("Origin", origin)
      .expect(403);
    await cookieRequest(cookie, path)
      .set("Origin", "https://other.example")
      .expect(403);
    await request(app)
      .post(path)
      .set("Cookie", cookie)
      .set("X-CSRF", "1")
      .expect(403);
  }
  await request(app)
    .post(login)
    .set("Origin", "https://other.example")
    .expect(403);
  await cookieRequest(cookie, logout)
    .expect(204)
    .expect("Set-Cookie", /Expires=Thu, 01 Jan 1970/);
  await cookieRequest(cookie).expect(401);
  await request(protectedApp)
    .get("/fan")
    .auth(token, { type: "bearer" })
    .expect(401);
});

test("concurrent rotation grants only one replacement", async () => {
  const { cookie } = await register("parallel");
  const responses = await Promise.all([
    cookieRequest(cookie),
    cookieRequest(cookie),
  ]);
  expect(responses.map((r) => r.status).sort()).toEqual([200, 409]);
  await cookieRequest(
    responses
      .find((r) => r.status === 200)!
      .get("Set-Cookie")![0]
      .split(";")[0],
  ).expect(200);
});

test("idle and absolute expiry are enforced before TTL cleanup", async () => {
  for (const field of ["expiresAt", "absoluteExpiry"]) {
    const { cookie, userId, token } = await register(field);
    await AuthSession.updateOne(
      { userId },
      { $set: { [field]: new Date(Date.now() - 1000) } },
    );
    await cookieRequest(cookie).expect(401);
    await request(protectedApp)
      .get("/fan")
      .auth(token, { type: "bearer" })
      .expect(401);
  }
});

test("credential attempts share a limit independent of public routes", async () => {
  const limited = createApp(origin, secret);
  for (let i = 0; i < 20; i++)
    await request(limited).post(login).send({}).expect(400);
  await request(limited)
    .post(signup)
    .send({})
    .expect(429)
    .expect("Retry-After", /\d+/);
  await request(limited)
    .post(login)
    .set("X-Forwarded-For", "192.0.2.1")
    .send({})
    .expect(429);
  await request(limited).get("/api/health").expect(200);
});

test("the local reverse proxy preserves separate client limits", async () => {
  const proxied = createApp(
    origin,
    secret,
    undefined,
    undefined,
    undefined,
    true,
  );
  for (let i = 0; i < 20; i++)
    await request(proxied)
      .post(login)
      .set("X-Forwarded-For", "192.0.2.1")
      .send({})
      .expect(400);
  await request(proxied)
    .post(login)
    .set("X-Forwarded-For", "192.0.2.1")
    .send({})
    .expect(429);
  await request(proxied)
    .post(login)
    .set("X-Forwarded-For", "192.0.2.2")
    .send({})
    .expect(400);
});

test("fan activity slides the idle deadline only up to the original cap", async () => {
  const { userId, cookie, token } = await register("sliding");
  const cap = new Date(Date.now() + 86400000);
  await AuthSession.updateOne(
    { userId },
    { expiresAt: new Date(Date.now() + 60000), absoluteExpiry: cap },
  );
  await request(protectedApp)
    .get("/fan")
    .auth(token, { type: "bearer" })
    .expect(200);
  expect((await AuthSession.findOne({ userId }).orFail()).expiresAt).toEqual(
    cap,
  );
  await cookieRequest(cookie).expect(200);
  expect((await AuthSession.findOne({ userId }).orFail()).expiresAt).toEqual(
    cap,
  );
});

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
  await User.init();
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
  await request(protectedApp).get("/admin").expect(401);
  for (const token of [
    "invalid",
    jwt.sign({ sub }, secret, { expiresIn: -1 }),
    jwt.sign({ sub }, secret + "x", { expiresIn: 60 }),
    jwt.sign({ sub }, secret),
  ]) {
    await request(protectedApp)
      .get("/fan")
      .auth(token, { type: "bearer" })
      .expect(401);
  }
  const escalated = jwt.sign({ sub, role: "admin" }, secret, { expiresIn: 60 });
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

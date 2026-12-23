import { randomBytes } from "node:crypto";
import mongoose from "mongoose";
import {
  MongoMemoryReplSet,
  MongoMemoryServer,
} from "mongodb-memory-server-core";
import request from "supertest";
import { expect, test } from "vitest";
import { createApp } from "./app.js";
import { configSchema } from "./config.js";
import { connectDatabase } from "./database.js";

const origin = "http://localhost:5173";
const JWT_SECRET = randomBytes(32).toString("hex");
const app = createApp(origin, JWT_SECRET);
const mongoTimeout = 600_000; // First run can download the MongoDB executable.

test(
  "GET /api/health returns the exact contract after a real transaction",
  async () => {
    const replica = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
    try {
      await connectDatabase(replica.getUri("health_test"));
      await request(app)
        .get("/api/health")
        .set("Origin", origin)
        .expect("Access-Control-Allow-Origin", origin)
        .expect("X-Content-Type-Options", "nosniff")
        .expect("Content-Type", /json/)
        .expect(200, { status: "ok" });
    } finally {
      await mongoose.disconnect();
      await replica.stop();
    }
  },
  mongoTimeout,
);

test(
  "startup rejects standalone MongoDB",
  async () => {
    const standalone = await MongoMemoryServer.create();
    try {
      await expect(connectDatabase(standalone.getUri())).rejects.toThrow(
        "replica set",
      );
      expect(mongoose.connection.readyState).toBe(0);
    } finally {
      await mongoose.disconnect();
      await standalone.stop();
    }
  },
  mongoTimeout,
);

test("disconnected health returns 503 without allowing an unknown origin", async () => {
  const response = await request(app)
    .get("/api/health")
    .set("Origin", "https://example.org")
    .expect(503);
  expect(response.headers["access-control-allow-origin"]).toBeUndefined();
});

test("malformed JSON returns a safe error", async () => {
  await request(app)
    .post("/")
    .type("json")
    .send("{invalid")
    .expect(400, { code: "INVALID_BODY", message: "Invalid request body." });
});

test("unknown routes return JSON", async () => {
  await request(app)
    .get("/unknown")
    .expect(404, { code: "NOT_FOUND", message: "Route not found." });
});

test("configuration requires a MongoDB URI, valid port and exact web origin", () => {
  const MONGODB_URI = "mongodb://127.0.0.1:27017/test";
  expect(
    configSchema.parse({ MONGODB_URI, JWT_SECRET, CLIENT_ORIGIN: origin }),
  ).toEqual({
    JWT_SECRET,
    MONGODB_URI,
    PORT: 4000,
    CLIENT_ORIGIN: origin,
  });
  for (const input of [
    {},
    { MONGODB_URI, JWT_SECRET: "short" },
    { MONGODB_URI: "invalid" },
    { MONGODB_URI, PORT: "0" },
    { MONGODB_URI, CLIENT_ORIGIN: "bad" },
    { MONGODB_URI, CLIENT_ORIGIN: origin + "/path" },
  ]) {
    expect(configSchema.safeParse({ JWT_SECRET, ...input }).success).toBe(
      false,
    );
  }
});

import { CommentaryJob } from "../ai/commentary.js";
import { randomBytes } from "node:crypto";
import { once } from "node:events";
import mongoose from "mongoose";
import { MongoMemoryReplSet } from "mongodb-memory-server-core";
import request from "supertest";
import { WebSocket } from "ws";
import { beforeAll, beforeEach, afterAll, expect, test, vi } from "vitest";
import type { Delivery } from "@krikbuzz/shared";
import { connectDatabase } from "../../database.js";
import { createApp } from "../../app.js";
import { startSession } from "../auth/sessions.js";
import { User } from "../auth/user.js";
import { Ball, Match, MatchCycle, Over } from "../matches/match-models.js";
import { createSimulator, initializeDemo } from "../matches/simulator.js";
import { createMatchHub } from "../matches/match-hub.js";
import { Prediction, settlePredictions, pointsFor } from "./predictions.js";

const secret = randomBytes(32).toString("hex");
const hub = createMatchHub();
let outcome: Delivery = 0;
const simulator = createSimulator(() => outcome, hub.publish);
const app = createApp("http://localhost:5173", secret, simulator);
const api = request(app);
const path = "/api/matches/demo/";
let replica: MongoMemoryReplSet;
const tokens: string[] = [];
beforeAll(async () => {
  replica = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
  await connectDatabase(replica.getUri("predictions_test"));
  for (const name of ["A", "B", "C"]) {
    const user = await User.create({
      name,
      email: name + "@example.test",
      passwordHash: "unused",
      role: name === "C" ? "admin" : "fan",
    });
    tokens.push((await startSession(secret, user)).body.token);
  }
}, 600000);
beforeEach(async () => {
  await Promise.all([
    Prediction.deleteMany(),
    Ball.deleteMany(),
    CommentaryJob.deleteMany(),
    Match.deleteMany(),
    MatchCycle.deleteMany(),
    Over.deleteMany(),
  ]);
  await initializeDemo();
});
afterAll(async () => {
  await hub.close();
  await mongoose.disconnect();
  await replica?.stop();
});
function predict(over = 1, bucket = "0-5", user = 0, innings = 1) {
  return api
    .post(path + "predictions")
    .auth(tokens[user], { type: "bearer" })
    .send({ innings, over, bucket });
}
async function play(d: Delivery, n = 1) {
  outcome = d;
  for (let i = 0; i < n; i++) await simulator.simulate();
}
const board = () => api.get(path + "leaderboard").expect(200);

test("private predictions restore by authenticated owner and exact window", async () => {
  const url = path + "predictions/me";
  const window = { cycleId: 1, innings: 1, over: 1 };
  const mine = (user = 0, over = 1) =>
    api
      .get(url)
      .auth(tokens[user], { type: "bearer" })
      .query({ ...window, over });
  await api.get(url).query(window).expect(401);
  await mine().query({ userId: "other" }).expect(400);
  await predict(1, "6-10").expect(201);
  await mine()
    .expect("Cache-Control", /no-store/)
    .expect(200, {
      prediction: { ...window, bucket: "6-10", status: "PENDING" },
    });
  await mine(1).expect(200, { prediction: null });
  const recent = path + "predictions/recent";
  await api.get(recent).expect(401);
  await api
    .get(recent)
    .auth(tokens[1], { type: "bearer" })
    .expect(200, { predictions: [] });
  await play(1, 6);
  await mine(0, 2).expect(200, { prediction: null });
  expect((await mine()).body.prediction.status).toBe("SETTLED");
  await api
    .get(recent)
    .auth(tokens[0], { type: "bearer" })
    .expect("Cache-Control", /no-store/)
    .expect(200, {
      predictions: [
        { ...window, bucket: "6-10", points: 10, status: "SETTLED" },
      ],
    });
});

test("public standings, authenticated input, unknown match and unopened overs", async () => {
  await api.post(path + "predictions").expect(401);
  await api.get("/api/matches/unknown/leaderboard").expect(404);
  await predict(0).expect(400);
  await predict(21).expect(400);
  await predict(1, "5-10").expect(400);
  await predict(2).expect(409);
  await predict(1, "0-5", 0, 2).expect(409);
  expect((await board()).body).toMatchObject({
    leaderboard: [],
    open: { cycleId: 1, innings: 1, over: 1 },
  });
});

test("concurrent duplicates commit one prediction and roll back duplicate counter writes", async () => {
  const responses = await Promise.all(
    Array.from({ length: 6 }, () => predict()),
  );
  expect(responses.map((r) => r.status).sort()).toEqual([
    201, 409, 409, 409, 409, 409,
  ]);
  expect(await Prediction.countDocuments()).toBe(1);
  expect((await Over.findOne().orFail()).predictionCount).toBe(1);
}, 20000);

test("wide locks immediately, next over stays open through the boundary, no-ball locks it", async () => {
  await play("wide");
  await predict().expect(409);
  await predict(2).expect(201);
  await play(0, 5);
  await predict(2, "6-10", 1).expect(201);
  await play(0);
  await predict(2, "11+", 2).expect(201);
  await play({ noBall: 0 });
  await predict(2)
    .expect(409)
    .expect((r) => {
      expect(r.body.code).toBe("PREDICTION_LOCKED");
    });
  await predict(3).expect(201);
});

test("submission racing first delivery is either committed before lock or refused", async () => {
  const [response] = await Promise.all([predict(), play("wide")]);
  expect([201, 409]).toContain(response.status);
  await predict(1, "0-5", 1).expect(409);
  await play(0, 6);
  expect(await Prediction.countDocuments({ status: "PENDING" })).toBe(0);
  expect(await Prediction.countDocuments({ points: 10 })).toBe(
    response.status === 201 ? 1 : 0,
  );
});

test("extras, exact, adjacent, miss, retry and committed socket refresh", async () => {
  const server = app.listen(0, "127.0.0.1");
  server.on("upgrade", hub.upgrade);
  await once(server, "listening");
  const address = server.address();
  if (!address || typeof address === "string") throw Error("missing address");
  const socket = new WebSocket(
    "ws://127.0.0.1:" + address.port + "/ws?matchId=demo&since=0",
  );
  const events: string[] = [];
  socket.on("message", (d) => events.push(JSON.parse(d.toString()).type));
  try {
    await vi.waitFor(() => expect(events).toEqual(["replay_complete"]));
    await predict().expect(201);
    await predict(1, "6-10", 1).expect(201);
    await predict(1, "11+", 2).expect(201);
    await play("wide");
    await play({ noBall: 0 });
    await play(6);
    await play(3);
    await play(0, 4);
    await vi.waitFor(() =>
      expect(events.filter((e) => e === "leaderboard")).toHaveLength(2),
    );
    expect(events.slice(-2)).toEqual(["ball", "leaderboard"]);
    await mongoose.connection.transaction((session) =>
      settlePredictions(
        { matchId: "demo", cycleId: 1, innings: 1, over: 1 },
        0,
        session,
      ),
    );
    const { body } = await board();
    expect(body.leaderboard).toMatchObject([
      { name: "C", points: 10 },
      { name: "B", points: 3 },
      { name: "A", points: 0 },
    ]);
    expect(JSON.stringify(body)).not.toContain("email");
  } finally {
    socket.terminate();
    server.close();
  }
}, 20000);

test("last wicket settles partial over, voids next, winning wide settles before cycle reset", async () => {
  await play("wicket", 6);
  await predict(2).expect(201);
  await play("wicket");
  await predict(3).expect(201);
  await play("wicket", 3);
  expect((await board()).body.leaderboard).toMatchObject([{ points: 10 }]);
  expect(await Prediction.findOne({ over: 3 })).toMatchObject({
    status: "VOID",
    points: 0,
  });
  await predict(1, "0-5", 0, 2).expect(201);
  await play("wide");
  expect(await Prediction.findOne({ innings: 2 })).toMatchObject({
    status: "SETTLED",
    points: 10,
  });
  expect((await board()).body).toMatchObject({ cycleId: 2, leaderboard: [] });
  await api
    .post(path + "predictions")
    .auth(tokens[0], { type: "bearer" })
    .send({ innings: 1, over: 1, cycleId: 1, bucket: "0-5" })
    .expect(409);
  await predict().expect(201);
}, 20000);

test.each([5, 10])(
  "winning double stops at bucket edge %i",
  async (target) => {
    await play(1, target - 1);
    await play("wicket", 10);
    await predict(1, target === 5 ? "0-5" : "6-10", 0, 2).expect(201);
    if (target === 5) await play(4);
    else {
      await play(6);
      await play(3);
    }
    await play(2);
    expect(await Over.findOne({ innings: 2 })).toMatchObject({
      totalRuns: target,
    });
    expect(await Prediction.findOne()).toMatchObject({ points: 10 });
  },
  20000,
);

test("adjacency works both ways at each boundary", () => {
  expect([5, 6, 10, 11].map((total) => pointsFor("6-10", total))).toEqual([
    3, 10, 10, 3,
  ]);
  expect(pointsFor("11+", 5)).toBe(0);
  expect(pointsFor("0-5", 6)).toBe(3);
});

test("shared ranks use stable user IDs and aggregate across overs", async () => {
  await predict().expect(201);
  await predict(1, "0-5", 1).expect(201);
  await predict(1, "6-10", 2).expect(201);
  await play(0, 6);
  const rows = (await board()).body.leaderboard;
  expect(rows).toMatchObject([
    { rank: 1, points: 10 },
    { rank: 1, points: 10 },
    { rank: 3, points: 3 },
  ]);
  expect(rows[0].userId < rows[1].userId).toBe(true);
  await predict(2).expect(201);
  await play(0, 6);
  expect((await board()).body.leaderboard[0]).toMatchObject({
    name: "A",
    points: 20,
  });
}, 20000);

test("a failed ball rolls back settlement before a successful retry", async () => {
  await predict().expect(201);
  await play(0, 5);
  const duplicate = await Ball.create({
    matchId: "demo",
    cycleId: 1,
    innings: 1,
    over: 1,
    seq: 6,
    delivery: 0,
    scoreAfter: { runs: 0 },
  });
  await expect(play(0)).rejects.toMatchObject({ code: 11000 });
  expect(await Prediction.findOne()).toMatchObject({
    status: "PENDING",
    points: 0,
  });
  expect((await board()).body.leaderboard).toEqual([]);
  await duplicate.deleteOne();
  await play(0);
  expect((await board()).body.leaderboard).toMatchObject([{ points: 10 }]);
}, 20000);

test("a submission racing the last wicket cannot leave a pending prediction", async () => {
  await play("wicket", 9);
  const [response] = await Promise.all([predict(3), play("wicket")]);
  expect([201, 409]).toContain(response.status);
  expect(await Prediction.countDocuments({ status: "PENDING" })).toBe(0);
  expect(await Prediction.countDocuments({ status: "VOID", points: 0 })).toBe(
    response.status === 201 ? 1 : 0,
  );
  expect((await board()).body.leaderboard).toEqual([]);
}, 20000);

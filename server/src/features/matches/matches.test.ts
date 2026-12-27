import { CommentaryJob } from "../ai/commentary.js";
import { randomBytes } from "node:crypto";
import type {
  BallsResponse,
  MatchesResponse,
  SimulateResponse,
} from "@krikbuzz/shared";
import { startSession } from "../auth/sessions.js";
import mongoose from "mongoose";
import { MongoMemoryReplSet } from "mongodb-memory-server-core";
import request from "supertest";
import { afterAll, beforeAll, beforeEach, expect, test, vi } from "vitest";
import { createApp } from "../../app.js";
import {
  applyDelivery,
  createMatch,
  type Delivery,
} from "../cricket/cricket.js";
import { connectDatabase } from "../../database.js";
import { Ball, Match, MatchCycle, Over } from "./match-models.js";
import { createSimulator, initializeDemo } from "./simulator.js";
import { User } from "../auth/user.js";

const secret = randomBytes(32).toString("hex");
const origin = "http://localhost:5173";
const path = "/api/matches/demo";
let replica: MongoMemoryReplSet;
let uri: string;
let admin: string;
let fan: string;

async function token(role: "fan" | "admin") {
  const user = await User.create({
    name: role,
    email: role + "@example.test",
    role,
    passwordHash: "unused",
  });
  return "Bearer " + (await startSession(secret, user)).body.token;
}

beforeAll(async () => {
  replica = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
  uri = replica.getUri("matches_test");
  await connectDatabase(uri);
  admin = await token("admin");
  fan = await token("fan");
}, 600000);

afterAll(async () => {
  await mongoose.disconnect();
  await replica?.stop();
});

beforeEach(async () => {
  await Promise.all([
    Ball.deleteMany(),
    CommentaryJob.deleteMany(),
    Over.deleteMany(),
    MatchCycle.deleteMany(),
    Match.deleteMany(),
  ]);
  await initializeDemo();
});

test("public match snapshot, empty history, cursor validation and admin access", async () => {
  const api = request(createApp(origin, secret));
  const list = await api.get("/api/matches").expect(200);
  expect(list.body.matches).toMatchObject([
    {
      id: "demo",
      lastSeq: 0,
      cycleId: 1,
      innings: 1,
      status: "LIVE",
      score: { runs: 0, wickets: 0, legalBalls: 0 },
    },
  ]);
  await api.get(path + "/balls").expect(200, { balls: [] });
  for (const since of [
    "-1",
    "1.5",
    "abc",
    "",
    "9007199254740992",
    "1&since=2",
  ]) {
    await api.get(path + "/balls?since=" + since).expect(400);
  }
  await api.get("/api/matches/missing/balls").expect(404);
  await api.post(path + "/simulate").expect(401);
  await api
    .post(path + "/simulate")
    .set("Authorization", fan)
    .expect(403);
  await api
    .post("/api/matches/missing/simulate")
    .set("Authorization", admin)
    .expect(404);
  expect(await Ball.countDocuments()).toBe(0);
});

test("concurrent admin calls and a queued simulator delivery produce one ordered history", async () => {
  const simulator = createSimulator(() => 1);
  const api = request(createApp(origin, secret, simulator));
  const calls = Array.from({ length: 12 }, () =>
    api
      .post(path + "/simulate")
      .set("Authorization", admin)
      .expect(200)
      .then((r) => r.body.ball.seq),
  );
  const sequences = await Promise.all([
    ...calls,
    simulator.simulate().then((ball) => ball.seq),
  ]);
  expect(sequences.sort((a, b) => a - b)).toEqual(
    Array.from({ length: 13 }, (_, i) => i + 1),
  );
  const history = await api.get(path + "/balls?since=2").expect(200);
  expect(history.body.balls.map((b: { seq: number }) => b.seq)).toEqual([
    3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13,
  ]);
  expect(history.body.balls[10]).toMatchObject({
    matchId: "demo",
    over: 3,
    scoreAfter: { runs: 13, overs: "2.1" },
  });
  await api.get(path + "/balls?since=13").expect(200, { balls: [] });
  expect(await Over.findOne({ over: 1 })).toMatchObject({
    status: "SETTLED",
    totalRuns: 6,
    legalBalls: 6,
  });
  expect(await Over.findOne({ over: 3 })).toMatchObject({
    status: "LOCKED",
    totalRuns: 1,
  });
}, 20000);

test("replay returns every sequence across cursor batches and cycles", async () => {
  let state = createMatch();
  const records = Array.from({ length: 260 }, () => {
    const next = applyDelivery(state, 0);
    state = next.state;
    return { matchId: "demo", ...next.ball };
  });
  await Ball.insertMany(records);
  await Match.updateOne({ _id: "demo" }, { state });
  const api = request(createApp(origin, secret));
  const history = await api.get(path + "/balls?since=0").expect(200);
  expect(history.body.balls.map((ball: { seq: number }) => ball.seq)).toEqual(
    records.map((ball) => ball.seq),
  );
});

test("admin delivery, replay and public score agree on the committed ball", async () => {
  const api = request(
    createApp(
      origin,
      secret,
      createSimulator(() => 4),
    ),
  );
  const simulated: SimulateResponse = (
    await api
      .post(path + "/simulate")
      .set("Authorization", admin)
      .expect(200)
  ).body;
  const replay: BallsResponse = (
    await api.get(path + "/balls?since=0").expect(200)
  ).body;
  const list: MatchesResponse = (await api.get("/api/matches").expect(200))
    .body;
  expect(replay.balls).toEqual([
    { ...simulated.ball, createdAt: expect.any(String) },
  ]);
  const card = await api.get(path + "/scorecard").expect(200);
  expect(card.body).toMatchObject({
    lastSeq: simulated.ball.seq,
    current: { score: simulated.ball.scoreAfter },
  });
  expect(card.body.current.batters[0]).toMatchObject({
    runs: 4,
    fours: 1,
    striking: true,
    strikeRate: 400,
  });
  expect(card.body.current.bowlers[0].economy).toBe(24);
  expect(card.body.current.batters[1].strikeRate).toBeNull();
  expect(card.body.current.bowlers[1].economy).toBeNull();
  await api.get("/api/matches/unknown/scorecard").expect(404);
  expect(list.matches[0].lastSeq).toBe(simulated.ball.seq);
  expect(list.matches[0].score).toEqual(simulated.ball.scoreAfter);
});

test("duplicate sequence aborts the entire transaction and the queue recovers", async () => {
  const simulator = createSimulator(() => 4);
  const duplicate = await Ball.create({
    matchId: "demo",
    cycleId: 1,
    innings: 1,
    over: 1,
    seq: 1,
    delivery: 4,
    scoreAfter: { runs: 4 },
  });
  await expect(simulator.simulate()).rejects.toMatchObject({ code: 11000 });
  expect((await Match.findById("demo").orFail()).state.seq).toBe(0);
  expect(await MatchCycle.findOne()).toMatchObject({ first: { runs: 0 } });
  expect(await Over.countDocuments()).toBe(1);
  expect(await Over.findOne()).toMatchObject({ status: "OPEN", totalRuns: 0 });
  await duplicate.deleteOne();
  expect((await simulator.simulate()).seq).toBe(1);
});

test("restart reloads strike, free hit, extras and cursor from the committed snapshot", async () => {
  await createSimulator(() => ({ noBall: 1 })).simulate();
  await mongoose.disconnect();
  await connectDatabase(uri);
  await initializeDemo();
  const simulator = createSimulator((freeHit) => (freeHit ? 6 : "wicket"));
  const api = request(createApp(origin, secret, simulator));
  const response = await api
    .post(path + "/simulate")
    .set("Authorization", admin)
    .expect(200);
  expect(response.body.ball).toMatchObject({
    seq: 2,
    batter: "Neel",
    scoreAfter: { runs: 8, legalBalls: 1 },
  });
  expect(await MatchCycle.countDocuments()).toBe(1);
  expect(await Over.findOne({ over: 1 })).toMatchObject({
    totalRuns: 8,
    legalBalls: 1,
  });
  expect(await Ball.countDocuments()).toBe(2);
}, 15000);

test("all out and chase preserve final stats, void unstarted overs and roll over without gaps", async () => {
  let outcome: Delivery = "wicket";
  const simulator = createSimulator(() => outcome);
  const api = request(createApp(origin, secret, simulator));
  for (let i = 0; i < 10; i++) await simulator.simulate();
  expect((await api.get("/api/matches")).body.matches[0]).toMatchObject({
    innings: 2,
    target: 1,
    lastSeq: 10,
  });
  outcome = "wide";
  await simulator.simulate();
  await simulator.simulate();
  const history = await api.get(path + "/balls?since=9").expect(200);
  expect(history.body.balls).toMatchObject([
    {
      seq: 10,
      cycleId: 1,
      innings: 1,
      inningsEnded: true,
      scoreAfter: { wickets: 10 },
    },
    {
      seq: 11,
      cycleId: 1,
      innings: 2,
      inningsEnded: true,
      result: { byWickets: 10 },
    },
    { seq: 12, cycleId: 2, innings: 1, isLegal: false },
  ]);
  expect(await MatchCycle.findOne({ cycleId: 1 })).toMatchObject({
    status: "COMPLETED",
    first: { wickets: 10 },
    second: { runs: 1 },
  });
  expect(await Over.findOne({ cycleId: 1, innings: 1, over: 3 })).toMatchObject(
    { status: "VOID" },
  );
  expect(await Over.findOne({ cycleId: 1, innings: 2, over: 1 })).toMatchObject(
    { status: "SETTLED", totalRuns: 1, legalBalls: 0 },
  );
  expect(await Over.findOne({ cycleId: 2, over: 1 })).toMatchObject({
    status: "LOCKED",
    legalBalls: 0,
  });
});

test("automatic simulation commits without viewers and stops cleanly", async () => {
  const simulator = createSimulator(() => 0);
  const stop = simulator.start();
  try {
    await vi.waitFor(
      async () => expect(await Ball.countDocuments()).toBeGreaterThanOrEqual(2),
      {
        timeout: 7000,
        interval: 100,
      },
    );
    const [first, second] = await Ball.find().sort({ seq: 1 }).limit(2).lean();
    expect(
      second.createdAt.getTime() - first.createdAt.getTime(),
    ).toBeLessThanOrEqual(3000);
  } finally {
    stop();
    await simulator.drain();
  }
}, 8000);

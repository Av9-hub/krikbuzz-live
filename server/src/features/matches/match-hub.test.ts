import { CommentaryJob } from "../ai/commentary.js";
import { randomBytes } from "node:crypto";
import { once } from "node:events";
import type { Server } from "node:http";
import type { BallEvent, ReplayComplete, Delivery } from "@krikbuzz/shared";
import request from "supertest";
import { WebSocket } from "ws";
import mongoose from "mongoose";
import { MongoMemoryReplSet } from "mongodb-memory-server-core";
import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  expect,
  test,
  vi,
} from "vitest";
import { User } from "../auth/user.js";
import { startSession } from "../auth/sessions.js";
import { createApp } from "../../app.js";
import { connectDatabase } from "../../database.js";
import { createMatchHub } from "./match-hub.js";
import { Ball, Match, MatchCycle, Over } from "./match-models.js";
import * as queries from "./matches.queries.js";
import { createSimulator, initializeDemo } from "./simulator.js";
import { applyDelivery, createMatch } from "../cricket/cricket.js";

let replica: MongoMemoryReplSet;
let server: Server;
let hub: ReturnType<typeof createMatchHub>;
let simulator: ReturnType<typeof createSimulator>;
let outcome: Delivery;
let url: string;
const secret = randomBytes(32).toString("hex");
const committed = new Map<number, number>();

beforeAll(async () => {
  replica = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
  await connectDatabase(replica.getUri("ws_test"));
}, 600000);
afterAll(async () => {
  await mongoose.disconnect();
  await replica?.stop();
});

beforeEach(async () => {
  await Promise.all([
    Ball.deleteMany(),
    CommentaryJob.deleteMany(),
    Match.deleteMany(),
    MatchCycle.deleteMany(),
    Over.deleteMany(),
  ]);
  await initializeDemo();
  committed.clear();
  outcome = 1;
  hub = createMatchHub(500);
  simulator = createSimulator(
    () => outcome,
    (ball) => {
      committed.set(ball.seq, performance.now());
      hub.publish(ball);
    },
  );
  server = createApp("http://localhost:5173", secret, simulator).listen(
    0,
    "127.0.0.1",
  );
  server.on("upgrade", hub.upgrade);
  await once(server, "listening");
  const address = server.address();
  if (!address || typeof address === "string")
    throw new Error("Missing test port");
  url = "ws://127.0.0.1:" + address.port + "/ws";
});
afterEach(async () => {
  vi.restoreAllMocks();
  server.close();
  await hub.close();
  await simulator.drain();
});

function connect(since = 0, autoPong = true) {
  const socket = new WebSocket(url + "?matchId=demo&since=" + since, {
    autoPong,
  });
  const balls: BallEvent[] = [];
  const received: number[] = [];
  const markers: number[] = [];
  socket.on("message", (data) => {
    const time = performance.now();
    const event: BallEvent | ReplayComplete = JSON.parse(data.toString());
    if (event.type === "replay_complete") markers.push(event.lastSeq);
    else {
      balls.push(event);
      received.push(time);
    }
  });
  return { socket, balls, received, markers };
}

function sequences(count: number, start = 1) {
  return Array.from({ length: count }, (_, i) => i + start);
}

test("50 public sockets each receive all 20 committed deliveries in under a second", async () => {
  const clients = Array.from({ length: 50 }, () => connect());
  await vi.waitFor(
    () => expect(clients.every((c) => c.markers.length === 1)).toBe(true),
    { timeout: 10000 },
  );
  expect(hub.size).toBe(50);
  for (let i = 0; i < 20; i++) {
    outcome = i % 4 === 0 ? "wide" : 1;
    await simulator.simulate();
  }
  await vi.waitFor(
    () => expect(clients.every((c) => c.balls.length >= 20)).toBe(true),
    { timeout: 2500 },
  );
  const expected = sequences(20);
  expect([...committed.keys()]).toEqual(expected);
  expect(await Ball.countDocuments()).toBe(20);
  const samples = clients
    .flatMap((client) => {
      expect(client.balls.map((b) => b.seq)).toEqual(expected);
      expect(
        client.balls.every((b) => b.type === "ball" && b.matchId === "demo"),
      ).toBe(true);
      const times = client.balls.map(
        (b, i) => client.received[i] - committed.get(b.seq)!,
      );
      expect(Math.max(...times)).toBeLessThan(1000);
      return times;
    })
    .sort((a, b) => a - b);
  console.log("50 clients x 20 deliveries, commit-to-receive ms", {
    samples: samples.length,
    median: samples[499],
    p95: samples[949],
    p99: samples[989],
    max: samples[999],
  });
}, 30000);

test("reconnect after 12 missed balls across cycles, with commits during replay", async () => {
  const initial = connect();
  await vi.waitFor(() => expect(initial.markers).toEqual([0]));
  outcome = "wicket";
  await simulator.simulate();
  await vi.waitFor(() => expect(initial.balls[0]?.seq).toBe(1));
  initial.socket.close();
  await once(initial.socket, "close");
  await vi.waitFor(() => expect(hub.size).toBe(0));
  for (let i = 0; i < 9; i++) await simulator.simulate();
  outcome = "wide";
  for (let i = 0; i < 3; i++) await simulator.simulate();

  // Pause the real database cursor on its second read to force replay overlap.
  let resume!: () => void;
  const gate = new Promise<void>((resolve) => {
    resume = resolve;
  });
  const original = queries.replayCursor;
  vi.spyOn(queries, "replayCursor").mockImplementationOnce((...args) => {
    const cursor = original(...args);
    const next = cursor.next.bind(cursor);
    vi.spyOn(cursor, "next")
      .mockImplementationOnce(() => next())
      .mockImplementationOnce(async () => {
        await gate;
        return next();
      });
    return cursor;
  });
  const client = connect(1);
  try {
    await vi.waitFor(() => expect(client.balls.map((b) => b.seq)).toEqual([2]));
    const ball = await simulator.simulate();
    await simulator.simulate();
    hub.publish(ball);
    expect(client.markers).toEqual([]);
  } finally {
    resume();
  }
  await vi.waitFor(() => expect(client.markers).toEqual([15]));
  const live = await simulator.simulate();
  hub.publish(live);
  await vi.waitFor(() => expect(client.balls.length).toBe(15));
  expect(client.balls.map((b) => b.seq)).toEqual(sequences(15, 2));
  expect(client.balls[9]).toMatchObject({
    seq: 11,
    cycleId: 1,
    inningsEnded: true,
  });
  expect(client.balls[10]).toMatchObject({ seq: 12, cycleId: 2 });
  expect(client.balls.at(-1)).toEqual({ ...live, type: "ball" });
}, 15000);

test("since=0 replays across database batches without a display limit", async () => {
  let state = createMatch();
  const history = sequences(260).map(() => {
    const result = applyDelivery(state, 0);
    state = result.state;
    return { ...result.ball, matchId: "demo", inningsEnded: false };
  });
  await Ball.insertMany(history);
  await Match.updateOne({ _id: "demo" }, { state });
  const client = connect();
  await vi.waitFor(() => expect(client.markers).toEqual([260]), {
    timeout: 5000,
  });
  expect(client.balls.map((b) => b.seq)).toEqual(sequences(260));
}, 10000);

test("rollback stays silent, duplicates are ignored and a gap never advances the cursor", async () => {
  const client = connect();
  await vi.waitFor(() => expect(client.markers).toEqual([0]));
  await MatchCycle.updateOne({ matchId: "demo" }, { status: "COMPLETED" });
  await expect(simulator.simulate()).rejects.toThrow("Missing active cycle");
  expect(committed.size).toBe(0);
  await MatchCycle.updateOne({ matchId: "demo" }, { status: "LIVE" });
  const ball = await simulator.simulate();
  hub.publish({ ...ball, matchId: "other", seq: 2 });
  hub.publish(ball);
  hub.publish({ ...ball, seq: 3 });
  const [code] = await once(client.socket, "close");
  expect(code).toBe(1011);
  expect(client.balls.map((b) => b.seq)).toEqual([1]);
});

test("reject malformed subscriptions and future cursors", async () => {
  for (const query of [
    "",
    "?since=0",
    "?matchId=demo",
    "?matchId=other&since=0",
    "?matchId=demo&matchId=demo&since=0",
    ...["-1", "1.1", "abc", "9007199254740992", "0&since=1"].map(
      (v) => "?matchId=demo&since=" + v,
    ),
  ]) {
    const socket = new WebSocket(url + query);
    const [error] = await once(socket, "error");
    expect(error.message).toContain("400");
  }
  const future = connect(1);
  expect((await once(future.socket, "close"))[0]).toBe(1008);
  await vi.waitFor(() => expect(hub.size).toBe(0));
});

test("heartbeat removes nonresponders and shutdown closes healthy sockets", async () => {
  const healthy = connect();
  const dead = connect(0, false);
  expect((await once(dead.socket, "close"))[0]).toBe(1006);
  await vi.waitFor(() => expect(hub.size).toBe(1));
  const closed = once(healthy.socket, "close");
  await hub.close();
  expect((await closed)[0]).toBe(1001);
  expect(hub.size).toBe(0);
});

test("public socket survives login, refresh and server logout", async () => {
  const client = connect();
  await vi.waitFor(() => expect(client.markers).toEqual([0]));
  const api = request(server);
  const origin = "http://localhost:5173";
  const registered = await api
    .post("/api/auth/signup")
    .send({
      email: "stream@example.org",
      name: "Fan",
      password: randomBytes(16).toString("hex"),
    })
    .expect(201);
  await simulator.simulate();
  const renewed = await api
    .post("/api/auth/refresh")
    .set("Origin", origin)
    .set("X-CSRF", "1")
    .set("Cookie", registered.get("Set-Cookie")![0].split(";")[0])
    .expect(200);
  await simulator.simulate();
  await api
    .post("/api/auth/logout")
    .set("Origin", origin)
    .set("X-CSRF", "1")
    .set("Cookie", renewed.get("Set-Cookie")![0].split(";")[0])
    .expect(204);
  await simulator.simulate();
  await vi.waitFor(() =>
    expect(client.balls.map((b) => b.seq)).toEqual([1, 2, 3]),
  );
  expect(client.socket.readyState).toBe(WebSocket.OPEN);
}, 10000);

test("simulated backpressure drops a slow socket and durable replay recovers its ball", async () => {
  const client = connect();
  await vi.waitFor(() => expect(client.markers).toEqual([0]));
  // Only the server's outgoing byte counter is simulated.
  vi.spyOn(WebSocket.prototype, "bufferedAmount", "get").mockReturnValueOnce(
    1024 * 1024,
  );
  const closed = once(client.socket, "close");
  await simulator.simulate();
  await closed;
  expect(client.balls).toEqual([]);
  const recovered = connect();
  await vi.waitFor(() => expect(recovered.markers).toEqual([1]));
  expect(recovered.balls[0]?.seq).toBe(1);
});

test("admin HTTP simulation and automatic ticks publish through the same queue", async () => {
  const user = await User.create({
    email: "ws-admin@example.org",
    name: "Admin",
    role: "admin",
    passwordHash: "unused",
  });
  const { body } = await startSession(secret, user);
  const client = connect();
  await vi.waitFor(() => expect(client.markers).toEqual([0]));
  const response = await request(server)
    .post("/api/matches/demo/simulate")
    .auth(body.token, { type: "bearer" })
    .expect(200);
  const stop = simulator.start();
  try {
    await vi.waitFor(() => expect(client.balls.length).toBe(2), {
      timeout: 5500,
    });
    expect(client.balls[0]).toEqual({ ...response.body.ball, type: "ball" });
    expect(client.balls[1].seq).toBe(2);
  } finally {
    stop();
  }
}, 10000);

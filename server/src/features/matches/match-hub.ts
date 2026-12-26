import type { ChatEvent, CommentaryEvent } from "@krikbuzz/shared";
import type { IncomingMessage } from "node:http";
import type { Duplex } from "node:stream";
import type {
  LeaderboardEvent,
  BallEvent,
  MatchBall,
  ReplayComplete,
} from "@krikbuzz/shared";
import { WebSocket, WebSocketServer } from "ws";
import { cursor, lastSequence, replayCursor } from "./matches.queries.js";

interface Subscriber {
  socket: WebSocket;
  last: number;
  alive: boolean;
  pending: Map<number, string> | null;
}

function encode(ball: MatchBall) {
  return JSON.stringify({ ...ball, type: "ball" } satisfies BallEvent);
}

function send(client: Subscriber, seq: number, message: string) {
  const { socket } = client;
  if (socket.readyState !== WebSocket.OPEN) return false;
  if (seq <= client.last) return true;
  if (seq !== client.last + 1) {
    socket.close(1011, "Sequence gap. Reconnect from last applied ball.");
    return false;
  }
  if (socket.bufferedAmount + Buffer.byteLength(message) > 1024 * 1024) {
    socket.terminate();
    return false;
  }
  socket.send(message);
  client.last = seq;
  return true;
}

async function replay(client: Subscriber, matchId: string) {
  const { socket, pending } = client;
  const high = await lastSequence(matchId);
  if (socket.readyState !== WebSocket.OPEN || !pending) return;
  if (high === undefined || client.last > high) {
    socket.close(1008, "Invalid replay cursor");
    return;
  }
  if (client.last < high) {
    const balls = replayCursor(matchId, client.last, high, false);
    try {
      for await (const ball of balls) {
        if (!send(client, ball.seq, encode(ball))) return;
      }
    } finally {
      await balls.close();
    }
  }
  if (socket.readyState !== WebSocket.OPEN) return;
  if (client.last !== high) {
    socket.close(1011, "Incomplete history");
    return;
  }
  // No await between draining and switching to live. Entries already in history are ignored.
  for (const [seq, message] of [...pending].sort(([a], [b]) => a - b)) {
    if (!send(client, seq, message)) return;
  }
  client.pending = null;
  socket.send(
    JSON.stringify({
      type: "replay_complete",
      matchId,
      lastSeq: client.last,
    } satisfies ReplayComplete),
  );
}

export function createMatchHub(heartbeatMs = 30000) {
  const server = new WebSocketServer({
    noServer: true,
    maxPayload: 1024,
    perMessageDeflate: false,
  });
  const rooms = new Map<string, Set<Subscriber>>();
  let closing = false;

  function upgrade(req: IncomingMessage, stream: Duplex, head: Buffer) {
    stream.once("error", () => stream.destroy());
    const reject = (status: string) =>
      stream.end(
        "HTTP/1.1 " +
          status +
          "\r\nConnection: close\r\nContent-Length: 0\r\n\r\n",
      );
    if (closing) return reject("503 Service Unavailable");
    const url = req.url ?? "";
    if (url.split("?", 1)[0] !== "/ws") return reject("404 Not Found");
    const params = new URLSearchParams(url.slice(3));
    const matchId = params.get("matchId");
    const since = cursor.safeParse(params.get("since"));
    if (
      params.getAll("matchId").length !== 1 ||
      matchId !== "demo" ||
      params.getAll("since").length !== 1 ||
      !since.success
    )
      return reject("400 Bad Request");

    server.handleUpgrade(req, stream, head, (socket) => {
      const room = rooms.get(matchId) ?? new Set<Subscriber>();
      rooms.set(matchId, room);
      const client: Subscriber = {
        socket,
        last: since.data,
        alive: true,
        pending: new Map(),
      };
      room.add(client);
      socket.on("pong", () => {
        client.alive = true;
      });
      socket.on("error", () => socket.terminate());
      socket.on("message", () => socket.close(1008, "Read only"));
      socket.once("close", () => {
        room.delete(client);
        if (!room.size) rooms.delete(matchId);
        client.pending?.clear();
      });
      // Register first so commits racing with the high-water read cannot be lost.
      void replay(client, matchId).catch(() =>
        socket.close(1011, "Replay unavailable"),
      );
    });
  }

  function publish(ball: MatchBall, refresh = false) {
    const room = rooms.get(ball.matchId);
    if (!room) return;
    const message = encode(ball);
    const update = refresh
      ? JSON.stringify({
          type: "leaderboard",
          matchId: ball.matchId,
          cycleId: ball.result ? ball.cycleId + 1 : ball.cycleId,
        } satisfies LeaderboardEvent)
      : null;
    for (const client of room) {
      if (
        client.socket.readyState !== WebSocket.OPEN ||
        ball.seq <= client.last
      )
        continue;
      if (client.pending) {
        client.pending.set(ball.seq, message);
        if (client.pending.size > 512)
          client.socket.close(1013, "Replay backlog");
      } else if (send(client, ball.seq, message) && update)
        client.socket.send(update);
    }
  }

  function publishUpdate(event: ChatEvent | CommentaryEvent) {
    const message = JSON.stringify(event);
    const size = Buffer.byteLength(message);
    for (const { socket, pending } of rooms.get(event.matchId) ?? []) {
      // Replaying clients fetch authoritative non-ball history after replay_complete.
      if (pending || socket.readyState !== WebSocket.OPEN) continue;
      if (socket.bufferedAmount + size > 1024 * 1024) socket.terminate();
      else socket.send(message);
    }
  }

  const heartbeat = setInterval(() => {
    for (const room of rooms.values()) {
      for (const client of room) {
        if (client.socket.readyState !== WebSocket.OPEN || !client.alive) {
          client.socket.terminate();
          continue;
        }
        client.alive = false;
        client.socket.ping();
      }
    }
  }, heartbeatMs);
  heartbeat.unref();

  function close() {
    closing = true;
    clearInterval(heartbeat);
    for (const socket of server.clients)
      socket.close(1001, "Server shutting down");
    const deadline = setTimeout(() => {
      for (const socket of server.clients) socket.terminate();
    }, 2000);
    return new Promise<void>((resolve) =>
      server.close(() => {
        clearTimeout(deadline);
        resolve();
      }),
    );
  }
  return {
    upgrade,
    publish,
    publishChat: publishUpdate,
    publishCommentary: publishUpdate,
    close,
    get size() {
      return server.clients.size;
    },
  };
}

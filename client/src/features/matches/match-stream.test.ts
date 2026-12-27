import { afterEach, test, expect, vi } from "vitest";
import { subscribeToMatch } from "./match-stream";

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

test("mock browser socket ignores duplicates and reconnects from last applied seq on gaps", () => {
  vi.useFakeTimers();
  const sockets: FakeSocket[] = [];
  class FakeSocket {
    static OPEN = 1;
    readyState = 1;
    onmessage?: (event: { data: string }) => void;
    onclose?: (event: { code: number }) => void;
    constructor(public url: URL) {
      sockets.push(this);
    }
    sendBall(seq: number) {
      this.onmessage?.({
        data: JSON.stringify({ type: "ball", seq, matchId: "demo" }),
      });
    }
    close() {
      this.readyState = 3;
      this.onclose?.({ code: 1000 });
    }
  }
  vi.stubGlobal("WebSocket", FakeSocket);
  vi.stubGlobal("location", new URL("https://example.org/"));
  const liveFlags: boolean[] = [];
  const applied: number[] = [];
  const refresh = vi.fn();
  const chat = vi.fn();
  const commentary = vi.fn();
  const status = vi.fn();
  const stop = subscribeToMatch(
    "demo",
    7,
    (ball, live) => {
      liveFlags.push(live);
      applied.push(ball.seq);
    },
    refresh,
    chat,
    commentary,
    status,
  );
  for (const type of ["replay_complete", "leaderboard"])
    sockets[0].onmessage?.({
      data: JSON.stringify({ type, matchId: "demo", lastSeq: 7 }),
    });
  sockets[0].onmessage?.({
    data: JSON.stringify({ type: "chat", matchId: "demo", seq: 100 }),
  });
  sockets[0].onmessage?.({
    data: JSON.stringify({ type: "commentary", matchId: "demo", ballSeq: 100 }),
  });
  expect(commentary).toHaveBeenCalledTimes(2);
  expect(chat).toHaveBeenCalledTimes(2);
  expect(refresh).toHaveBeenCalledTimes(2);
  expect(sockets[0].url.href).toBe("wss://example.org/ws?matchId=demo&since=7");
  for (const seq of [8, 8, 7, 10, 11]) sockets[0].sendBall(seq);
  expect(status.mock.calls).toEqual([["Live"], ["Reconnecting"]]);
  vi.advanceTimersByTime(800);
  expect(sockets[1].url.searchParams.get("since")).toBe("8");
  for (const seq of [9, 10, 11]) sockets[1].sendBall(seq);
  expect(applied).toEqual([8, 9, 10, 11]);
  sockets[1].onmessage?.({
    data: JSON.stringify({
      type: "replay_complete",
      matchId: "demo",
      lastSeq: 11,
    }),
  });
  sockets[1].sendBall(12);
  expect(liveFlags).toEqual([true, false, false, false, true]);
  stop();
  vi.runAllTimers();
  expect(sockets).toHaveLength(2);
});

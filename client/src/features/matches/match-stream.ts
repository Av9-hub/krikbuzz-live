import type {
  LeaderboardEvent,
  ChatEvent,
  CommentaryEvent,
  BallEvent,
  ReplayComplete,
} from "@krikbuzz/shared";

// Start from the snapshot cursor. Only advance after the consumer applies a ball.
export function subscribeToMatch(
  matchId: string,
  since: number,
  apply: (ball: BallEvent, live: boolean) => void,
  refreshLeaderboard?: () => void,
  refreshChat?: () => void,
  refreshCommentary?: () => void,
  connection?: (status: "Live" | "Reconnecting" | "Disconnected") => void,
) {
  let last = since;
  let stopped = false;
  let retryMs = 500;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let socket: WebSocket;
  function connect() {
    let live = false;
    const url = new URL("/ws", location.href);
    url.protocol = location.protocol === "https:" ? "wss:" : "ws:";
    url.searchParams.set("matchId", matchId);
    url.searchParams.set("since", String(last));
    socket = new WebSocket(url);
    socket.onmessage = ({ data }) => {
      if (stopped || socket.readyState !== WebSocket.OPEN) return;
      let event:
        | CommentaryEvent
        | ChatEvent
        | LeaderboardEvent
        | BallEvent
        | ReplayComplete;
      try {
        event = JSON.parse(data);
      } catch {
        socket.close();
        return;
      }
      if (!event || event.matchId !== matchId) return;
      if (event.type === "commentary") {
        refreshCommentary?.();
        return;
      }
      if (event.type === "chat") {
        refreshChat?.();
        return;
      }
      if (event.type === "leaderboard") {
        refreshLeaderboard?.();
        return;
      }
      if (event.type === "replay_complete") {
        if (event.lastSeq !== last) socket.close();
        else {
          live = true;
          retryMs = 500;
          connection?.("Live");
          refreshLeaderboard?.();
          refreshChat?.();
          refreshCommentary?.();
        }
        return;
      }
      if (event.type !== "ball" || event.seq <= last) return;
      if (event.seq !== last + 1) {
        socket.close();
        return;
      }
      apply(event, live);
      last = event.seq;
    };
    socket.onclose = ({ code }) => {
      if (stopped) return;
      connection?.(code === 1008 ? "Disconnected" : "Reconnecting");
      if (code === 1008) return;
      timer = setTimeout(connect, retryMs + Math.random() * 250);
      retryMs = Math.min(10000, retryMs * 2);
    };
  }
  connect();
  return () => {
    stopped = true;
    clearTimeout(timer);
    socket.close();
  };
}

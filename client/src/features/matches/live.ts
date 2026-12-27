import { useEffect, useState } from "react";
import type {
  MatchesResponse,
  BallsResponse,
  MatchCard,
  MatchBall,
  SimulateResponse,
} from "@krikbuzz/shared";
import { api, store } from "../../store";
import { subscribeToMatch } from "./match-stream";

export const matches = api.injectEndpoints({
  endpoints: (build) => ({
    snapshot: build.query<{ last: number; balls: MatchBall[] }, void>({
      keepUnusedDataFor: 0,
      async queryFn(_, context, options, get) {
        const list = await get("matches");
        if (list.error) return { error: list.error };
        const demo = (list.data as MatchesResponse).matches.find(
          (m) => m.id === "demo",
        );
        if (!demo) return { error: { status: 404, data: null } };
        const history = await get(
          "matches/demo/balls?since=" + Math.max(0, demo.lastSeq - 10),
        );
        if (history.error) return { error: history.error };
        // Deliveries committed during the history request will arrive through replay.
        const balls = (history.data as BallsResponse).balls.filter(
          (b) => b.seq <= demo.lastSeq,
        );
        return { data: { last: demo.lastSeq, balls } };
      },
    }),
    card: build.query<MatchCard, void>({
      query: () => "matches/demo/scorecard",
      providesTags: ["Card"],
    }),
    simulate: build.mutation<SimulateResponse, void>({
      query: () => ({ url: "matches/demo/simulate", method: "POST" }),
      extraOptions: { protected: true },
    }),
  }),
});

export function useLive() {
  const snapshot = matches.useSnapshotQuery();
  const [status, setStatus] = useState("Connecting");
  const [liveSeq, setLiveSeq] = useState<number>();
  const [balls, setBalls] = useState<MatchBall[]>([]);
  useEffect(() => {
    const initial = snapshot.data;
    if (!initial) return;
    setBalls(initial.balls);
    const refresh = (
      ...tags: ("Card" | "Chat" | "Commentary" | "Leaderboard")[]
    ) => store.dispatch(api.util.invalidateTags(tags));
    return subscribeToMatch(
      "demo",
      initial.last,
      (ball, live) => {
        setLiveSeq(live ? ball.seq : undefined);
        setBalls((previous) => [...previous.slice(-9), ball]);
        refresh("Card");
      },
      () => refresh("Leaderboard"),
      () => refresh("Chat"),
      () => refresh("Commentary"),
      (value) => {
        if (value !== "Live") setLiveSeq(undefined);
        setStatus(value);
        if (value === "Live") refresh("Card");
      },
    );
  }, [snapshot.data]);
  return { snapshot, status, balls, liveSeq };
}

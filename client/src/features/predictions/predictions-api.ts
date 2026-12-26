import type {
  Leaderboard,
  PredictionRequest,
  PredictionWindow,
  Bucket,
} from "@krikbuzz/shared";
import { api } from "../../store";
import { subscribeToMatch } from "../matches/match-stream";

export const predictionsApi = api.injectEndpoints({
  endpoints: (build) => ({
    leaderboard: build.query<Leaderboard, void>({
      query: () => "matches/demo/leaderboard",
      providesTags: ["Leaderboard"],
      async onCacheEntryAdded(
        _,
        { dispatch, cacheDataLoaded, cacheEntryRemoved },
      ) {
        let stop;
        try {
          const { data } = await cacheDataLoaded;
          const refresh = () =>
            dispatch(api.util.invalidateTags(["Commentary"]));
          stop = subscribeToMatch(
            "demo",
            data.lastSeq,
            refresh,
            () => dispatch(api.util.invalidateTags(["Leaderboard"])),
            () => dispatch(api.util.invalidateTags(["Chat"])),
            refresh,
          );
          await cacheEntryRemoved;
        } finally {
          stop?.();
        }
      },
    }),
    predict: build.mutation<
      { prediction: PredictionWindow & { bucket: Bucket } },
      PredictionRequest
    >({
      query: (body) => ({
        url: "matches/demo/predictions",
        method: "POST",
        body,
      }),
      extraOptions: { protected: true },
      invalidatesTags: ["Leaderboard"],
    }),
  }),
});

import type {
  Leaderboard,
  PredictionRequest,
  PredictionWindow,
  RecentPrediction,
  Bucket,
} from "@krikbuzz/shared";
import { api } from "../../store";

export const predictionsApi = api.injectEndpoints({
  endpoints: (build) => ({
    recentPredictions: build.query<{ predictions: RecentPrediction[] }, string>(
      {
        query: () => "matches/demo/predictions/recent",
        extraOptions: { protected: true },
        keepUnusedDataFor: 0,
        providesTags: ["Leaderboard"],
      },
    ),
    leaderboard: build.query<Leaderboard, void>({
      query: () => "matches/demo/leaderboard",
      providesTags: ["Leaderboard"],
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

import type {
  Leaderboard,
  PredictionRequest,
  PredictionWindow,
  Bucket,
} from "@krikbuzz/shared";
import { api } from "../../store";

export const predictionsApi = api.injectEndpoints({
  endpoints: (build) => ({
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

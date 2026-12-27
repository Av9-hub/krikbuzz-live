import { configureStore } from "@reduxjs/toolkit";
import { createApi } from "@reduxjs/toolkit/query/react";
import {
  auth,
  baseQuery,
  changeSession,
  type AuthCommand,
} from "./features/auth/auth";

export const api = createApi({
  baseQuery,
  tagTypes: ["Leaderboard", "Chat", "Commentary", "Card"],
  endpoints: (build) => ({
    session: build.mutation<null, AuthCommand>({ queryFn: changeSession }),
  }),
});

export const store = configureStore({
  devTools: false,
  reducer: { auth: auth.reducer, [api.reducerPath]: api.reducer },
  middleware: (getDefaultMiddleware) =>
    getDefaultMiddleware().concat(api.middleware),
});

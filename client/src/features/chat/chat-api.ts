import type { ChatHistory, ChatRequest, ChatResponse } from "@krikbuzz/shared";
import { api } from "../../store";

export const chatApi = api.injectEndpoints({
  endpoints: (build) => ({
    chat: build.query<ChatHistory, string | undefined>({
      query: (before) => ({ url: "matches/demo/chat", params: { before } }),
      providesTags: (_result, _error, before) => (before ? [] : ["Chat"]),
    }),
    postChat: build.mutation<ChatResponse, ChatRequest>({
      query: (body) => ({ url: "matches/demo/chat", method: "POST", body }),
      extraOptions: { protected: true },
      invalidatesTags: (result) => (result ? ["Chat"] : []),
    }),
  }),
});

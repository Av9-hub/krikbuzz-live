import { useState } from "react";
import type { AskRequest, AskResponse, CommentaryItem } from "@krikbuzz/shared";
import { api } from "../../store";

export const insights = api.injectEndpoints({
  endpoints: (build) => ({
    commentary: build.query<CommentaryItem[], void>({
      query: () => "matches/demo/commentary",
      providesTags: ["Commentary"],
    }),
    ask: build.mutation<AskResponse, AskRequest>({
      query: (body) => ({ url: "matches/demo/ask", method: "POST", body }),
      extraOptions: { protected: true },
    }),
  }),
});

export function Ask({
  signedIn,
  login,
}: {
  signedIn: boolean;
  login: () => void;
}) {
  const [ask, state] = insights.useAskMutation();
  const [question, setQuestion] = useState("");
  return (
    <section>
      <h2>Ask the match</h2>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!signedIn) return login();
          void ask({ question });
        }}
      >
        <input
          aria-label="Match question"
          placeholder="Who is the top scorer?"
          value={question}
          maxLength={250}
          onChange={(e) => {
            setQuestion(e.target.value);
            state.reset();
          }}
          disabled={state.isLoading}
        />
        <button disabled={state.isLoading || (signedIn && !question.trim())}>
          {signedIn ? "Ask" : "Sign in"}
        </button>
      </form>
      <p role="status">
        {state.isLoading
          ? "Checking the scorebook..."
          : (state.data?.answer ??
            (state.error
              ? "status" in state.error && state.error.status === 429
                ? "Too many questions. Try again shortly."
                : "Could not retrieve an answer. Try again."
              : "Try Current score, Over 1 or Last six balls."))}
      </p>
    </section>
  );
}

import { useState } from "react";
import type { AskRequest, AskResponse, CommentaryItem } from "@krikbuzz/shared";
import { api } from "../../store";

const insights = api.injectEndpoints({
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

export function MatchInsights({
  signedIn,
  login,
}: {
  signedIn: boolean;
  login: () => void;
}) {
  const { data, isError, refetch } = insights.useCommentaryQuery();
  const [ask, state] = insights.useAskMutation();
  const [question, setQuestion] = useState("");
  return (
    <section className="mt-5 grid gap-5 rounded-2xl bg-slate-900 p-5">
      <h2 className="text-xl font-bold">Ask the match</h2>
      <form
        className="flex gap-2"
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
          className="min-w-0 flex-1 rounded-lg bg-slate-800 p-3"
        />
        <button
          className="rounded-lg bg-teal-300 px-4 font-bold text-slate-950 disabled:opacity-60"
          disabled={state.isLoading || (signedIn && !question.trim())}
        >
          Ask
        </button>
      </form>
      <p role="status" className="text-sm text-teal-200">
        {state.isLoading
          ? "Checking the scorebook..."
          : (state.data?.answer ??
            (state.error
              ? "status" in state.error && state.error.status === 429
                ? "Too many questions. Try again shortly."
                : "Could not retrieve an answer. Try again."
              : "Try Current score, Over 1 or Last six balls."))}
      </p>
      <h2 className="text-xl font-bold">Ball commentary</h2>
      {isError ? (
        <button onClick={() => refetch()}>Retry loading commentary</button>
      ) : !data ? (
        <p>Loading commentary...</p>
      ) : !data.length ? (
        <p>Waiting for a delivery.</p>
      ) : (
        <ol className="divide-y divide-slate-800">
          {data.map((row) => (
            <li className="flex items-baseline gap-3 py-2" key={row.ballSeq}>
              <span className="text-xs text-slate-400">#{row.ballSeq}</span>
              <span className="flex-1">{row.commentary.text}</span>
              <span className="text-xs text-teal-300">
                {row.commentary.source === "ai" ? "AI" : "Fallback"}
              </span>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

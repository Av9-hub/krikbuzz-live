import { MatchInsights } from "../ai/MatchInsights";
import { Chat } from "../chat/Chat";
import { useState } from "react";
import { useSelector } from "react-redux";
import type { Bucket, PredictionWindow } from "@krikbuzz/shared";
import { api, type store } from "../../store";
import { predictionsApi } from "./predictions-api";

const button =
  "rounded-lg bg-teal-300 px-4 py-3 font-bold text-slate-950 hover:bg-teal-200 disabled:opacity-60";
function Login() {
  const [signup, setSignup] = useState(false);
  const [session, state] = api.useSessionMutation();
  return (
    <form
      className="mt-5 grid gap-3"
      onSubmit={(e) => {
        e.preventDefault();
        const fields = new FormData(e.currentTarget);
        const email = String(fields.get("email")),
          password = String(fields.get("password"));
        void session(
          signup
            ? {
                action: "signup",
                name: String(fields.get("name")),
                email,
                password,
              }
            : { action: "login", email, password },
        );
      }}
    >
      <p>Sign in to ask, chat or predict.</p>
      {signup && (
        <input
          className="rounded bg-slate-800 p-3"
          name="name"
          placeholder="Name"
          aria-label="Name"
          required
        />
      )}
      <input
        className="rounded bg-slate-800 p-3"
        type="email"
        name="email"
        aria-label="Email"
        placeholder="Email"
        required
      />
      <input
        className="rounded bg-slate-800 p-3"
        type="password"
        name="password"
        aria-label="Password"
        placeholder="Password"
        minLength={signup ? 8 : 1}
        required
      />
      {state.isError && <p role="alert">Check your details and try again.</p>}
      <button disabled={state.isLoading} className={button}>
        {signup ? "Create account" : "Sign in"}
      </button>
      <button
        type="button"
        className="underline"
        onClick={() => setSignup(!signup)}
      >
        {signup ? "Use existing account" : "Create account"}
      </button>
    </form>
  );
}

function Pick({
  open,
  userId,
  login,
}: {
  open: PredictionWindow;
  userId?: string;
  login: () => void;
}) {
  const [predict, state] = predictionsApi.usePredictMutation();
  const buckets: Bucket[] = ["0-5", "6-10", "11+"];
  const error = state.error;
  return (
    <>
      <h2 className="text-2xl font-bold">
        Over {open.over}{" "}
        <span className="text-sm text-teal-300">Innings {open.innings}</span>
      </h2>
      <p className="my-3 text-slate-300">How many runs, including extras?</p>
      <div className="grid grid-cols-3 gap-2">
        {buckets.map((bucket) => (
          <button
            className={button}
            key={bucket}
            disabled={state.isLoading || state.isSuccess}
            onClick={() =>
              userId ? void predict({ ...open, bucket }) : login()
            }
          >
            {bucket}
          </button>
        ))}
      </div>
      <p className="mt-3 text-sm text-slate-300">
        One pick per over. Exact +10 · Adjacent +3
      </p>
      <p role="status" className="mt-3">
        {state.data
          ? "Prediction saved: " + state.data.prediction.bucket
          : error && "status" in error && error.status === 409
            ? "Already predicted or over closed."
            : error
              ? "Prediction could not be confirmed."
              : ""}
      </p>
    </>
  );
}

export function Predictions() {
  const { data, isError, refetch } = predictionsApi.useLeaderboardQuery();
  const user = useSelector(
    (s: ReturnType<typeof store.getState>) => s.auth?.user,
  );
  const [prompt, setPrompt] = useState<"ask" | "chat" | "predict" | null>(null);
  const [session, logout] = api.useSessionMutation();
  return (
    <main className="min-h-screen bg-slate-950 px-5 py-10 text-white">
      <div className="mx-auto max-w-3xl">
        <header className="mb-8 flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-3xl font-black tracking-tight">
            Krikbuzz <span className="text-teal-300">Live</span>
          </h1>
          {user && (
            <button
              className="underline"
              onClick={() => {
                setPrompt(null);
                void session({ action: "logout" });
              }}
            >
              {logout.isError ? "Retry sign out" : "Sign out"}
            </button>
          )}
        </header>
        {isError ? (
          <p role="alert">
            Standings unavailable.{" "}
            <button className="underline" onClick={() => refetch()}>
              Retry
            </button>
          </p>
        ) : !data ? (
          <p role="status">Loading standings…</p>
        ) : (
          <>
            <p className="mb-4 text-sm font-bold uppercase tracking-widest text-slate-400">
              Demo · Cycle {data.cycleId}
            </p>
            <div className="grid items-start gap-5 md:grid-cols-2">
              <section className="rounded-2xl border border-slate-700 bg-slate-900 p-5">
                {data.open ? (
                  <Pick
                    key={[
                      data.cycleId,
                      data.open.innings,
                      data.open.over,
                      user?.id,
                    ].join("-")}
                    open={data.open}
                    userId={user?.id}
                    login={() => setPrompt("predict")}
                  />
                ) : (
                  <p>Predictions reopen next innings.</p>
                )}
                {prompt === "predict" && !user && <Login />}
              </section>
              <section className="rounded-2xl bg-slate-900 p-5">
                <h2 className="mb-3 text-xl font-bold">Leaderboard</h2>
                {data.leaderboard.length === 0 ? (
                  <p className="text-slate-400">
                    Standings appear after the first prediction settles.
                  </p>
                ) : (
                  <table className="w-full text-left">
                    <thead className="text-sm text-slate-400">
                      <tr>
                        <th>Rank</th>
                        <th>Player</th>
                        <th className="text-right">Points</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.leaderboard.map((row) => (
                        <tr
                          key={row.userId}
                          className="border-t border-slate-800"
                        >
                          <td>{row.rank}</td>
                          <td className="py-3 break-all">{row.name}</td>
                          <td className="text-right font-bold text-teal-300">
                            {row.points}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </section>
            </div>
          </>
        )}
        <MatchInsights signedIn={!!user} login={() => setPrompt("ask")} />
        {prompt === "ask" && !user && <Login />}
        <Chat signedIn={!!user} login={() => setPrompt("chat")} />
        {prompt === "chat" && !user && <Login />}
        {prompt && !user && (
          <button className="mt-3 underline" onClick={() => setPrompt(null)}>
            Dismiss sign-in
          </button>
        )}
      </div>
    </main>
  );
}

import type { Bucket, PredictionWindow } from "@krikbuzz/shared";
import { predictionsApi } from "./predictions-api";
import { skipToken } from "@reduxjs/toolkit/query";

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
  const saved = predictionsApi.useMyPredictionQuery(
    userId ? { userId, open } : skipToken,
  );
  const pick = saved.currentData?.prediction ?? state.data?.prediction;
  if (pick)
    return (
      <div role="status" className="pick">
        <h2>
          Over {pick.over} <span>Innings {pick.innings}</span>
        </h2>
        <div className="between">
          <strong>{pick.bucket} runs</strong>
          <span>
            {saved.currentData?.prediction?.status === "SETTLED"
              ? "Settled"
              : saved.currentData?.prediction?.status === "VOID"
                ? "Void"
                : "Pending"}
          </span>
        </div>
      </div>
    );
  if (userId && saved.isError)
    return (
      <button onClick={() => saved.refetch()}>Retry loading prediction</button>
    );
  if (userId && !saved.currentData)
    return <p role="status">Checking prediction…</p>;
  const buckets: Bucket[] = ["0-5", "6-10", "11+"];
  const error = state.error;
  return (
    <>
      <h2>
        Predict over {open.over} <span>Innings {open.innings}</span>
      </h2>
      <p>How many runs, including extras?</p>
      <div className="buckets">
        {buckets.map((bucket) => (
          <button
            key={bucket}
            disabled={state.isLoading || saved.isFetching}
            onClick={() =>
              userId ? void predict({ ...open, bucket }) : login()
            }
          >
            {bucket}
          </button>
        ))}
      </div>
      <p>One pick per over. Exact +10 · Adjacent +3</p>
      <p role="status">
        {error && "status" in error && error.status === 409
          ? "Already predicted or over closed."
          : error
            ? "Prediction could not be confirmed."
            : ""}
      </p>
    </>
  );
}

export function Predictions({
  userId,
  login,
  ranks = false,
}: {
  userId?: string;
  login: () => void;
  ranks?: boolean;
}) {
  const { data, isError, refetch } = predictionsApi.useLeaderboardQuery();
  if (isError)
    return <button onClick={() => refetch()}>Retry loading standings</button>;
  if (!data) return <p role="status">Loading standings…</p>;
  if (!ranks)
    return data.open ? (
      <Pick
        key={[data.cycleId, data.open.innings, data.open.over, userId].join(
          "-",
        )}
        open={data.open}
        userId={userId}
        login={login}
      />
    ) : (
      <p>Predictions reopen next innings.</p>
    );
  return (
    <section>
      <h2>Leaderboard</h2>
      {data.leaderboard.length === 0 ? (
        <p>Standings appear after the first prediction settles.</p>
      ) : (
        <table>
          <thead>
            <tr>
              <th>Rank</th>
              <th>Player</th>
              <th>Points</th>
            </tr>
          </thead>
          <tbody>
            {data.leaderboard.map((row) => (
              <tr key={row.userId}>
                <td>{row.rank}</td>
                <td>{row.name}</td>
                <td>{row.points}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}

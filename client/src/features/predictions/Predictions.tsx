import { useState } from "react";
import type {
  RecentPrediction,
  Bucket,
  PredictionWindow,
} from "@krikbuzz/shared";
import { predictionsApi } from "./predictions-api";
import { skipToken } from "@reduxjs/toolkit/query";

function Confirmation({
  pick,
  previous = false,
}: {
  pick: RecentPrediction;
  previous?: boolean;
}) {
  return (
    <div role="status" className="pick">
      <small>
        {previous && <>Match {pick.cycleId} · </>}Innings {pick.innings} · Over{" "}
        {pick.over}
      </small>
      <div className="between">
        <strong>{pick.bucket} runs</strong>
        <span>
          {pick.status === "SETTLED"
            ? "Settled · +" + pick.points + " pts"
            : pick.status === "VOID"
              ? "Void"
              : "Pending"}
        </span>
      </div>
    </div>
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
  if (state.data)
    return (
      <Confirmation
        pick={{ ...state.data.prediction, status: "PENDING", points: 0 }}
      />
    );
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
            disabled={state.isLoading}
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
}: {
  userId?: string;
  login: () => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const { data, isError, refetch } = predictionsApi.useLeaderboardQuery();
  const recent = predictionsApi.useRecentPredictionsQuery(userId ?? skipToken);
  if (isError)
    return <button onClick={() => refetch()}>Retry loading standings</button>;
  if (!data) return <p role="status">Loading standings…</p>;
  const { open, leaderboard } = data;
  const picks = recent.currentData?.predictions ?? [];
  const saved = picks.find(
    (p) =>
      p.cycleId === open?.cycleId &&
      p.innings === open.innings &&
      p.over === open.over,
  );
  const other = picks.filter(
    (p) =>
      p !== saved &&
      (p.cycleId === data.cycleId || p.cycleId === data.cycleId - 1),
  );
  const settled = other.find((p) => p.status === "SETTLED");
  const mine = leaderboard.find((row) => row.userId === userId);
  const rows = expanded ? leaderboard : leaderboard.slice(0, 3);
  if (!expanded && mine && !rows.includes(mine)) rows.push(mine);
  return (
    <>
      <div className="forecast">
        {userId && recent.isError ? (
          <button onClick={() => recent.refetch()}>
            Retry loading predictions
          </button>
        ) : userId && !recent.currentData ? (
          <p role="status">Checking predictions…</p>
        ) : saved ? (
          <Confirmation pick={saved} />
        ) : open ? (
          <Pick
            key={[open.cycleId, open.innings, open.over, userId].join("-")}
            open={open}
            userId={userId}
            login={login}
          />
        ) : (
          <p>Predictions reopen next innings.</p>
        )}
        {other
          .filter((p) => p === settled || p.status !== "SETTLED")
          .map((p) => (
            <Confirmation
              key={[p.cycleId, p.innings, p.over].join("-")}
              pick={p}
              previous={p.cycleId !== data.cycleId}
            />
          ))}
      </div>
      <section className="standings">
        <h2>
          Leaderboard{" "}
          {userId && (
            <span>{mine ? "Your rank #" + mine.rank : "Unranked"}</span>
          )}
        </h2>
        {!rows.length ? (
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
              {rows.map((row) => (
                <tr
                  key={row.userId}
                  className={row === mine ? "highlight" : undefined}
                >
                  <td>{row.rank}</td>
                  <td>
                    <bdi>{row.name}</bdi>
                    {row === mine && " (you)"}
                  </td>
                  <td>{row.points}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        {leaderboard.length > 3 && (
          <button
            className="link"
            aria-expanded={expanded}
            onClick={() => setExpanded(!expanded)}
          >
            {expanded
              ? "Show top three"
              : "Full leaderboard (" + leaderboard.length + ")"}
          </button>
        )}
      </section>
    </>
  );
}

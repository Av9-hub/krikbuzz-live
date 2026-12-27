import type { MatchBall, InningsCard, MatchCard } from "@krikbuzz/shared";
import { insights } from "../ai/MatchInsights";

function Outcome({ ball }: { ball: MatchBall }) {
  const d = ball.delivery;
  const label =
    d === "wicket"
      ? "W"
      : d === "wide"
        ? "Wd"
        : typeof d === "object"
          ? "Nb" + (d.noBall || "")
          : d;
  return (
    <span
      className="ball"
      data-value={ball.battingRuns || label}
      title={typeof d === "object" ? "No ball" : String(d)}
    >
      {label}
    </span>
  );
}

export function Feed({ balls }: { balls: MatchBall[] }) {
  const { data, isError, refetch } = insights.useCommentaryQuery();
  return (
    <>
      <div className="between">
        <h2>Ball by ball</h2>
        <small>Latest first</small>
      </div>
      {isError && <button onClick={() => refetch()}>Retry commentary</button>}
      {!balls.length && <p>Waiting for the first delivery.</p>}
      <ol>
        {[...balls].reverse().map((b) => {
          const line =
            data?.find((item) => item.ballSeq === b.seq)?.commentary ??
            b.commentary;
          return (
            <li
              className="delivery"
              key={b.seq}
              data-event={b.delivery === "wicket" ? "wicket" : b.battingRuns}
            >
              <strong>{b.scoreAfter.overs}</strong>
              <Outcome ball={b} />
              <div>
                {b.delivery === "wicket" && (
                  <div className="dismissal">
                    Wicket · {b.batter} out <small>Bowler {b.bowler}</small>
                  </div>
                )}
                <b>
                  {b.scoreAfter.runs}/{b.scoreAfter.wickets}
                </b>{" "}
                <small>
                  · Innings {b.innings} ·{" "}
                  {line
                    ? line.source === "ai"
                      ? "AI"
                      : "Fallback"
                    : "Pending"}
                </small>
                <p>{line?.text ?? "Awaiting commentary"}</p>
              </div>
            </li>
          );
        })}
      </ol>
    </>
  );
}

export function Players({
  card,
  full = false,
}: {
  card: InningsCard;
  full?: boolean;
}) {
  return (
    <>
      {full && (
        <h2>
          {card.team} · {card.score.runs}/{card.score.wickets} (
          {card.score.overs} ov)
        </h2>
      )}
      <table>
        <thead>
          <tr>
            <th>Batting</th>
            <th>R</th>
            <th>B</th>
            <th>4s</th>
            <th>6s</th>
            <th title="Strike rate">SR</th>
          </tr>
        </thead>
        <tbody>
          {card.batters
            .filter((b) => full || b.active)
            .map((b) => (
              <tr key={b.name}>
                <th>
                  {b.name}
                  {b.striking && <em aria-label="on strike"> *</em>}
                  {b.out && <small> out</small>}
                </th>
                <td>{b.runs}</td>
                <td>{b.balls}</td>
                <td>{b.fours}</td>
                <td>{b.sixes}</td>
                <td>{b.strikeRate?.toFixed(2) ?? "—"}</td>
              </tr>
            ))}
        </tbody>
      </table>
      <table>
        <thead>
          <tr>
            <th>Bowling</th>
            <th>Balls</th>
            <th>R</th>
            <th>W</th>
            <th title="Economy">Econ</th>
          </tr>
        </thead>
        <tbody>
          {card.bowlers
            .filter((b) => full || b.active)
            .map((b) => (
              <tr key={b.name}>
                <th>
                  {b.name}
                  {b.active && <em aria-label="current bowler"> •</em>}
                </th>
                <td>{b.legalBalls}</td>
                <td>{b.runs}</td>
                <td>{b.wickets}</td>
                <td>{b.economy?.toFixed(2) ?? "—"}</td>
              </tr>
            ))}
        </tbody>
      </table>
      {full && (
        <p>
          Extras {card.extras}{" "}
          {card.batters.some((b) => b.striking) && "· * On strike · • Bowling"}
        </p>
      )}
    </>
  );
}

export function Board({
  card,
  balls,
  status,
  liveSeq,
}: {
  card: MatchCard;
  balls: MatchBall[];
  status: string;
  liveSeq?: number;
}) {
  const last = balls.at(-1);
  const score =
    last &&
    last.seq > card.lastSeq &&
    !last.inningsEnded &&
    last.cycleId === card.cycleId &&
    last.innings === (card.first ? 2 : 1)
      ? last.scoreAfter
      : card.current.score;
  const pulse =
    status === "Live" &&
    last &&
    last.seq === liveSeq &&
    last.seq >= card.lastSeq &&
    last.cycleId === card.cycleId &&
    last.innings === (card.first ? 2 : 1) &&
    !last.inningsEnded &&
    (last.totalRuns > 0 || last.delivery === "wicket");
  const recent = balls
    .filter(
      (b) => b.cycleId === card.cycleId && b.innings === (card.first ? 2 : 1),
    )
    .slice(-6);
  return (
    <section className="board">
      <div>
        <div className="meta">
          <b role="status" className={status === "Live" ? "online" : "offline"}>
            ● {status}
          </b>{" "}
          T20 · {card.first ? "2nd" : "1st"} innings · Match {card.cycleId}
        </div>
        <h1>
          {card.current.team} <span>vs {card.opponent}</span>
        </h1>
        <div className="score" aria-live="polite">
          <strong
            key={pulse ? liveSeq : "steady"}
            className={
              pulse
                ? last.delivery === "wicket"
                  ? "pulse loss"
                  : "pulse"
                : undefined
            }
          >
            {score.runs}/{score.wickets}
          </strong>
          <b>
            {score.overs} <small>ov</small>
          </b>
          <b>
            <small>CRR</small> {score.runRate.toFixed(2)}
          </b>
          {card.target && (
            <b className="target">
              <small>Target</small> {card.target}
            </b>
          )}
        </div>
        <div className="recent">
          <small>Last six</small>
          {recent.length
            ? recent.map((b) => <Outcome key={b.seq} ball={b} />)
            : "Awaiting delivery"}
        </div>
      </div>
      <div>
        <Players card={card.current} />
      </div>
    </section>
  );
}

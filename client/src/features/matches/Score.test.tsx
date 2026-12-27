import { renderToStaticMarkup } from "react-dom/server";
import { Provider } from "react-redux";
import { test, expect } from "vitest";
import type { MatchBall, MatchCard } from "@krikbuzz/shared";
import { store } from "../../store";
import { Board, Feed } from "./Score";

test("only a live wicket pulses and dismissal details come from the ball", () => {
  const score = {
    runs: 5,
    wickets: 1,
    legalBalls: 3,
    overs: "0.3",
    runRate: 10,
  };
  const ball: MatchBall = {
    matchId: "demo",
    cycleId: 1,
    innings: 1,
    over: 1,
    seq: 3,
    batter: "Avi",
    bowler: "Rishi",
    delivery: "wicket",
    battingRuns: 0,
    totalRuns: 0,
    extras: 0,
    isLegal: true,
    scoreAfter: score,
    inningsEnded: false,
  };
  const card: MatchCard = {
    lastSeq: 3,
    cycleId: 1,
    first: null,
    target: null,
    opponent: "Hill Comets",
    current: {
      team: "Harbour Kites",
      score,
      extras: 0,
      batters: [
        {
          name: "Neel",
          runs: 0,
          balls: 0,
          fours: 0,
          sixes: 0,
          active: true,
          striking: true,
          out: false,
          strikeRate: null,
        },
      ],
      bowlers: [
        {
          name: "Rishi",
          runs: 5,
          wickets: 1,
          legalBalls: 3,
          active: true,
          economy: 10,
        },
      ],
    },
  };
  const board = (liveSeq?: number) =>
    renderToStaticMarkup(
      <Board card={card} balls={[ball]} status="Live" liveSeq={liveSeq} />,
    );
  expect(board()).not.toContain("pulse");
  expect(board()).not.toContain("highlight");
  expect(board()).toContain("on strike");
  expect(board()).toContain("current bowler");
  expect(board(3)).toContain("pulse loss");
  expect(board()).toContain("10.00</td>");
  expect(board()).toContain("—</td>");
  const html = renderToStaticMarkup(
    <Provider store={store}>
      <Feed balls={[ball]} />
    </Provider>,
  );
  expect(html).toContain("Wicket · Avi out");
  expect(html).toContain("Bowler Rishi");
  expect(html).toContain("5/1");
});

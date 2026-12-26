import { expect, test } from "vitest";
import {
  applyDelivery,
  createMatch,
  scorecard,
  type Delivery,
  type Match,
} from "./cricket.js";
import { generateDelivery } from "./delivery.js";

function play(match: Match, count: number, delivery: Delivery) {
  for (let i = 0; i < count; i++) match = applyDelivery(match, delivery).state;
  return match;
}

test("runs and boundaries update both scorebooks without changing the input", () => {
  const initial = createMatch();
  const deliveries: Delivery[] = [4, 6, 2, 3, 1];
  const match = deliveries.reduce(
    (state, d) => applyDelivery(state, d).state,
    initial,
  );
  expect(initial).toEqual(createMatch());
  expect(scorecard(match.current)).toEqual({
    runs: 16,
    wickets: 0,
    legalBalls: 5,
    overs: "0.5",
    runRate: 19.2,
  });
  expect(match.current.batters[0]).toMatchObject({
    runs: 15,
    balls: 4,
    fours: 1,
    sixes: 1,
  });
  expect(match.current.batters[1].runs).toBe(1);
  expect(match.current.striker).toBe(0);
  expect(match.current.bowlers[0]).toMatchObject({ runs: 16, legalBalls: 5 });
});

test("illegal balls advance seq only, odd batting runs change ends and wides preserve free hits", () => {
  const noBall = applyDelivery(createMatch(), { noBall: 1 });
  expect(noBall.ball).toMatchObject({ totalRuns: 2, isLegal: false, seq: 1 });
  const { state, ball } = applyDelivery(noBall.state, "wide");
  expect(ball).toMatchObject({ seq: 2, over: 1, scoreAfter: { runRate: 0 } });
  expect(state.current).toMatchObject({
    runs: 3,
    extras: 2,
    legalBalls: 0,
    striker: 1,
    freeHit: true,
    bowler: 0,
  });
  expect(state.current.batters[0]).toMatchObject({ runs: 1, balls: 1 });
  expect(state.current.batters[1].balls).toBe(0);
  expect(state.current.bowlers[0]).toMatchObject({ runs: 3, legalBalls: 0 });
  expect(() => applyDelivery(state, "wicket")).toThrow(/free hit/);
  expect(applyDelivery(state, 6).state.current.freeHit).toBe(false);
});

test("generation can be controlled independently of scoring", () => {
  const draw = () => 0.999;
  expect(generateDelivery(false, draw)).toBe("wicket");
  expect(generateDelivery(true, draw)).toBe(0);
});

test("sixth legal ball replaces the dismissed batter before switching ends", () => {
  const five = play(createMatch(), 5, 0);
  const wide = applyDelivery(five, "wide").state;
  const { ball, state } = applyDelivery(wide, "wicket");
  expect(ball).toMatchObject({
    seq: 7,
    over: 1,
    scoreAfter: { overs: "1.0", wickets: 1 },
  });
  expect(state.current.batters[0]).toMatchObject({ out: true, balls: 6 });
  expect(state.current.bowlers[0].wickets).toBe(1);
  expect(state.current).toMatchObject({ striker: 1, nonStriker: 2, bowler: 1 });
  expect(applyDelivery(state, "wide").ball.over).toBe(2);
  expect(applyDelivery(five, 1).state.current.striker).toBe(0);
});

test("120 legal balls finish an innings with four overs per bowler", () => {
  const almost = play(createMatch(), 119, 2);
  const { state, ball } = applyDelivery(almost, 2);
  expect(ball).toMatchObject({
    innings: 1,
    over: 20,
    scoreAfter: { overs: "20.0" },
  });
  expect(state.firstInnings?.bowlers.map((b) => b.legalBalls)).toEqual([
    24, 24, 24, 24, 24,
  ]);
  expect(state.target).toBe(241);
  expect(state.current).toMatchObject({ legalBalls: 0, runs: 0, wickets: 0 });
  const end = applyDelivery(play(state, 119, 0), 4);
  expect(end.completed?.result).toEqual({
    winner: almost.current.team,
    byRuns: 236,
  });
});

test("all out then a first-ball wide wins the chase and rollover keeps seq", () => {
  const chase = play(createMatch(), 10, "wicket");
  expect(chase.firstInnings?.wickets).toBe(10);
  expect(chase.target).toBe(1);
  const { state, completed, ball } = applyDelivery(chase, "wide");
  expect(ball).toMatchObject({
    innings: 2,
    cycleId: 1,
    seq: 11,
    scoreAfter: { runs: 1, legalBalls: 0 },
  });
  expect(completed?.result).toEqual({
    winner: chase.current.team,
    byWickets: 10,
  });
  expect(completed?.first.batters.filter((b) => b.out)).toHaveLength(10);
  expect(completed?.second.extras).toBe(1);
  expect(state).toEqual({ ...createMatch(), cycleId: 2, seq: 11 });
  expect(applyDelivery(state, 4).ball).toMatchObject({
    innings: 1,
    cycleId: 2,
    seq: 12,
  });
});

test("level scores keep the chase alive until the last wicket or winning boundary", () => {
  const chase = play(applyDelivery(createMatch(), 4).state, 10, "wicket");
  const level = play(applyDelivery(chase, 4).state, 9, "wicket");
  expect(applyDelivery(level, "wicket").completed?.result).toEqual({
    winner: null,
  });
  const win = applyDelivery(level, 6);
  expect(win.completed?.result).toEqual({
    winner: chase.current.team,
    byWickets: 1,
  });
  expect(win.completed?.second.runs).toBe(10);
});

test("a winning no-ball penalty precedes running runs and boundaries", () => {
  const chase = play(applyDelivery(createMatch(), 1).state, 10, "wicket");
  const level = applyDelivery(chase, 1).state;
  const win = applyDelivery(level, { noBall: 6 });
  expect(win.ball).toMatchObject({
    delivery: { noBall: 0 },
    battingRuns: 0,
    extras: 1,
    totalRuns: 1,
  });
  expect(win.completed?.second.batters[1]).toMatchObject({ runs: 0, sixes: 0 });
  expect(win.completed?.second.bowlers[0].runs).toBe(2);
  expect(applyDelivery(chase, { noBall: 3 }).ball.totalRuns).toBe(2);
  expect(applyDelivery(chase, { noBall: 6 }).ball.totalRuns).toBe(7);
  expect(applyDelivery(level, 3).ball.delivery).toBe(1);
});

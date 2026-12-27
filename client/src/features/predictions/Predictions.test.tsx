import { renderToStaticMarkup } from "react-dom/server";
import { Provider } from "react-redux";
import { afterEach, expect, test } from "vitest";
import { api, store } from "../../store";
import { auth } from "../auth/auth";
import { MatchCentre } from "../matches/MatchCentre";
import { predictionsApi } from "./predictions-api";

const user = {
  id: "12345678",
  name: "Anita Rao",
  role: "fan" as const,
  email: "fan@example.test",
};
const render = () =>
  renderToStaticMarkup(
    <Provider store={store}>
      <MatchCentre />
    </Provider>,
  );
afterEach(() => {
  store.dispatch(api.util.resetApiState());
  store.dispatch(auth.actions.signedOut());
});

test("render the restored name and private pick only for its owner and over", async () => {
  store.dispatch(auth.actions.authenticated({ token: "test", user }));
  const open = { cycleId: 1, innings: 1, over: 2 };
  const board = { cycleId: 1, lastSeq: 1, leaderboard: [], open };
  const cache = predictionsApi.util.upsertQueryData;
  await store.dispatch(cache("leaderboard", undefined, board));
  await store.dispatch(
    cache("recentPredictions", user.id, {
      predictions: [{ ...open, bucket: "6-10", status: "PENDING", points: 0 }],
    }),
  );
  const html = render();
  expect(html).toContain(">Anita Rao</bdi>");
  expect(html).not.toContain(user.id);
  expect(html).toContain("6-10 runs");
  expect(html).toContain("Over 2");
  expect(html).toContain("Pending");
  expect(html).not.toContain('class="buckets"');
  const next = { ...open, over: 3 };
  await store.dispatch(
    cache("leaderboard", undefined, { ...board, open: next }),
  );
  await store.dispatch(
    cache("recentPredictions", user.id, {
      predictions: [{ ...open, bucket: "6-10", status: "SETTLED", points: 10 }],
    }),
  );
  expect(render()).toContain('class="buckets"');
  expect(render()).toContain("Settled · +10 pts");
  store.dispatch(auth.actions.signedOut());
  expect(render()).not.toContain("Settled");
  expect(render()).not.toContain(user.name);
});

test("collapsed standings show the top three and the owner's server rank", async () => {
  store.dispatch(auth.actions.authenticated({ token: "test", user }));
  const leaderboard = ["First", "Second", "Third", "Fourth", user.name].map(
    (name, i) => ({
      userId: i === 4 ? user.id : String(i),
      name,
      rank: i === 4 ? 4 : i + 1,
      points: i === 4 ? 1 : 4 - i,
    }),
  );
  await store.dispatch(
    predictionsApi.util.upsertQueryData("leaderboard", undefined, {
      cycleId: 1,
      lastSeq: 10,
      open: null,
      leaderboard,
    }),
  );
  const html = render();
  expect(html).toContain("Third");
  expect(html).not.toContain("Fourth");
  expect(html).toContain("Your rank #4");
  expect(html).toContain("(you)");
  expect(html).toContain("Full leaderboard (5)");
});

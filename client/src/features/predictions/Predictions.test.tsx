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
    cache(
      "myPrediction",
      { userId: user.id, open },
      { prediction: { ...open, bucket: "6-10", status: "PENDING" } },
    ),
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
    cache(
      "myPrediction",
      { userId: user.id, open: next },
      { prediction: null },
    ),
  );
  expect(render()).toContain('class="buckets"');
  store.dispatch(auth.actions.signedOut());
  expect(render()).not.toContain(user.name);
});

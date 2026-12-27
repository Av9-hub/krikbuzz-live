import { afterEach, expect, test, vi } from "vitest";
import { api, store } from "../../store";
import { auth } from "./auth";

const endpoints = api.injectEndpoints({
  endpoints: (build) => ({
    action: build.mutation<unknown, void>({
      query: () => ({ url: "action", method: "POST" }),
      extraOptions: { protected: true },
    }),
    scores: build.query<unknown, void>({ query: () => "matches" }),
  }),
}).endpoints;
const user = {
  id: "1",
  name: "Fan",
  role: "fan" as const,
  email: "fan@example.org",
};

afterEach(() => {
  vi.unstubAllGlobals();
  store.dispatch(api.util.resetApiState());
  store.dispatch(auth.actions.signedOut());
});

test("mock HTTP: concurrent protected actions share renewal while scores stay public", async () => {
  store.dispatch(auth.actions.authenticated({ token: "old", user }));
  let finish!: () => void;
  const wait = new Promise<void>((resolve) => {
    finish = resolve;
  });
  let renewals = 0;
  let attempts = 0;
  vi.stubGlobal("fetch", async (req: Request) => {
    const bearer = req.headers.get("Authorization");
    if (req.url.endsWith("/matches")) {
      expect(bearer).toBeNull();
      expect(req.credentials).toBe("omit");
      return Response.json({ matches: [] });
    }
    if (req.url.endsWith("/refresh")) {
      expect(req.headers.get("X-CSRF")).toBe("1");
      expect(req.credentials).toBe("include");
      renewals++;
      await wait;
      return Response.json({ token: "new", user });
    }
    attempts++;
    return Response.json({}, { status: bearer === "Bearer new" ? 200 : 401 });
  });
  const commands = [1, 2].map(() =>
    store.dispatch(endpoints.action.initiate()).unwrap(),
  );
  await vi.waitFor(() => expect(renewals).toBe(1));
  await expect(
    store.dispatch(endpoints.scores.initiate()).unwrap(),
  ).resolves.toEqual({ matches: [] });
  finish();
  await Promise.all(commands);
  expect(renewals).toBe(1);
  expect(attempts).toBe(4);
  expect(store.getState().auth?.token).toBe("new");
});

test("mock HTTP: restore, logout and expired session leave public data intact", async () => {
  vi.stubGlobal("fetch", async (req: Request) =>
    req.url.endsWith("/matches")
      ? Response.json([])
      : Response.json({ token: "restored", user }),
  );
  await store.dispatch(endpoints.scores.initiate());
  await store
    .dispatch(endpoints.session.initiate({ action: "refresh" }))
    .unwrap();
  expect(store.getState().auth?.token).toBe("restored");
  expect(store.getState().auth?.user.name).toBe(user.name);
  vi.stubGlobal("fetch", async () => new Response(null, { status: 204 }));
  await store
    .dispatch(endpoints.session.initiate({ action: "logout" }))
    .unwrap();
  expect(store.getState().auth).toBeNull();
  store.dispatch(auth.actions.authenticated({ token: "expired", user }));
  vi.stubGlobal("fetch", async () => Response.json({}, { status: 401 }));
  await store.dispatch(endpoints.action.initiate());
  expect(store.getState().auth).toBeNull();
  expect(endpoints.scores.select()(store.getState()).data).toEqual([]);
});

import { createSlice, type PayloadAction } from "@reduxjs/toolkit";
import {
  fetchBaseQuery,
  type BaseQueryApi,
  type FetchArgs,
} from "@reduxjs/toolkit/query";
import type { AuthResponse } from "@krikbuzz/shared";

export const auth = createSlice({
  name: "auth",
  initialState: null as AuthResponse | null,
  reducers: {
    authenticated: (_, action: PayloadAction<AuthResponse>) => action.payload,
    signedOut: () => null,
  },
});

export type AuthCommand =
  | { action: "login"; email: string; password: string }
  | { action: "signup"; email: string; password: string; name: string }
  | { action: "refresh" | "logout" };

const raw = fetchBaseQuery({
  baseUrl: typeof location === "undefined" ? "http://localhost/api" : "/api",
  credentials: "omit",
  timeout: 10000,
});
function session(api: BaseQueryApi) {
  return (api.getState() as { auth: AuthResponse | null }).auth;
}

// Serialize all cookie changes, including logout, across tabs where supported.
let queue = Promise.resolve();
function serialize<T>(work: () => Promise<T>) {
  const result = queue.then(async () =>
    globalThis.navigator?.locks
      ? navigator.locks.request("krikbuzz-auth", work)
      : work(),
  );
  queue = result.then(
    () => undefined,
    () => undefined,
  );
  return result;
}

export function changeSession(command: AuthCommand, api: BaseQueryApi) {
  return serialize(async () => {
    const { action, ...body } = command;
    // One cancelled component request must not cancel a shared rotation.
    const result = await raw(
      {
        url: "auth/" + action,
        method: "POST",
        body,
        credentials: "include",
        headers: { "X-CSRF": "1" },
      },
      { ...api, signal: new AbortController().signal },
      {},
    );
    if (result.error) {
      if (action === "refresh" && result.error.status === 401)
        api.dispatch(auth.actions.signedOut());
      return { error: result.error };
    }
    if (action === "logout") api.dispatch(auth.actions.signedOut());
    else api.dispatch(auth.actions.authenticated(result.data as AuthResponse));
    return { data: null };
  });
}

let renewal: ReturnType<typeof changeSession> | undefined;

export async function baseQuery(
  args: string | FetchArgs,
  api: BaseQueryApi,
  options?: { protected?: boolean },
) {
  if (!options?.protected) return raw(args, api, {});
  const initial = session(api);
  if (!initial)
    return {
      error: { status: 401 as const, data: { code: "LOGIN_REQUIRED" } },
    };
  const request = typeof args === "string" ? { url: args } : args;
  function send(token: string) {
    const headers = new Headers(request.headers as HeadersInit);
    headers.set("Authorization", "Bearer " + token);
    return raw({ ...request, headers }, api, {});
  }
  const result = await send(initial.token);
  if (result.error?.status !== 401) return result;
  if (session(api)?.token === initial.token) {
    renewal ??= changeSession({ action: "refresh" }, api).finally(() => {
      renewal = undefined;
    });
    const refreshed = await renewal;
    if (refreshed.error) return { error: refreshed.error };
  }
  const current = session(api);
  if (!current || current.user.id !== initial.user.id || api.signal.aborted)
    return result;
  return send(current.token);
}

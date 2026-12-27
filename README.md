# Krikbuzz Live

A mobile-first, real-time cricket match centre with an always-live simulated T20 match, scorecard, predictions, leaderboard, fan chat, AI commentary and grounded match Q&A.

**Assessment:** AccioJob — India AI Open · Round 2 (Full Stack Developer)  
**Submission deadline:** 27 December 2026, 11:59 PM IST  
**Required live availability:** through 31 January 2027  
**Budget:** ₹0 each for frontend, backend, database and additional infrastructure. No AWS, purchases, paid plans or automatic billing. Free AI only unless explicitly approved later.

## What we are building

- A continuous match stream (`demo`) that generates a delivery at least once every three seconds.
- Reliable WebSocket delivery, historical replay and server-side cricket scoring.
- Fair, free-to-play next-over predictions, real-time fan chat and data-grounded AI features.

Teams and players are fictional. All match data is simulated, not actual live cricket results. No betting, payment, real-world sports API or video streaming is in scope.

## Technology

React + Vite, TypeScript, Redux Toolkit + RTK Query, Tailwind CSS, Node.js + Express, MongoDB + Mongoose, native WebSockets (`ws`), Zod, JWT + bcrypt, Vitest + Supertest. Cloudflare Workers AI on Workers Free is approved for chat moderation. Module 9 includes an opt-in Workers Free experiment. Shared quota and deployment remain unverified. Redis is optional after mandatory features work.

## Approved match centre access

Guests can follow live scores and WebSocket updates, replay deliveries and read commentary, scorecards, the leaderboard and chat. Prompt for login only when a guest tries to submit a prediction, post chat or use Ask the Match. Manual simulation is admin-only. See the feature status below for implementation progress.

## Feature status

| Feature | Status |
| --- | --- |
| Requirements, architecture, database and API design | Documented; pending implementation review |
| Module 2 | MongoDB transaction check, HTTP middleware, health and shutdown verified locally |
| Module 3 | Signup, login, rotating sessions, logout, role checks and RTK Query renewal implemented. Guest sign-in and signup available across views |
| Module 4 | In-memory T20 scoring, player stats, results and cycle rollover implemented |
| Module 5 | Persistent demo simulator, match list, ball replay and admin simulation implemented locally |
| Scorecard UI | Live team and player figures, previous innings and chase target verified locally |
| Module 6 | Public WebSocket broadcast and ordered replay tested locally. Browser transport drives the public scoreboard |
| Module 7 | Predictions, live current-cycle standings and guest sign-in implemented locally. API settlement and browser leaderboard checked locally |
| Module 8 | Persistent fan chat, pagination, rate limiting and Cloudflare adapter implemented. Granite checked on 23 synthetic cases. Continuous use disabled |
| Module 9 | Durable commentary jobs, labelled fallbacks, Ask tools and UI implemented locally. Finite Workers Free smoke checks passed after retries. Sustained coverage unverified |
| Mobile UX / accessibility | Module 10 integrated locally. Combined predictions and standings, scorecard rates and live-only score highlights. Responsive views, keyboard controls and live status. Screen-reader audit pending |
| Module 1 | Local build, tooling, startup and Express smoke test verified |
| Hosting and deployment | [Live Azure site](https://krikbuzz-live.malaysiawest.cloudapp.azure.com) · HTTPS and single-client WSS replay passed. Reboot, incognito and load checks pending |
| Redis and AI innings summary | Optional, not implemented |
| PWA, voice, wicket notifications | Bonus, not implemented |

Server features and their tests live together under `server/src/features/`. Run `npm test -- server/src/features/cricket` for the rules alone or `npm test -- server/src/features/matches` for isolated replica-set integration tests. Public response types live in `shared/src/`.

### Local demo

Starting the backend initializes `demo` and schedules a delivery every 2.7 seconds under normal conditions, even without viewers. Run one server per database. History grows continuously until shutdown. Restarting resumes from the committed state without filling downtime.

- `GET /api/matches` returns the score and last sequence.
- `GET /api/matches/demo/balls?since=0` returns all deliveries. Use the last received sequence for subsequent requests.
- `POST /api/matches/demo/simulate` with an admin bearer token queues one extra delivery. No body required.

### Public WebSocket stream

Connect to `ws://127.0.0.1:4000/ws?matchId=demo&since=0` without credentials. For a normal first load use the match snapshot's lastSeq. On reconnect send the last sequence applied successfully. The server sends one JSON ball per delivery, drains concurrent commits and emits a replay_complete marker before continuing live. See [wire contract](docs/API_CONTRACT.md#websocket).

Run `npm test -- server/src/features/matches/match-hub.test.ts --reporter=verbose --silent=false` for local measurements and replay checks.

On 27 Dec 2026, 50 local clients each received all 20 consecutive commits in order. Across 1,000 receipts the median was 3.23 ms, p95 4.69 ms, p99 5.43 ms and maximum 5.93 ms. The test times each delivery from the post-commit callback to the client's message handler using one monotonic clock, real loopback sockets and a disposable MongoDB replica set. Commits were generated back to back. Public network, TLS, browser rendering and production hosting remain unverified.

## Commentary and Ask the Match

Local update awaiting deployment approval. Ask uses a single Cloudflare request for up to four operations, including rankings, comparisons, numeric filtering, aggregation and match facts. The server validates the plan and computes all answers from one committed snapshot. See [actual questions, answers, quota usage and limits](docs/ASK_VERIFICATION.md).

Every new ball includes a factual fallback. The latest ten entries show AI or Fallback. Only validated model lines count as AI. The worker stores jobs even when inference is off. Watch pending and failed counts in aiJobs. Enabling the worker later also processes the backlog. Existing balls from before Module 9 are unchanged.

Sign in to ask. Try “Compare Avi and Neel on runs”, “Who has the highest strike rate?” or “What’s the score and who has taken the most wickets?” Answers depend on participation in the current match. The AI handles informal language when enabled. With AI disabled only a limited set of simple questions works. Clarifications require a new standalone question. Rejected or unavailable requests receive a safe refusal.

### Free quota check

Keep MATCH_AI_ENABLED=false pending developer approval. With the server settings below on a confirmed Workers Free account, run `npm run smoke:ai -w server` for three four-ball Granite requests using synthetic cricket data. This explicit command uses the free allocation independently of the continuous worker switch. It prints token counts, accepted lines and a daily estimate without printing prompts or credentials. Check the dashboard against the [quota calculation](docs/FEASIBILITY.md#module-9-commentary-budget). Include chat, Ask, backlog and retries before deciding whether there is room to set MATCH_AI_ENABLED=true and restart. No continuous AI coverage is claimed.

## Fan chat

Anyone can read the latest messages and page back through older ones. Sign in to send a single line of up to 280 characters. Five valid attempts per user are allowed per rolling ten seconds, including blocked messages and failed moderation requests. Messages are public. Avoid sharing sensitive information.

Moderation uses [Cloudflare Workers AI](https://developers.cloudflare.com/workers-ai/get-started/rest-api/) on **Workers Free only**. Confirm the plan in Cloudflare before configuring the server. Set CLOUDFLARE_ACCOUNT_ID and CLOUDFLARE_API_TOKEN (Workers AI access only) in the ignored server/.env and set CLOUDFLARE_WORKERS_FREE=true. This is an operator confirmation. The app cannot verify the billing plan. Never use a paid account. See [free limits](https://developers.cloudflare.com/workers-ai/platform/pricing/). No account is provisioned by this repository.

Obvious instruction overrides are blocked locally. Only message text and moderation instructions go to Granite. A response must be exactly ALLOW or BLOCK after trimming. If disabled, unavailable or over quota, posting returns 503 and history remains readable. Start the server again after config changes. Run `npm test -- server/src/features/chat` for local tests with mocked AI transport. For a live smoke check on a disposable database, submit benign, abusive and instruction-override examples. Verify 201 for benign text and 422 for blocked text, and inspect public history and socket events for approved messages only.

## Predictions

The local header shows the registered name after login or session restoration. The prediction panel replaces the open over's buttons with the saved bucket, innings, over and status. It checks the signed-in user's pick again on refresh and replay completion. The next eligible over has its own choices. Predictions includes the latest settled points, top three standings, your rank and an expandable full table. The striker and current bowler use symbols on plain rows. Scorecards and Ask player summaries use the same strike rate and economy calculations. A dash means no denominator is available. Wicket cards show the batter, bowler and team score after the delivery. The simulator does not record dismissal methods.

Open the demo and select a run bucket. Guests sign in or register, then choose again for the currently open over. Fans and admins get one pick per over. The first delivery locks it, including a wide or no-ball. Runs include extras. Exact picks earn 10, adjacent picks 3 and all others 0. The public table updates after settlement and resets when a new cycle begins. Ties share rank (1, 1, 3).

## Setup

Use Node 22.20.0 and npm 10.9.3 (verified on Windows). Run these commands from the repository root.

```sh
npm ci
npm run dev:client
```

Visit [the Vite client](http://localhost:5173) or the address Vite prints. Follow the simulated match as a guest. Use the six match views or sign in to participate. Admin accounts can request a delivery. Stop each process with Ctrl+C.

### Backend

Use an existing local MongoDB replica set or start a fresh development instance with MongoDB Community and mongosh installed. Choose a new empty data directory outside the repository. Example in PowerShell:

```powershell
New-Item -ItemType Directory -Path "$HOME/krikbuzz-data"
mongod --dbpath "$HOME/krikbuzz-data" --replSet rs0 --bind_ip 127.0.0.1
```

In a second terminal, run `mongosh --eval 'rs.initiate()'` once for the new instance. Wait for a writable primary. Keep mongod running. A single member is for local development only.

Copy `.env.example` to `server/.env`. Set MONGODB_URI for your replica set. Set JWT_SECRET to a unique random secret of at least 32 characters. Generate one privately with `node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"`. Keep it out of Git, logs and screenshots. PORT defaults to 4000 and CLIENT_ORIGIN to http://localhost:5173 (exact origin without a trailing slash). Keep secrets out of Git. Run `npm run dev:server` from the root. [GET /api/health](http://127.0.0.1:4000/api/health) returns `{"status":"ok"}` when ready. Startup fails without a working transaction. A later database outage returns 503.

Checks are `npm run lint`, `npm run format:check`, `npm run typecheck`, `npm run build` and `npm test`. Build includes type checking. Tests start isolated MongoDB processes and need no server/.env. The first run downloads and caches MongoDB (about 882 MB on this Windows machine). Set MONGOMS_SYSTEM_BINARY to a compatible local mongod executable to use it instead.

Run `npm run format` to apply Prettier. The build writes `client/dist` and `server/dist`. Run the compiled server with `npm start -w server`. The shared workspace exports types only.

## Module 11 release checks · 27 December 2026

Local results only. The final build, type checks, lint and format checks passed. One full regression run passed 77 tests in 10 files.

| Requirement | Evidence and limits |
| --- | --- |
| M1 | Fan signup, login, cookie refresh and fan simulation denial verified. Admin success covered by route tests. Browser session restored on reload. |
| M2 | Persistent scoring, legal balls, extras and rollover covered by tests. Timer reduced from 3 s to 2.7 s after observing a 3.088 s interval. The new two-ball cadence check passed. Sustained operation remains unverified. |
| M3 | Local latency results below. In a separate disconnect test all 50 clients resumed after 7.8 seconds offline, replayed at least two balls each and finished at seq 72 from seq 64 without gaps. |
| M4 | Public routes returned 201 for a pick and 409 for a duplicate. Settlement awarded 10 points. |
| M5 | Real moderation allowed benign chat (201), blocked abuse (422) and approved history appeared in Chrome. Rate limiting and provider errors covered by tests. With AI disabled posting returns 503. |
| M6 | Five-minute Workers Free run before cadence change. 96 validated lines from 96 completed jobs, two more pending at shutdown. Ask selected get_top_scorer and matched the scorecard. Weather was refused. Both flags remain off. |
| M7 | Chrome at 375 and 1200 CSS pixels with real AI, plus earlier 360/768/1280 reviews. Guest live feed, mobile signup, restoration, chat history and standings checked. Full signed-in interaction on every width, browser network interruption and screen-reader review remain open. |

Release pending Azure credit verification, continued AI coverage, deployed contracts, incognito, latency and recovery checks. See [budget](docs/FEASIBILITY.md) and [operator notes](deploy/README.md).

## Test accounts

For a fan, select **Sign in → Create account**, use a new test email and a unique password of 8–72 ASCII characters, then sign out and sign in again. The local verification accounts were disposable. Never publish administrator credentials.

No permanent accounts were provisioned. POST JSON with email, password and name to `/api/auth/signup` for a fan. POST email and password to `/api/auth/login`. Both return a token and a user. Use `Authorization: Bearer <token>` on protected routes. Access tokens last 15 minutes. Existing tokens issued before this change require a fresh login. The browser keeps the JWT in Redux memory and restores the session using an HttpOnly cookie. Fans have a seven-day inactivity limit and a 30-day cap. Admins have a 24-hour cap.

Use the Vite client at http://localhost:5173 with the default server port. Vite proxies /api to 127.0.0.1:4000. Use HTTPS for deployment with the UI and API on the same origin and set CLIENT_ORIGIN exactly. Keep Secure enabled. If the browser rejects Secure cookies on local HTTP, use local HTTPS. See [session endpoints](docs/API_CONTRACT.md#session-extensions) for restoration and logout.

For a local admin, first verify the target MONGODB_URI in server/.env. In ignored `server/.env.seed`, set ADMIN_EMAIL, ADMIN_NAME and ADMIN_PASSWORD to fresh values. Use a unique random password of 16–72 ASCII characters. Run `npm run seed:admin -w server` from the root and remove the temporary seed file afterward. Existing emails are never promoted or overwritten. Never commit these values.

## Project documentation

- [Assessment (primary source)](docs/ASSESSMENT.md)
- [Hosting, storage and AI feasibility](docs/FEASIBILITY.md)
- [Product requirements](docs/PRD.md)
- [Architecture](ARCHITECTURE.md)
- [Database design](docs/DATABASE_DESIGN.md)
- [API contract](docs/API_CONTRACT.md)
- [Development plan](docs/DEVELOPMENT_PLAN.md)
- [Decisions and risks](docs/DECISIONS.md)
- [AI usage log](docs/AI_USAGE.md)
- [Contributor / Codex guidance](AGENTS.md)

## AI usage

ChatGPT assisted with interpreting the brief, planning, discussing trade-offs and drafting this documentation. Codex assisted with implementation, verification and deployment templates. Details and verification status belong in [the AI usage log](docs/AI_USAGE.md). The developer must personally review, test and understand the implementation before submitting.

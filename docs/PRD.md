# Product requirements — Krikbuzz Live

## Problem

Build a reliable live match centre for fans on mobile connections. Everyone should receive the same committed deliveries quickly, reconnect without missing any delivery, and interact fairly through predictions, chat and AI. The live match must not depend on an LLM or real sports feed.

## Users and permissions

- Guests can follow live scores and WebSocket updates, replay missed deliveries, and read commentary, scorecards, the leaderboard and chat without signing in.
- Prompt guests for login only when they try to submit a prediction, post a chat message or use Ask the Match. Dismissing the prompt keeps the live feed open.
- Fan: guest capabilities plus next-over predictions, posting chat and match Q&A.
- Admin: fan capabilities plus the simulation endpoint. Assign roles on the server; signup must always create fans.
- Restore sessions silently on page load. Expiry, logout or failed renewal leaves public content and live updates available.
- Email/password signup and login. No social login, email verification or password reset in the initial scope.

## Mandatory requirements and acceptance criteria

| ID | Requirement | Acceptance criteria |
| --- | --- | --- |
| M1 | Auth and roles | Signup/login return token and safe user; passwords hashed; bearer auth; fan cannot invoke admin simulation. |
| M2 | Live feed | Persistent delivery history, increasing integer sequence per stream, accurate runs/wickets/overs/run rate; legal deliveries only count toward overs. |
| M3 | Realtime | Native WebSocket at required path; 50 concurrent fans receive every committed ball within 1 s in the evaluation test; reconnect replays all missed balls in ascending order before live balls. |
| M4 | Predictions | Predict next over before it starts, buckets 0-5 / 6-10 / 11+; unique per fan/cycle/innings/over; locked on the first delivery, including an illegal one; points settled once (10 exact, 3 adjacent, 0 otherwise); live leaderboard. |
| M5 | Chat | Match-scoped, persistent, realtime; five attempts per rolling 10 seconds per user; AI moderation required, abusive text refused with 422 and never published. |
| M6a | Ball commentary | A genuine AI-generated line grounded in each ball's actual data, processed asynchronously; no dependency in the live-ball path. |
| M6b | Ask the match | Use stored match stats and restricted read-only tools; no invented numerical claims; refuse questions not answerable from available data. |
| M7 | Product quality | Responsive mobile-first UI; meaningful loading, empty, error and reconnecting states; keyboard focus, semantic controls and screen-reader support. |

The exact required REST and WebSocket paths and bodies are in [API_CONTRACT.md](API_CONTRACT.md).

## Simulation and presentation

- One always-live match stream, ID `demo`; T20, up to 120 legal balls per innings or earlier completion.
- Use fictional teams and players. Clearly disclose simulation.
- At least one delivery every 3 seconds during normal operation; automatic rollover without resetting the stream sequence.
- Store every delivery, including illegal deliveries. Do not simulate balls retroactively during an outage.
- Correct strike rotation, batting/bowling statistics, innings transitions, chase target, wickets, legal balls and run rate within the supported rule subset. Simplified wides/no-balls and wickets, no DLS, rain, reviews or super overs. Tie remains tie. See architecture for scope.
- Reconnection applies every event in order, updates all state and displays only six recent deliveries and up to ten commentary items by default; older history remains accessible. No replay animation delaying live mode.
- Prediction leaderboard is scoped to the active match cycle; historical results retained. Predictions use total over runs including extras, and settle on early innings completion using actual runs (approved convention). Void predictions for unstarted overs without points.
- Refresh non-ball authoritative state (e.g. predictions, leaderboard, chat and delayed commentary) after reconnect.
- Use one mobile-first match centre with the score, feed, predictions, leaderboard, chat and Ask. Open predictions for over N+1 throughout over N and keep them open until N+1 starts.

## Non-functional constraints

- ₹0 per infrastructure component. Exclude AWS, purchases, paid plans and automatic billing. Free AI only pending explicit approval for paid usage.
- Persistent data and recoverable simulator state after process restart.
- No secrets in Git; inputs validated; authorization enforced by server.
- Bounded WebSocket queues, AI work, request sizes and retries.
- Full delivery replay must remain available throughout assessment; storage/AI quotas must be verified before deployment.
- Production live link must work incognito, without developer intervention, through 31 Jan 2027.
- Five days of genuine commits, readable README and ARCHITECTURE, .env.example, test login instructions, feature status and honest AI usage log.

## Optional and excluded

G1: two WebSocket hub instances with Redis pub/sub; durable replay still from MongoDB. G2: AI innings summary with three grounded highlights. Bonuses: wicket push notifications, offline PWA scorecard, voice Ask the Match. Only after mandatory coverage and tests.

No actual cricket API, live video, native app, payments or ML match-winner prediction.

## Assessment score

| Area | Points |
| --- | ---: |
| Auth and roles | 10 |
| Live feed and data model | 12 |
| Realtime | 20 |
| Predictions and leaderboard | 15 |
| Fan chat | 10 |
| AI features | 18 |
| Engineering | 15 |
| Total mandatory evaluation | 100 |
| Bonus | +30 |

Source: [assessment](ASSESSMENT.md). No points or performance results are claimed at this stage.

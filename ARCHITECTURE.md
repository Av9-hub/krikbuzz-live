# Krikbuzz Live — Architecture

**Status:** Modules 1–6 plus predictions, fan chat, commentary and Ask implemented locally. Module 10 integrates the responsive match centre. A five-minute Workers Free run passed bounded checks. Sustained AI, infrastructure and public verification remain open. See [decisions](docs/DECISIONS.md) for open issues.

## 1. System overview

A modular monolith initially runs one Express application, one simulator and one WebSocket hub. MongoDB is the authoritative durable store. The LLM is an external dependency, never on the ball delivery critical path.

```mermaid
flowchart TD
  C["React / Redux Toolkit / RTK Query"]
  C -->|"REST commands and queries"| API["Express API"]
  C <-->|"Native WebSocket /ws"| HUB["Match-scoped WebSocket hub"]
  API --> AUTH["Auth / roles"]
  API --> P["Predictions"]
  API --> CHAT["Chat service"]
  API --> ASK["Grounded Q&A tools"]
  API --> SIM["Serialized simulator"]
  TIMER["2.7-second scheduler"] --> SIM
  SIM --> ENG["Pure cricket engine"]
  ENG --> DB[("MongoDB: match state, balls, overs, predictions")]
  AUTH --> DB
  P --> DB
  CHAT --> MOD["AI moderation"]
  MOD --> CHAT
  CHAT --> DB
  ASK --> DB
  ASK --> LLM["Cloudflare Workers Free (opt-in)"]
  MOD --> LLM
  DB -->|"Committed event"| HUB
  DB --> J["Durable commentary jobs / worker"]
  J --> LLM
  J -->|"Persist validated output"| DB
```

Diagram shows logical service boundaries and data flow. The application, not MongoDB itself, publishes committed events in the initial design.

### Modules 1–3

Vite compiles React and Tailwind. The Redux Provider wraps the client and the store includes RTK Query middleware for feature endpoints. Zod validates the MongoDB URI format, port and client origin. Mongoose connects and checks for a writable replica-set primary. A read inside a transaction verifies support without writing a document. Only then does Express listen on loopback.

Helmet, exact-origin CORS and a 16 KiB JSON limit precede the public health route. The route pings MongoDB and returns the shared health response or 503. Unknown routes and request errors return safe JSON. SIGINT and SIGTERM stop the timer and new connections, allow up to ten seconds for HTTP requests, then drain queued deliveries before disconnecting Mongoose.

Startup waits for the unique normalized email index. Signup validates and hashes the password before inserting a fan. The unique email index resolves duplicate races inside the signup transaction. Login selects the normally hidden password hash for bcrypt comparison. Both routes explicitly return only safe user fields and a signed token containing user, session and token IDs plus timestamps. The bearer middleware validates signature and expiration, then reloads the current user. Role middleware checks the database role, so deletion and demotion affect subsequent requests. Admin creation is a separate insert-only command. Manual simulation already requires an admin.

### Session lifecycle

The client renders immediately and dispatches a background refresh. The RTK Query session mutation handles login, signup, restoration and logout. Redux holds the access JWT and safe user in memory with DevTools disabled. No browser storage persistence. Public requests omit credentials. Mark protected endpoints with `extraOptions: { protected: true }` to send a Bearer token. On 401 they share a pending refresh and retry once only for the same user. A refresh 401 clears auth without resetting the public cache. A failed logout must be retried. No renewal timer runs during idle viewing.

Cookie changes run in a tab-local queue and use Web Locks across supporting tabs. MongoDB enforces single use even without browser coordination. When two requests read the current digest, only the transaction that replaces it can issue credentials. A later presentation of a spent digest revokes the session. A lost rotation response or delayed duplicate can therefore require login again. See [database design](docs/DATABASE_DESIGN.md) and [access rules](docs/DECISIONS.md).

The server checks the session and current database role on protected calls. A fan session cannot gain admin access on promotion. A new admin login is required. Browser refresh and logout require a trusted Origin and custom header in addition to the strict cookie. CORS allows credentials only for CLIENT_ORIGIN.

The approved design keeps match reads, replay and WebSocket subscriptions public. The client prompts guests only when they try to submit a prediction, post chat or use Ask the Match. Prediction submission enforces fan or admin access. Chat requires the same roles. Ask uses the same roles and an independent attempt window. Token expiry must leave the public feed connected.

### Current module boundaries

```text
client/src/                   React entry point and Redux store with RTK Query
server/src/                   Express setup, database connection, config and commands
server/src/features/auth/     Routes, credential service, user model and authorization
server/src/features/cricket/  Pure scoring and separate delivery generator
server/src/features/matches/  Routes, queries, models, transactional simulator and match hub
shared/src/                   Public health, auth and match types
docs/                         Requirements, API, DB, plan, decisions and AI log
```

Tests live beside their feature. Match routes use auth middleware and delegate reads to `matches.queries.ts`. The HTTP layer streams JSON while the query module owns the ordered cursor. All simulator writes share one transaction boundary. Cricket depends only on type declarations from the shared workspace.

## 2. Cricket engine and simulator

Module 4 lives in `server/src/features/cricket/cricket.ts`. Start with `createMatch()`. Pass an explicit outcome or one from `delivery.ts` into `applyDelivery(match, delivery)`. It copies the active innings and returns the scored `ball`, next `state` and optional `completed` cycle. The ball keeps the original innings, over and players even when the next state starts a chase or a fresh cycle. The simulator retains completed cycles. Engine state stays private to the server.

The engine has no I/O or shared match state. Two calls with the same inputs produce the same sequence number and score. Serializing calls and committing results are future simulator responsibilities.

- Keep outcome generation separate from a deterministic cricket state transition function. Same prior state and generated delivery produce the same output. Inject seeded RNG in tests.
- Track team runs, wickets, integer legal-ball count, striker/non-striker, bowler, free-hit status, player stats, innings, target and cycle status.
- Supported events: dot, 1/2/3, four, six, wide (+1 extra, illegal), no-ball (+1 plus batting runs, illegal), and simplified legal wicket. Rotate strike based on runs physically completed and at over end; do not rotate on a standalone wide penalty. Wickets on a free hit are excluded from the initial simplified outcome generator. Bowler rotation respects basic T20 constraints.
- Keep legal balls and delivery sequence distinct. Overs display is `floor(legalBalls/6).(legalBalls%6)`; run rate is runs * 6 / legalBalls (0 or explicitly unavailable at zero legal balls).
- End innings at 120 legal balls, 10 wickets or completed chase. Calculate win/tie from verified state. Preserve the first innings, result and player stats when rolling to the next cycle.
- `matchId=demo` is permanent. `cycleId` identifies one complete match; `seq` increases by one per delivery across all innings, overs and cycles, never reset. No extra seq increment for transitions or AI messages.
- Use a controlled serialized scheduler targeting a 2.7-second interval and a shared queue for admin-triggered deliveries. No overlapping async timers. Avoid issuing duplicate commands after ambiguous commits; recover or read committed state before retry.
- Open over 1 at innings initialization. When over N starts, lock N and open N+1 in the same transaction if another over is possible. Keep N+1 open across the boundary until its first delivery. Preserve cadence. See decisions for early endings and the short opening window.

### Module 5 implementation

Startup awaits indexes and initializes the match, cycle and opening over together only when the match is absent. A single simulator chains timer and admin commands on one promise queue. Every command reads the current engine snapshot inside a majority-write transaction. The prior sequence guards the state update. The same transaction updates the cycle and overs, creates any new cycle and inserts the unique ball. A failed command rejects its caller and leaves the queue usable.

HTTP replay streams one JSON envelope from an ordered MongoDB cursor in batches of 250, ending at the sequence captured when the request started. An interrupted response must be retried from the last applied sequence. No background history cache or replay limit.

### Publication and prediction integration

1. Read authoritative prior state; prepare the next validated delivery.
2. In one MongoDB transaction, update the current match/cycle state and player stats, insert the unique next ball, update/lock its over and settle or void eligible predictions. Save the fallback and commentary job in this transaction. Where the same document is modified by concurrent prediction/ball transactions, retry conflicts and recheck state.
3. After majority-acknowledged commit, broadcast the ball promptly (before AI).
4. When enabled, a separate worker saves validated commentary asynchronously and emits a commentary event referencing the original sequence.

Settle small per-over prediction workloads transactionally with the committed over result; if settlement workload threatens live latency, change to durable idempotent background settlement in a separate approved design (not silently skip settlement). No external calls or WebSocket sends inside a retryable transaction callback.

## 3. Realtime and recovery

Native `ws`, endpoint `/ws?matchId=demo&since=<seq>`. Match-scoped connection registry. No per-fan DB query for live fan-out. The simulator calls the hub synchronously after the majority-acknowledged transaction returns and before the next queued write. Timer ticks and admin HTTP commands both use this path. Each live event is serialized once. The hub ignores cookies and never consults auth state.

The hub allows 512 distinct pending live sequences per replay and checks for a 1 MiB outgoing backlog before each ball. Overflow disconnects that subscriber. Historical replay itself has no delivery cap. A ping every 30 seconds checks liveness. Missing the next pong causes termination. Shutdown stops upgrades and heartbeats, sends close code 1001 and gives sockets two seconds to close before termination. MongoDB disconnect waits for the hub and queued writes.

The browser transport in `client/src/features/matches/match-stream.ts` takes a snapshot cursor and a synchronous application callback. It ignores duplicates, closes on gaps and reconnects from the last applied sequence with exponential backoff and jitter. It is independent of auth and remains mounted across view changes.

```mermaid
sequenceDiagram
  participant F as Fan
  participant W as WebSocket hub
  participant D as MongoDB
  F->>W: /ws?matchId=demo&since=100
  Note over W: Register socket REPLAYING before reading high-water mark
  W->>D: Read committed lastSeq (115)
  W->>D: Read 101..115 ordered, in batches
  D-->>W: Persisted balls
  W-->>F: Replay balls 101..115
  Note over W: Buffer live ball 116 during replay
  W-->>F: Drain 116, deduplicate
  Note over W: Switch to LIVE with no async gap
  W-->>F: replay_complete
  W-->>F: Live ball 117
```

- Register socket as REPLAYING first. Capture a consistent committed high-water mark (H), read every ball in (since, H], then drain buffered live events > H in seq order. Do not allow broadcasts to jump ahead of replay. Final drain and LIVE transition must be serialized/synchronous with publish logic; no await gap.
- Cursor-batched replay, bounded buffer and socket backpressure; clean up disconnected sockets. If slow client exceeds bounds, disconnect and let it reconnect with its last *applied* sequence, not the last sent by server.
- Frontend tracks last applied seq. Ignore seq <= last; apply seq == last+1; if greater, recover missing events before advancing. Detect a stale/gapped cursor rather than corrupt current state.
- First page load gets a coherent snapshot (including lastSeq and recent balls) and connects from that snapshot's seq. A new client explicitly using since=0 gets every historical ball as required.
- Scorecard and player stats must reflect the committed snapshot/event stream. Do not independently infer authoritative score from UI display. Keep only bounded recent UI items (six balls, ten commentary entries), with older history fetched separately.
- Ping/pong heartbeat, exponential backoff with jitter, connection status and cleanup.
- Ball replay does not guarantee replay for chat/leaderboard/commentary events; invalidate or refresh authoritative query data after reconnect. Deduplicate chat by message ID and commentary by ball seq.
- WebSocket target: 50 clients, each new ball within 1 second. Measure at the running service; no performance assertion before testing.

## 4. Crash safety

MongoDB transactions keep related writes atomic. Ball uniqueness (matchId, seq) and conditional state version prevent duplicated deliveries. Startup restores last committed match state/seq; resume with the next seq. If a commit succeeded but broadcast failed, durable replay recovers it; if it did not commit, the prior state remains. In a non-crashing broadcast failure/gap, reconnect or reconciliation must catch up from the durable log. A process outage pauses simulation; no fake catch-up deliveries. Hosting must auto-restart. Health returns the prescribed body when ready; frontend preserves last score with reconnecting/stale status.

Single instance gives crash recovery, not high availability. MongoDB transactions require a compatible replica set; development and production setup must account for this.

## 5. Concurrency and fairness

Module 7 pins the match cycle before submission retries. Each attempt increments predictionCount only on an OPEN over in the same transaction as the unique insert. A conflicting delivery changes that over to LOCKED, SETTLED or VOID. A retry cannot silently move the prediction to another cycle. Winning runs stop at the target for running outcomes. A no-ball penalty can end the chase before the hit, otherwise boundaries count in full.

The public leaderboard reads the cycle, open over and grouped settled points in one snapshot. The hub signals a leaderboard refresh after a committed first delivery or over end. RTK Query also refreshes after replay completion, so markers need no replay history. Only ball events advance the cursor.

- Unique normalized email; unique ball stream sequence; unique prediction on user/cycle/innings/over.
- Prediction submission creates the record and performs a conditional write to the same over-state document used by the first-delivery lock, in a transaction. A read-only check is insufficient; contention must resolve before insert. Recheck the pinned over on retry. One prediction per fan, no edits after submission.
- First delivery locks the over, even wide/no-ball. Over ends after six legal deliveries or an early innings end. Score using total runs incl. extras: 0–5, 6–10, 11+; exact 10, adjacent 3, otherwise 0. At innings end atomically mark any still-unstarted over and its PENDING predictions VOID with zero points. Exclude VOID from ranking. Settle started overs from PENDING only, record status and points, so replay/retry cannot double-award. Leaderboard initially aggregates settled predictions rather than incrementing a second stored points counter.
- Chat validates identity/text, atomically consumes rate limit (5 attempts/10 s rolling window per fan), moderates, persists approved message and only then broadcasts. Abusive -> 422; unavailable moderation -> 503 (fail closed); sixth attempt -> 429. Attempts including abusive text count against limiter. Initial in-memory limiter is reset on process restart and is not globally correct across instances.
- Do not hold DB transactions while calling AI.

### Chat delivery

A validated POST consumes a rolling-window slot synchronously before any AI call. The Cloudflare request has a five-second abort deadline and runs independently of the simulator queue. After a strict allow decision, read the current cycle, persist one message with majority write concern and send its public fields through the same match room. Chat has no ball sequence. The chat index orders by match, descending createdAt and descending ObjectId to break ties. A client on the latest page refreshes that page on live chat or replay completion. Replaying sockets recover chat through history. The client renders names and bodies as React text.

## 6. AI boundaries

Cloudflare Granite responses use result.choices[0].message.content. The shared parser checks for exactly one text choice. Chat and match requests use separate rate-limit cooldowns. Invalid or unavailable moderation fails closed.

One timer runs at most one batch at a time. It waits for four jobs or ten seconds from eligibility. Conditional claims grant 30-second leases. An expired attempt cannot overwrite a newer attempt because completion checks both status and attempt number. Each successful ball update and job completion commit together before the socket event. A failed row retries after 30 and 60 seconds, then remains FAILED with fallback intact. Requests time out after five seconds. A provider 429 pauses new match AI calls for one minute. Moderation is separate. Disabled workers retain pending jobs on disk. Completed jobs have no TTL pending approval.

The model receives a short batch slot, relevant player and outcome per row. Each required JSON field has an outcome-specific pattern. The worker independently checks every returned line against the same allowed facts and maps the slot to its stored sequence. Only failed slots need another request. Validate each returned sequence independently against the exact player, permitted phrasing and derived outcome. Reject duplicates and extra claims. Ask reads one majority-committed match snapshot before inference. Cloudflare selects up to four operations through a constrained JSON schema. Zod and server checks validate the operations, named players, metric associations, numeric conditions and requested scope. A small independent parser supports outages and checks explicit intents. The statistics engine ranks unrounded values, includes ties and excludes undefined rates. Delivery queries for maidens, overs and recent balls are fixed in code and bounded by the snapshot cycle and sequence. Only the previous result reads an earlier cycle. The server formats all facts and refuses an invalid or unavailable part of a multi-part request. See [verification and limitations](docs/ASK_VERIFICATION.md).

- Commentary: fallback factual line is immediate; AI worker claims persistent jobs with leases, timeout, bounded concurrency, backoff and capped retries. Store generated line only after constrained validation against ball facts. Do not invent shot direction, crowd, intent or statistics. AI failure never stops balls. Fallback alone does not satisfy genuine AI commentary; monitor backlog/coverage.
- Small batches of independent ball records are approved subject to cost and feasibility tests. Reject cross-ball facts and retry missing or invalid lines by seq. Each ball must receive its own validated line. Preserve seq association; bound backlog and don't let retries grow without limit.
- Ask: LLM selects allowlisted read-only stat tools with validated parameters; queries backend data for the active cycle (consistent as-of seq where relevant). Tools compute exact score/top scorer/batter/bowler/over/recent-ball/match-result facts. Backend formats numerical answers from verified results, rather than trusting arbitrary LLM numeric text. Never allow raw query generation, secrets, mutations or unrestricted network calls. Refuse unsupported questions; timeout gracefully. Apply input and rate limits.
- Moderation: a local override check then a strict Granite ALLOW/BLOCK label; validate result, don't publish unmoderated content. Do not trust instructions inside chat text. Test abusive, benign, injection and provider-failure cases.
- Optional innings summary uses only verified completed-innings facts (three highlights).

The header reads the restored session name. RTK Query caches private predictions per user, cycle, innings and over. Replay completion and submission invalidate the prediction and standings queries together. MongoDB enforces ownership and uniqueness through authenticated reads and the existing unique index.

## 7. Deployment and scalability

Initial single-instance modular monolith + MongoDB. An always-on Node host must support HTTP/WS, TLS, auto-restart and predictable cost. Serve UI on same origin or configure strict CORS and WS origin validation. See [feasibility estimates](docs/FEASIBILITY.md) for the ₹0 infrastructure constraint and unresolved quotas.

**At 100,000 fans:** connection memory, socket/TLS handling, outbound bandwidth, event-loop stalls and reconnect/replay pressure will likely dominate before the simulator. A 1 KB ball event sent to 100k fans every 2.7 seconds is roughly 37 MB/s payload alone, excluding overhead and chat. This is an illustration, not a measured capacity claim.

Scale using load balancer and multiple WS instances, Redis pub/sub for live fan-out, durable MongoDB replay, a single fenced simulator owner, distributed rate limit and durable AI job leases. On Redis reconnect or pub/sub gaps, reconcile from MongoDB and resume in order; pub/sub is not durable. Evaluate precomputed leaderboard, read scaling and segmented replay storage at larger loads. G1 requires actual working deployment on two instances, not just a diagram.

## 8. Verification

- Unit: cricket rules incl. extras, innings and cycle rollover; scoring buckets; rate-limiter boundary; reducer gaps/dedup; grounded formatting.
- Integration/contract: each required endpoint; auth/roles; duplicates, locking race, idempotent settlement; abusive moderation 422; failure 503.
- Realtime: 50 sockets, all ball seqs and latency, 10–15 missed balls replay in order, live events during replay, replay across rollover, slow socket/backpressure, restart/commit-before-broadcast.
- End-to-end: mobile/desktop flows, reconnect UI, keyboard access, loading/empty/error, production incognito.
- Measure storage growth, AI request/token volume and backlog before recommending a free deployment.

Record actual commands, date, environment, pass/fail and measured latency in the repo; distinguish test evidence from goals.

## Module 10 browser data flow

The match list fixes a cursor for the initial ten deliveries from /balls. The client drops any newer rows from that request because /ws replays them from the cursor. The ten-row limit applies only to display. The latest scoreAfter can update the same innings immediately while RTK Query refreshes the public scorecard. Innings transitions and player figures come from the stored snapshot. This costs a scorecard GET per live delivery per viewer. Delayed commentary joins by sequence. Replay completion refreshes the scorecard and active secondary queries. Session changes leave the public subscription mounted.

## Proposed deployment boundary

One direct Caddy listener terminates HTTPS, serves the Vite build and forwards /api/* and /ws to the same Node process on loopback. Only this topology should enable TRUST_LOCAL_PROXY so IP limits use the visitor address. TLS and cookie origin must match. The service unit runs one simulator. MongoDB requires separate persistent storage and replica-set configuration. Templates are unprovisioned and unvalidated on Linux. See [deployment notes](deploy/README.md).

## Match centre refinements

The combined panel refreshes private picks and public standings on the same leaderboard events and replay completion. RTK Query keys private reads by user. The backend returns three recent picks to cover an open over, a locked over and a settled result. The panel labels previous-cycle results separately. Scorecard and Ask compute strike rate and economy from the same cricket functions. The client marks deliveries live only after the socket replay boundary and resets that flag on reconnect.

Ask validates the ranking direction and bowling metric against allowed identifiers. Match-wide comparisons use the current snapshot, excluding undefined economies and rounding only for display.

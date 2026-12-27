# Decision log and open risks

Planning baseline, 22 December 2026. "Baseline" means the discussed implementation approach, not proof of working code. Keep this file updated when decisions change; do not conceal unresolved details.

## Baseline design

| Decision | Rationale / trade-off |
| --- | --- |
| React/Vite + TypeScript + Express on Node | Familiar typed web stack, no unnecessary SSR; versions to be pinned in setup |
| Redux Toolkit + RTK Query | User preferred standard reducers/action traceability; replaces Zustand and TanStack Query, do not use both |
| MongoDB + Mongoose | Familiar persistence and transactions; must verify replica set and capacity/cost |
| Native ws | Exact endpoint/JSON event compatibility; no Socket.IO protocol |
| Modular monolith, one simulator/instance | Lowest initial operational complexity; not high availability |
| Permanent demo + cycleId + seq | Replay cursor counts deliveries only, never resets; cycle separates complete matches |
| Integer legal ball count | Prevent overs/run rate errors from extras |
| Pure engine, serialized scheduler, DB transactions | Testable scoring, crash recovery, no partial writes; keep network calls outside transactions |
| Buffer live events during replay | Replay every missed ball in order before live mode |
| Recent 6 deliveries / 10 commentary items | User agreed full synchronization with limited display; paginate historical data |
| Unique predictions + transactional over locking | Enforce rules even under concurrent requests |
| Aggregate settled predictions | Avoid double increments and premature extra leaderboard storage |
| Auth via JWT + bcrypt; signup always fan | Simple bearer contract with server-side roles |
| Chat rolling 5 attempts / 10 s, fail-closed moderation | Bound spam/provider usage and avoid publishing unsafe content; initial limiter resets on restart |
| Persistent async AI work + verified read-only stats | Preserve live cadence and ground numerical answers |
| ₹0 each for frontend, backend, DB and all infrastructure | No AWS, purchases, paid plans or automatic billing. Free AI only unless explicitly approved later |
| Five-day incremental commits | Genuine daily development evidence; Dec 22–26, final verification Dec 27 |

## Approved 23 December 2026

[ASSESSMENT.md](ASSESSMENT.md) governs evaluation. The existing stack and modular monolith stand. Use fictional teams and players in one mobile-first match centre. Try small commentary batches subject to measured quality, cost and throughput. Every delivery still needs its own AI line grounded only in that ball.

Prediction conventions are project choices where the assessment is silent.

- One-based innings/over identifiers; integer legal-ball count and cricket-style overs display.
- Open N+1 when N starts, through the entire preceding over and boundary. Lock on the first delivery, even if illegal. One submission, no edits. Include extras. Score 10 exact, 3 adjacent in either direction, 0 otherwise. Rank by current cycle.
- Early final/partial over prediction settlement based on actual runs for any over that started.

- At innings end void unstarted overs and their predictions atomically. Award zero points and exclude them from rankings. Test a chase ending on the first ball and a last-wicket finish.

## Module 1 tooling

Node 22.20.0 and npm 10.9.3 verified. Use ESLint and Prettier in place of the preliminary Biome setup. Keep Vitest on the same Vite 7.3.8 version as the client via a root override because npm 10 failed while resolving Vitest peers. Revisit the override when upgrading Vite. Commit the root lockfile with the scaffold.

## Module 2 readiness

Reject standalone MongoDB at startup. Use a read-only transaction to avoid startup data changes. A successful probe verifies transaction support, not application write permissions, rollback behavior or production failover. Health checks use a bounded ping after startup. Local tests use a temporary single-member replica set and a standalone negative case.

## Module 3 authentication

Project defaults are bcrypt cost 12, 15-minute HS256 access tokens, a private signing secret of at least 32 characters, and current database roles on every protected request. Public registration accepts 8 or more characters up to 72 UTF-8 bytes. Seeded admins require at least 16 characters. Only Redux memory holds the client access token. Each login creates a separate session. The browser holds a rotating 256-bit opaque refresh token in a host-only HttpOnly, Secure, SameSite=Strict cookie. MongoDB stores SHA-256 digests. Logout and detected reuse invalidate the affected session, including its outstanding JWTs.

Fan sessions expire after seven days without a successful refresh or authenticated bearer request and always end within 30 days. Admin sessions expire within 24 hours. Public reads never extend these deadlines. Renew on demand to avoid keeping idle tabs signed in indefinitely.

Module 5 tests exercise the protected simulation route.

## Module 4 cricket rules

The demo uses a fixed batting order and five rotating bowlers per side. Wides add one without a ball faced. No-balls count as faced, add one plus bat runs and set a free hit until the next legal ball. Only legal striker dismissals credited to the bowler are supported. A free-hit wicket is rejected by the engine and replaced with a dot by the generator. No run-outs, byes, rain adjustments or super overs. A null winner means a tie. Generator weights are illustrative. Review these simulation choices before integration.

## Module 5 simulator

The admin command adds one immediate queued delivery. Numeric cycle IDs start at one per match. The engine sequence doubles as the write version. One process owns the timer. Skip ticks while a prior timer command is pending to avoid accumulating delayed deliveries. Database stalls can exceed the three-second target. Do not retry ambiguous admin requests automatically.

## Public-first match centre (approved)

Guests can view live scores, WebSocket updates, replay, commentary, scorecards, the leaderboard and chat without a token. Prompt for login only when a guest tries to submit a prediction, post a chat message or use Ask the Match. Both fans and admins can perform these actions. Only admins can manually simulate a delivery.

Opening the match centre, reconnecting or reaching token expiry must leave public viewing uninterrupted. Keep the assessment's signup, login and Bearer contracts unchanged.

## Module 6 public streaming

Use a single native ws hub in the HTTP process. Register before reading the majority-committed sequence. Replay the full ordered range, drain buffered commits and switch to live synchronously. Ignore duplicates and close on gaps so reconnect can recover from MongoDB. The replay_complete control message is a project extension. Only balls advance the cursor. Keep connections independent of authentication and reserve prediction work for separate approval.

## Module 7 predictions (27 December 2026)

Developer approved competition ranks (1, 1, 3) with stable user ID order. Both innings contribute to the current cycle. The client sends the optional cycleId to detect stale picks. The public leaderboard event is a refresh marker. No separate points counter or background worker. Corrected chase scoring at bucket boundaries without changing the generator.

## Module 8 fan chat (27 December 2026)

Developer approved Cloudflare Workers AI on Workers Free only. Selected @cf/meta/llama-3.3-70b-instruct-fp8-fast with JSON mode. Live provider verification remains pending. Keep the server disabled for moderation until free-plan confirmation and credentials are present. No fallback approval. A 280-unit single-line limit, five-second timeout and 20-message default history page are implementation choices. The single-process limiter resets on restart.

## Module 9 local implementation (27 December 2026)

Workers Free Granite 4.0 H Micro is an opt-in candidate for commentary and Ask. Production use remains unresolved until measured. No provider switch. Four-row batches, three attempts and five-second calls are initial implementation settings. Ask has a separate five-per-ten-second window. Top scorer includes batters who faced a delivery across both innings in the active cycle. Over questions refer to the active innings. No historical backfill or TTL change.

## Module 9.1 finite verification

Granite 4.0 H Micro replaces Llama 3.3 70B for moderation after the latter allowed every unsafe sample. Use a strict single label and local override checks. Commentary uses four required JSON slots for full batches, with fewer slots for partial batches. Enforce factual constraints both in generation and locally. Ask retains the tool allowlist and backend calculations. Keep both activation settings off pending developer approval. No billing changes.

## Still pending

- Over 1 has no preceding over in its innings. Test the short initialization window without slowing the stream.
- API response fields/status codes beyond the supplied contract, supporting API paths and event shapes outside implemented modules.
- Completed commentary job TTL 24 hours; retain all ball records.
- Ball stats payload format and detailed screen controls still open.

## Critical unresolved risks

| Risk | Resolution required |
| --- | --- |
| Always-on deployment | Verify actual provider, WS support, non-sleeping plan, auto-restart, budget through Jan 31. Target deployment by Day 5; smoke deploy earlier. |
| AI provider cost/throughput | 28,800 deliveries/day; ~1.15M in 40 days. Benchmark real token/requests cost, quotas and throughput; test approved small batches (one validated line per ball). Do not promise free quota or count fallback text as AI. |
| Database size | Measure actual BSON/compressed storage and indexes with representative samples; ball history cannot be truncated to stay free. Verify free non-AWS replica set. |
| Strict cadence and latency | Three-second scheduler and one-second fanout are design targets. Validate real deployment under 50-client test; avoid blocking DB/AI work. Outages pause simulation, as documented. |
| Initial first-load/history | Ensure explicit since=0 returns all history; UI snapshot uses lastSeq and bounded recent feed, not massive initial render. Test large replay and backpressure. |
| Over settlement scaling | Transactional settlement for initial workload; if heavy, approve durable background idempotent design. |
| Multiple instances | Redis pub/sub alone is not durable; distributed rate limit, fenced simulator ownership, gap reconciliation, tested two-instance delivery required for G1. |
| Assessment details | Preserve provided exact public contracts; verify any additional tool names and AI-assistance/submission rules on portal. |
| UI / implementation | Layout approved. Modules 1 through 9 implemented locally. No deployment or production performance evidence. |

See [feasibility](FEASIBILITY.md) for published limits and estimates. Continuous Granite feasibility remains unverified. Clock jitter, transaction delays and admin deliveries can raise required capacity above the three-second baseline. Test actual inter-delivery gaps separately from fan-out latency.

## Module 10 · 27 December

The developer requested frontend integration. A read-only scorecard extension exposes stored player figures without changing required contracts or adding roster data to each delivery. Local review uses a disposable replica set. Deployment and continuous AI remain separate decisions.

## Module 11 · 27 December

Local follow-up approved separately. Use a single constrained AI tool plan per question. Server formatting preserves relationships between players and statistics. Keep narrow deterministic reads on provider failure. Use a private prediction lookup to avoid exposing picks on the public leaderboard. Display the authenticated name directly. Deployment of these changes awaits approval.

Approved one five-minute local AI run only. Both saved flags remain false. Timer changed to 2.7 seconds to absorb observed commit jitter. Trust loopback forwarding only with the dedicated Caddy configuration. No infrastructure provider approved. Public verification and sustained AI are release blockers.

## Match centre refinements

Local implementation uses a separate authenticated recent-picks read to preserve the existing exact-window and public response shapes. Points come from settlement. Rates are derived at read time. The highlighted wicket shows the team score after dismissal because the event lacks individual innings totals and dismissal method. Deployment pending approval.

Use plain player rows with striker and bowler symbols. Include every bowler with at least one legal delivery in economy rankings and show all tied leaders.

## Ask statistics and inference

Use constrained Cloudflare parameter selection and backend-only statistics. Bind numeric thresholds to the question and validate individual player associations. Share a single team and innings scope per plan and allow a single numeric condition on one call. Where the evidence cannot validate a plan, decline or clarify. Keep provider flags unchanged outside the finite verification processes. Developer review and deployment approval pending.

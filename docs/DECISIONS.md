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
| ₹1,000 maximum budget | Spend ₹500–₹1,000 only if necessary; no purchase without approval |
| Five-day incremental commits | Genuine daily development evidence; Dec 22–26, final verification Dec 27 |

## Proposed conventions needing implementation confirmation

- One-based innings/over identifiers; integer legal-ball count and cricket-style overs display.
- First delivery locks prediction including illegal delivery; open next over immediately at previous over completion. With 3-second cadence the UX has a short window; warn users and verify it is usable without pausing mandatory cadence.
- Early final/partial over prediction settlement based on actual runs (recommended, not explicitly defined in brief).
- One immediate delivery on admin simulate using shared serialized service.
- Guest read-only; authenticated fan/admin predictions, chat, Ask. Check if additional evaluator instructions specify different access.
- API response fields/status codes beyond the supplied contract, cycleId optional client assertion, supporting API paths, event shapes.
- Team/player roster (real-team simulation vs fictional) still open; clearly label simulation.
- Completed commentary job TTL 24 hours; retain all ball records.
- Ball stats payload format and exact frontend screen layout still open.

## Critical unresolved risks

| Risk | Resolution required |
| --- | --- |
| Always-on deployment | Verify actual provider, WS support, non-sleeping plan, auto-restart, budget through Jan 31. Target deployment by Day 5; smoke deploy earlier. |
| AI provider cost/throughput | 28,800 deliveries/day; ~1.15M in 40 days. Benchmark real token/requests cost, quotas and throughput; consider short micro-batches (one validated line per ball). Do not promise free quota or count fallback text as AI. |
| Database size | Measure actual BSON/compressed storage and indexes with representative samples; ball history cannot be truncated to stay free. Verify affordable compatible replica set. |
| Strict cadence and latency | Three-second scheduler and one-second fanout are design targets. Validate real deployment under 50-client test; avoid blocking DB/AI work. Outages pause simulation, as documented. |
| Initial first-load/history | Ensure explicit since=0 returns all history; UI snapshot uses lastSeq and bounded recent feed, not massive initial render. Test large replay and backpressure. |
| Over settlement scaling | Transactional settlement for initial workload; if heavy, approve durable background idempotent design. |
| Multiple instances | Redis pub/sub alone is not durable; distributed rate limit, fenced simulator ownership, gap reconciliation, tested two-instance delivery required for G1. |
| Assessment details | Preserve provided exact public contracts; verify any additional tool names and AI-assistance/submission rules on portal. |
| UI / implementation | UI/UX stage not yet finalized. No application code, tests, credentials, public deployment or actual performance evidence in this package. |

No current vendor prices, free-tier promises or provider commitments are verified in these documents.

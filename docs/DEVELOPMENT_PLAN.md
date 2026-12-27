# Five-day implementation plan

**22–26 December 2026**, IST. Final verification/submission on 27 December before 11:59 PM IST. All listed commits are suggested future messages, not completed activity. Commit real, reviewed work on each day; never backdate, fabricate commits or claim tests not run.

## Approved workspace initialization · 23 December

The dates below are the original targets. Modules 1–6 implemented locally. Await developer review before further work. Reassess remaining time after each module.

1. Check installed Node/npm versions and compatibility, then pin versions and configure private npm workspaces for client, server and shared.
2. Set up minimal React/Vite and Express TypeScript entry points and shared type exports. Add only foundation dependencies and one lockfile. Check ignore rules and placeholder configuration.
3. Add root lint, format check, typecheck, build and Vitest scripts. Verify a clean install, workspace imports, local startup and a focused smoke test. Record results and stop for review.

Product UI and deployment need separate approval.

## Day 1 — Dec 22: Design and working foundation

- [ ] Review the current documentation and commit it.
- [x] Select one mobile-first match centre.
- [x] Review published capacity and costs. See [remaining validation](FEASIBILITY.md).
- [ ] Verify transaction support, actual usage and provider eligibility.
- [x] Initialize npm workspaces, React/Vite/TypeScript/client and Express/TypeScript/server + shared DTOs; lint, format, test scripts.
- [x] Config validation, local database connection, transaction probe and /api/health tests.
- [x] Unique user index with auth.
- [x] Session rotation, revocation, idle and absolute expiry, CSRF checks, auth throttling and RTK Query restoration.
- [ ] Verify cookies, cross-tab renewal and guest viewing end to end with the deployed HTTPS origin.
- [x] Signup/login, hash password, JWT bearer middleware, server-side roles and test/demo seed strategy.
- [x] Unit/integration tests for health and auth; document exact working setup.

Suggested commits:
- `docs: establish requirements architecture and API contracts`
- `chore: initialize typed client and server workspaces`
- `feat: implement health authentication and role enforcement`

Exit: docs committed; runnable local foundation with proven health/auth behavior.

## Day 2 — Dec 23: Cricket engine, simulator, realtime

- [x] Match/cycle/ball/over model, required indexes and fixtures.
- [x] Pure cricket engine, legal balls and stats, innings and cycle rollover.
- [x] Serialized simulator, transactional persistence, resume after restart, admin simulate endpoint.
- [x] Matches and complete balls-since APIs.
- [x] Native WebSocket hub with replay barrier and heartbeat.
- [ ] Scoreboard + bounded recent delivery feed; coherent initial snapshot and reconnect.
- [x] Tests for legal/illegal delivery, score/run rate, rollover, replay overlap, restart, and 50 local sockets.

Suggested commits:
- `feat: implement cricket engine and durable simulator`
- `feat: add sequenced websocket fanout and replay`
- `feat: build live scorecard and connection recovery`

Exit: persistent demo generates correct balls continuously; evaluator-style socket test and restart/replay pass locally.

## Day 3 — Dec 24: Predictions, chat and leaderboard

- [x] Transactional over lock and duplicate protection. Test voiding unstarted overs, including submission races and retry.
- [x] Idempotent settlement, live leaderboard data and UI.
- [x] Persistent realtime chat; sliding window limiter; AI moderation with fail-closed behavior.
- [x] Test chat abuse/429, provider failure with mocked AI transport.
- [ ] Verify moderation against a live Workers Free account.
- [ ] Verify initial production host/DB is viable; smoke deploy only after approval.

Suggested commits:
- `feat: add atomic prediction locking and scoring`
- `feat: add live leaderboard and moderated realtime chat`

Exit: fair prediction competition; only approved chat publishes, contract tests pass.

## Day 4 — Dec 25: AI and product quality

- [x] Durable background commentary jobs, factual fallback, validated AI outputs linked to seq.
- [ ] Measure Workers Free usage, accepted lines and sustained backlog with real inference.
- [x] Grounded Q&A tools and deterministic numerical answer formatting; refusal and injection tests.
- [ ] Ensure ball processing remains fast despite slow/failing AI.
- [x] Module 10 responsive match centre, keyboard controls, live announcements, empty/loading/error/reconnecting states.
- [ ] Verify assistive technology and authenticated reconnect flows on the deployed origin.
- [ ] With separate approval, optional innings summary (three grounded highlights) only if mandatory work is sound.
- [ ] Measure AI throughput/coverage and storage growth.

Suggested commits:
- `feat: add resilient asynchronous AI commentary`
- `feat: implement grounded match question answering`
- `feat: refine responsive and accessible match centre`

Exit: real provider integration demonstrated; live match unaffected by provider outage; grounded answers verified.

## Day 5 — Dec 26: Final tests, deployment and docs

- [ ] Run exact mandatory endpoint contract suite and 50-client WS test on deployment.
- [ ] Measure per-ball commit-to-reception latency, misses, duplicates; test 10–15 missed balls, rollover, network and restart.
- [ ] Validate prediction locking, roles, safe errors, secrets, rate limits and AI quality.
- [ ] Configure always-on service, auto-restart, durable database, TLS/WS, health monitoring; verify costs through Jan 31.
- [ ] Document setup, env example, status, test accounts, architecture trade-offs, actual AI usage and observed results.
- [ ] With separate approval, optional Redis scale-out or bonuses only after mandatory requirements are verified end-to-end.

Suggested commits:
- `test: verify contract concurrency and websocket load`
- `chore: configure and verify production deployment`
- `docs: finalize setup architecture and verified feature status`

Exit: public working live link independent of developer; required README and ARCHITECTURE complete; evidence recorded.

## Dec 27: Submission gate (before 11:59 PM IST)

- [ ] Repo public, created after Dec 21 12 AM; genuine commits across 5 days.
- [ ] No secrets in working tree or Git history; rotate any that ever leaked.
- [ ] Incognito live link works; signup, login, demo, predictions, chat, ask and replay verified.
- [ ] Hosting and AI/storage quotas can sustain the required period through Jan 31.
- [ ] README has setup, .env.example, test logins/seed, feature status and AI usage; ARCHITECTURE has diagrams, model, trade-offs.
- [ ] Exact endpoint/tool names unchanged, test results accurate.
- [ ] Three-line submission description <=600 characters based on *actual delivered features*.
- [ ] Developer can explain reconnect/replay, statistical grounding, bottlenecks at 100k fans, prediction locking, crash recovery.
- [ ] Confirm submission rules for AI assistance before attesting to assessment declarations. Only certify statements that are true.

Keep time for bug-fixing; bonus features are optional. If a day slips, prioritize M1–M7 and testing over extras or cosmetic polish.

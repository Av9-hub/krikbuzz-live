# AI usage log

Maintain this log throughout the project. The assessment asks for transparent AI usage and a truthful statement that the developer understands the implementation.

| Date (IST) | Tool | Scope | Review / verification |
| --- | --- | --- | --- |
| 22 Dec 2026 | ChatGPT | Explained the supplied assessment, discussed project scope, technology choices, architecture, simulator, replay, concurrency, AI grounding, database/API design and five-day plan. Drafted the repository documentation and Codex instructions. | Planning only. Developer to review documents and confirm unresolved decisions. No application code, executed test or deployment claimed. |
| 23 Dec 2026 | Codex | Compared assessment with project docs, recorded approvals and coding standards, researched vendor limits and estimated capacity. | Documentation only. No provider benchmarks, application tests, deployment or purchases. |
| 23 Dec 2026 | Codex | Reviewed free providers, updated budget and void rules, scaffolded client, server, shared and smoke test. | npm pkg get name --workspaces passed. Registry access blocked. npm run lint, npm run format:check, npm run build (typecheck) and npm test failed to start their tools because Biome, TypeScript and Vitest were unavailable. No live tests or deployments. |

## Module 1 · 23 Dec 2026 IST

Codex configured npm workspaces, TypeScript, Vite/React/Tailwind, Redux Toolkit and RTK Query, Express, shared types, environment handling, ESLint, Prettier and Vitest. Updated setup and architecture notes.

- Initial npm test lacked Vitest. Registry access and Vite config loading required sandbox approval. npm 10 peer resolution failed until Vitest used the client Vite version. Updated dependencies after initial audit findings.
- Windows, Node 22.20.0, npm 10.9.3. `npm ci --no-fund --prefer-offline` passed with zero reported vulnerabilities. `npm run lint`, `npm run format:check`, `npm run typecheck`, `npm run build` and `npm test` passed. One Supertest check for an unknown route.
- Verified `npm run dev:client` via HTTP 200 and the transformed entry module, and `npm run dev:server` via expected HTTP 404. Both TypeScript configurations resolve the shared package. No browser interaction, feature tests or deployment. Developer review pending.

## Module 2 · 23 Dec 2026 IST

Codex added server configuration, Mongoose connection and transaction probe, HTTP middleware, health, shutdown, integration tests and setup docs. The previous smoke test passed before changes. Docker was unavailable. The test runner downloaded MongoDB 8.3.16 for isolated local tests. Updated the test runner to v12 after audit findings. The final install reported zero vulnerabilities.

Windows, Node 22.20.0. `npm test` passed 6/6, including the real replica-set health route and standalone rejection. `npm run lint`, `npm run format:check`, `npm run typecheck` and `npm run build` passed. A separate compiled-server check verified HTTP 200 and closed listener and database after an in-process SIGTERM event. No production database, multi-node failover or OS signal delivery tested. Developer review pending.

## Module 3 · 24 Dec 2026 IST

Codex implemented the user model, registration and login, JWT and role middleware, admin seed command, shared response types and tests. Baseline `npm test` passed 6/6. The first seed test exposed localhost origin validation rejecting the documented configuration. Corrected the validator and restricted seed configuration to its required fields.

Final `npm test` passed 12/12 on isolated local MongoDB. Supertest exercised the real auth routes. Test-only routes exercised middleware, including expired tokens, forged roles and demotion. The seed script ran against disposable accounts only. `npm run lint`, `npm run format:check`, `npm run typecheck` and `npm run build` passed. No live admin account, simulation route or deployment. Developer review pending.

## Module 4 · 26 Dec 2026 IST

Codex added the deterministic T20 engine, separate outcome generator, seven unit tests and documentation. Windows, Node 22.20.0. Baseline `npm test` passed 11/12 in the sandbox (tsx failed on Windows user lookup during admin seeding), then 12/12 outside it. Final `npm test` passed 19/19 outside the sandbox. `npm run lint`, `npm run format:check`, `npm run typecheck` and `npm run build` passed. Tests cover extras, free hits, rotation, player stats, innings limits, chase, tie and sequence continuity. No persistence, scheduling or live integration tested for cricket. Developer review pending.

## Module 5 · 26 Dec 2026 IST

Codex added match models, transactions, the shared simulator queue, server lifecycle wiring, HTTP routes, seven replica-set tests and documentation. Windows, Node 22.20.0. Baseline `npm test` passed 19/19. Final `npm test` passed 26/26, including rollback on duplicate seq, concurrent admin requests, authorization, rollover, recovery and 260-ball replay. Full tests and build ran outside the sandbox. `npm run lint`, `npm run typecheck` and `npm run build` passed. `npm run format:check` passed after reformatting matches.ts.

The compiled restart smoke script initially could not resolve the test database package from the root. Running from server/ against a disposable replica set showed sequences 1 and 2 after 6.5 seconds, then lastSeq 2 on process restart and history 1, 2, 3 after another 3.5 seconds. No load, failover or deployment claims. Developer review pending.

## Architecture review · 26 Dec 2026 IST

Codex reviewed the existing server, client and shared workspace and added feature-based modular monolith guidance to AGENTS.md. Identified opportunities to share match contracts and replay queries and group related code as features evolve. Documentation only. No runtime changes or application tests in this review.

## Feature organization · 26 Dec 2026 IST

Codex grouped server code and tests by feature, extracted auth services and match queries, shared HTTP types and updated documentation. Added a Supertest comparison of admin simulation, replay and the match list. Windows, Node 22.20.0. Baseline `npm test` passed 26/26 and final `npm test` passed 27/27. Tests and build ran outside the sandbox. `npm run build`, `npm run lint` and `npm run typecheck` passed. `npm run format:check` passed after formatting the server entry point. No new product features or deployment. Developer review pending.

## Match centre access · 26 Dec 2026 IST

Codex documented the developer-approved guest, fan and admin permissions and login prompt timing. No runtime changes.

## Public-first authentication ? 26 Dec 2026 IST

Codex implemented session-bound JWTs, hashed refresh rotation, revocation, auth throttling, CSRF checks and Redux/RTK Query restoration. The original Windows sandbox run of `npm test` failed to start the tsx seed process. Outside the sandbox baseline passed 27/27. The new expiry test exposed an incorrect 409 for absolute expiry. Fixed to 401. Final `npm test` passed 35/35 using isolated MongoDB, Supertest and mocked HTTP for client tests. `npm run typecheck`, `npm run build`, `npm run lint` and `npm run format:check` passed after correcting client types and formatting. No deployment, browser cookie or live WebSocket verification. Developer review pending.

## Module 6 · 26 Dec 2026 IST

Codex implemented the public ws hub, post-commit publishing, ordered replay, browser reconnect transport, shutdown, tests and docs. Baseline `npm test` passed 35/35. Final `npm test -- --reporter=verbose --silent=false` passed 45/45 outside the Windows sandbox. Real loopback sockets and isolated MongoDB delivered all 1,000 client-ball pairs (50 x 20). Post-commit latency in ms was 2.93 median, 3.65 p95, 3.96 p99 and 4.16 maximum. Tests paused a real cursor during a 12-ball reconnect across rollover, committed two more deliveries and checked 260-ball history separately. The slow-client byte counter and browser unit socket were simulated.

`npm run typecheck`, `npm run lint` and `npm run format:check` passed. The sandbox denied Vite configuration access, then `npm run build` passed outside it. No live deployment, production latency claim, scoreboard integration or prediction work. Developer review pending.

## Module 7 predictions and leaderboard (27 December 2026)

Codex implemented prediction routes, transactional locking, settlement, public standings, WebSocket invalidation and the React panel with sign-in. Corrected winning runs and no-ball penalties affecting bucket totals. Developer chose shared ranks with stable user ID order.

The initial parallel test baseline hit local MongoDB startup and health timeouts. A serial retry passed 43/45 with two auth timeouts. After implementation the standard npm test passed 58/58 across eight files, including real MongoDB replica-set, Supertest and ws integration tests and a mocked browser socket test. Corrected an Express route parameter type and formatting. npm run lint, npm run format:check and npm run build (including workspace typechecks) passed. Tests and build ran outside the sandbox. No browser walkthrough, live deployment or production performance test. Developer review pending.

## Module 8 fan chat (27 December 2026)

Codex implemented chat persistence, HTTP endpoints, sliding-window limiting, the Cloudflare adapter, public socket events and the React panel. The developer approved Workers Free only. The server sends the message as untrusted user content with separate instructions to classify abuse and moderation overrides. Only a validated allow decision permits persistence. No external AI was called during verification.

Baseline npm test passed 58/58. Serial and standard final runs passed 66/66 in nine files. Tests used a disposable MongoDB replica set, real HTTP routes and sockets, a mocked Cloudflare fetch and a simulated browser socket. They cover blocked messages, malformed decisions, unavailable service, quota errors, concurrent attempts, pagination and ball delivery during a timeout. Fixed TypeScript compatibility, schema write concern placement, fixture role typing and formatting. npm run lint, npm run format:check and npm run build including typechecks passed. Tests and build ran outside the sandbox. No configured Cloudflare credentials, real AI quality measurements, browser walkthrough or deployment. Developer review pending.

## Future entry format

Add actual entries after each AI-assisted development task:

| Date | Tool / model (if known) | Task and files affected | What I reviewed, changed, tested and learned | Remaining limitations |
| --- | --- | --- | --- | --- |

Do not claim future Codex usage has already occurred. Record accepted and rejected suggestions, exact test commands/results and remaining risks. Never include secrets, private tokens or sensitive customer data.

## AI inside the application

Chat uses the Workers Free adapter described above. Commentary, Ask and deployment remain undecided. Once implemented, document provider/model, prompt boundaries, tool schemas, commentary pipeline, moderation outcomes, failures/fallback, measured throughput/cost and grounded-answer verification. Distinguish genuine LLM outputs from deterministic fallback. This runtime usage is separate from development assistance.

## Submission integrity

Review the official assessment's AI-assistance rules. Do not falsely certify independently written or understood work. Before submission, personally inspect code, trace the important flows, run the tests and explain all architecture decisions.

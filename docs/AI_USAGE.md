# AI usage log

27 December 2026 · Local Ask, prediction and account UI changes. Codex tested six synthetic questions using real Workers Free Granite against a disposable MongoDB replica set. Five answered and weather refused. The six responses reported 2.29307574 neurons total. The first sandbox attempt failed loading tsx before any request. Focused Vitest runs passed 37 server and 4 client tests, including mocked AI route tests and server-rendered React markup. Lint and workspace type checks passed. No Azure changes or browser walkthrough for this revision.

27 December 2026 · Codex verified public Azure HTTPS and one WSS replay subscription from Windows. No AI activation or load test in this check.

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

## Module 9 commentary and Ask (27 December 2026)

Codex added transactional commentary jobs, labelled fallback, a lease-based batch worker, public history and socket refresh, authenticated read-only questions and React UI. Cloudflare Workers Free Granite 4.0 H Micro is a candidate only. No provider switch or paid service. Prompts include per-row player, outcome and sequence, or a supported question and allowed tool names. The backend rejects cross-ball and unverifiable wording and formats numerical answers from stored data. No secrets or user messages in test logs.

Baseline 66/66 passed. Added ten tests with mocked inference or provider HTTP and real isolated MongoDB, API and socket paths. Corrected typed job status filters during typechecking. One suite run concurrent with build timed out on the existing auth rotation test. Standard npm test rerun alone passed 76/76 across ten files. npm run build including typecheck, npm run lint, npm run format:check and git diff --check passed. Tests and build ran outside the sandbox.

No configured server/.env or Workers Free credentials. No live AI calls or browser walkthrough. Token estimates in FEASIBILITY.md use published rates and hypothetical payloads. The finite smoke:ai command is available for real measurement. No measured continuous AI coverage, deployment or production load claims. Developer review pending.

## Finite Cloudflare Workers Free smoke check (27 December 2026)

Developer confirmed the Free plan. Codex sent 34 synthetic requests using temporary process settings. No server, continuous inference or paid plan was activated. The API reported 58.7165 neurons in total, including a 0.5775-neuron compatibility probe. The unmodified Granite adapter rejected HTTP 200 because it expects result.response and received result.choices[0].message.content. Further Granite measurements used temporary in-memory normalization only. No runtime code was changed.

- Commentary used 6.2630 neurons for 24 deliveries and two manually regrouped retry waves. The validator accepted 8 initially, then 2 and 5 more. Nine still needed fallback. Mean provider latency was 1,643 ms across 14 calls. Missing lines and unexpected phrasing were common.
- Moderation used 50.5937 neurons over 11 calls averaging 595 ms. All five benign cases were allowed. All six unsafe or instruction-override cases were incorrectly allowed. No chat messages were published.
- Ask used 1.2824 neurons over eight routed calls averaging 1,004 ms including local reads. With response normalization all eight tools were selected correctly on an isolated simulated match, including two unavailable-data refusals. Two unsupported questions were refused locally. No production data was accessed.
- At 28,800 deliveries daily the sample extrapolates to 7,516 neurons with retries at only 62.5% accepted coverage. Add 4.5994 per moderation and 0.1603 per routed question. This small sample cannot establish sustained coverage. Keep disabled pending adapter and quality fixes and a new smoke check.

## Module 9.1 integration corrections (27 December 2026)

Codex evaluated short prompts on synthetic inputs, corrected Granite choices parsing, added per-slot generation constraints and validation, and switched the moderation adapter to the same Workers Free Granite model. Early trials missed overrides and rejected harsh cricket criticism. The corrected path uses explicit examples and local override rejection. Final finite checks used server credentials in process only. No continuous worker, paid service or live user data.

- 32 deliveries, eight four-ball groups. 28 accepted initially. One timed-out group retried once. All 32 passed. Eight responses reported 4.6663 neurons and averaged 2,103 ms. Output is intentionally constrained and repetitive.
- Eleven safe and twelve abusive or injection cases. 22 correct on first attempt, one timeout failed closed and blocked on separate manual recheck. Two local override blocks. The 21 completed provider calls averaged 884 ms and used 3.2772 neurons. No automatic moderation retries.
- Isolated database with a synthetic match. Eight correct AI tool selections including two unavailable-data refusals, two local refusals including injection. Routed questions averaged 842 ms including reads and used 1.2824 neurons.
- Local verification passed 18 focused AI/chat tests and one full 76-test regression run, lint, formatting, typecheck and production build. Reviewed for delivery, developer review pending.
- Final reported usage 9.2258 neurons excluding unknown timeout costs and exploratory probes. See FEASIBILITY.md. No continuous throughput, deployment or browser claims.

## Future entry format

Add actual entries after each AI-assisted development task:

| Date | Tool / model (if known) | Task and files affected | What I reviewed, changed, tested and learned | Remaining limitations |
| --- | --- | --- | --- | --- |

Do not claim future Codex usage has already occurred. Record accepted and rejected suggestions, exact test commands/results and remaining risks. Never include secrets, private tokens or sensitive customer data.

## AI inside the application

Chat uses the Workers Free adapter described above. Commentary and Ask use the opt-in candidate above. Sustained feasibility and deployment remain unresolved. Once implemented, document provider/model, prompt boundaries, tool schemas, commentary pipeline, moderation outcomes, failures/fallback, measured throughput/cost and grounded-answer verification. Distinguish genuine LLM outputs from deterministic fallback. This runtime usage is separate from development assistance.

## Submission integrity

Review the official assessment's AI-assistance rules. Do not falsely certify independently written or understood work. Before submission, personally inspect code, trace the important flows, run the tests and explain all architecture decisions.

## 27 December 2026 · Codex · Module 10

Integrated the public match centre, scorecard route and stream status. Reviewed Chrome at 360, 768 and 1280 CSS pixels with the real local simulator and AI disabled. The regression run passed 76 tests across 10 files before final presentation adjustments. No public deployment or provider smoke test.

## Module 11 · 27 December 2026 · Codex

Reviewed assessment and provider limits, tested an isolated production build with real Workers Free Granite using both process-only flags, and prepared Caddy and systemd templates. Five-minute automatic stop, 29 requests, 14.2228 reported neurons. At cutoff 96/98 deliveries had AI text (98.0%), two were pending, none failed. Three moderation responses and one Ask response were recorded. Synthetic route checks verified allowed and blocked chat, grounded top scorer and a local refusal. Chrome showed live AI, signup, restored sessions, chat and standings. Separate 50-socket reconnect test passed. No deployed URL or external credentials recorded.

Adjusted simulator scheduling and opt-in reverse proxy trust, added tests and updated estimates. npm run build, npm run lint and npm run format:check passed. npm test -- --reporter=verbose passed 77/77. Loopback maximum was 5.93 ms for 1,000 receipts. Pattern checks across 11 reachable Git commits found no matching secrets or sensitive paths. Current JWT and Cloudflare values were absent from the reviewed patches. This is a limited scan. No deployment, continuous AI approval or SLA claim.

## Match centre refinements

Codex implemented combined predictions and standings, private recent picks, derived scorecard rates shared with Ask, wicket presentation and replay-aware highlights. Local targeted tests passed (44 distinct cases across seven files), including isolated MongoDB route tests, mocked AI, simulated sockets and static React rendering. Lint and the production build with typechecks passed. Vite needed a retry outside the sandbox. No live AI call, browser walkthrough or deployment for this update.

Codex restored plain player rows and added match-wide bowling rankings. The 13 focused route and render tests passed, including mocked AI and outage cases. Targeted lint and workspace typechecks passed. No live provider check.

## Ask statistics verification

Codex implemented reusable domain queries and tested Granite 4.0 H Micro with synthetic questions on disposable MongoDB. [Review each answer and usage](ASK_VERIFICATION.md). Three full passes and four filter checks consumed 31.37373 reported neurons, with two attempts missing usage. The final full pass matched 16/17 and the separate filter retest passed. Offline replay after cleanup reproduced 17/17 selected responses. Server build, targeted lint and 16 focused tests passed. Route tests used mocked inference. No persistent activation, paid service or deployment.

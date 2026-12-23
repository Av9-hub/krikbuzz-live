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

## Future entry format

Add actual entries after each AI-assisted development task:

| Date | Tool / model (if known) | Task and files affected | What I reviewed, changed, tested and learned | Remaining limitations |
| --- | --- | --- | --- | --- |

Do not claim future Codex usage has already occurred. Record accepted and rejected suggestions, exact test commands/results and remaining risks. Never include secrets, private tokens or sensitive customer data.

## AI inside the application

Provider/model and deployment cost are not yet chosen. Once implemented, document provider/model, prompt boundaries, tool schemas, commentary pipeline, moderation outcomes, failures/fallback, measured throughput/cost and grounded-answer verification. Distinguish genuine LLM outputs from deterministic fallback. This runtime usage is separate from development assistance.

## Submission integrity

Review the official assessment's AI-assistance rules. Do not falsely certify independently written or understood work. Before submission, personally inspect code, trace the important flows, run the tests and explain all architecture decisions.

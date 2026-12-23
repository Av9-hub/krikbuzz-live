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

React + Vite, TypeScript, Redux Toolkit + RTK Query, Tailwind CSS, Node.js + Express, MongoDB + Mongoose, native WebSockets (`ws`), Zod, JWT + bcrypt, Vitest + Supertest. The LLM provider and deployment services are pending feasibility checks. Redis is optional after mandatory features work.

## Status — workspace scaffold

| Feature | Status |
| --- | --- |
| Requirements, architecture, database and API design | Documented; pending implementation review |
| Auth / roles, health endpoint | Planned |
| Simulator and scorecard | Planned |
| WebSocket delivery and reconnect replay | Planned |
| Predictions and leaderboard | Planned |
| Chat, rate limit, AI moderation | Planned |
| AI commentary and Ask the Match | Planned |
| Mobile UX / accessibility | Single mobile-first match centre approved, implementation pending |
| Module 1 | Local build, tooling, startup and Express smoke test verified |
| Hosting and deployment | Planned / not verified |
| Redis and AI innings summary | Optional, not implemented |
| PWA, voice, wicket notifications | Bonus, not implemented |

Only the workspace scaffold exists. No product features, deployment or accounts yet.

## Setup

Use Node 22.20.0 and npm 10.9.3 (verified on Windows). Run these commands from the repository root.

```sh
npm ci
npm run dev:client
```

In another terminal run `npm run dev:server`. Visit [the Vite client](http://localhost:5173) or the address Vite prints. The page shows a Tailwind-styled heading. The Redux store registers RTK Query without endpoints. [Express](http://127.0.0.1:4000) listens on loopback and returns 404 because no routes exist yet. Stop each process with Ctrl+C.

No environment file is required. To override the server port, copy `.env.example` to `server/.env` and set PORT to an integer from 1 to 65535. Keep secrets out of Git and client code.

Checks are `npm run lint`, `npm run format:check`, `npm run typecheck`, `npm run build` and `npm test`. Build includes type checking. The smoke test covers only the Express 404 response.

Run `npm run format` to apply Prettier. The build writes `client/dist` and `server/dist`. Run the compiled server with `npm start -w server`. The shared workspace exports types only.

## Test accounts

Not provisioned yet. Before submission, document dedicated demo fan/admin credentials or a reproducible seed procedure. Do not expose production secrets or a privileged production account; any assessor-admin account must be restricted to demo operations.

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

ChatGPT assisted with interpreting the brief, planning, discussing trade-offs and drafting this documentation. Codex assisted with workspace scaffolding. Details and verification status belong in [the AI usage log](docs/AI_USAGE.md). The developer must personally review, test and understand the implementation before submitting.

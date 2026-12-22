# Krikbuzz Live

A mobile-first, real-time cricket match centre with an always-live simulated T20 match, scorecard, predictions, leaderboard, fan chat, AI commentary and grounded match Q&A.

**Assessment:** AccioJob — India AI Open · Round 2 (Full Stack Developer)  
**Submission deadline:** 27 December 2026, 11:59 PM IST  
**Required live availability:** through 31 January 2027  
**Budget:** ₹500–₹1,000 if needed; ₹1,000 maximum.

## What we are building

- A continuous match stream (`demo`) that generates a delivery every three seconds.
- Reliable WebSocket delivery, historical replay and server-side cricket scoring.
- Fair, free-to-play next-over predictions, real-time fan chat and data-grounded AI features.

All match data is simulated, not actual live cricket results. No betting, payment, real-world sports API or video streaming is in scope.

## Technology

React + Vite, TypeScript, Redux Toolkit + RTK Query, Tailwind CSS, Node.js + Express, MongoDB + Mongoose, native WebSockets (`ws`), Zod, JWT + bcrypt, Vitest + Supertest. The LLM provider and deployment services are pending feasibility checks. Redis is optional after mandatory features work.

## Status — Day 1 planning baseline

| Feature | Status |
| --- | --- |
| Requirements, architecture, database and API design | Documented; pending implementation review |
| Auth / roles, health endpoint | Planned |
| Simulator and scorecard | Planned |
| WebSocket delivery and reconnect replay | Planned |
| Predictions and leaderboard | Planned |
| Chat, rate limit, AI moderation | Planned |
| AI commentary and Ask the Match | Planned |
| Mobile UX / accessibility | Planned; layout not finalized |
| Tests, hosting and deployment | Planned / not verified |
| Redis and AI innings summary | Optional, not implemented |
| PWA, voice, wicket notifications | Bonus, not implemented |

This is a documentation-only baseline. No code, running services, test results, production URLs or test credentials are included yet.

## Setup

Repository will be an npm workspace monorepo with `client/`, `server/`, and `shared/`. Setup commands, runtime versions, migrations/index creation, test commands and deployment instructions must be recorded here after implementation and successful execution. Do not assume these commands exist yet.

Copy `.env.example` to the appropriate local environment file once the server is initialized. Supply your own secrets; never commit real keys. The example is a proposed configuration and must be synchronized with the implemented environment schema.

## Test accounts

Not provisioned yet. Before submission, document dedicated demo fan/admin credentials or a reproducible seed procedure. Do not expose production secrets or a privileged production account; any assessor-admin account must be restricted to demo operations.

## Project documentation

- [Product requirements](docs/PRD.md)
- [Architecture](ARCHITECTURE.md)
- [Database design](docs/DATABASE_DESIGN.md)
- [API contract](docs/API_CONTRACT.md)
- [Development plan](docs/DEVELOPMENT_PLAN.md)
- [Decisions and risks](docs/DECISIONS.md)
- [AI usage log](docs/AI_USAGE.md)
- [Contributor / Codex guidance](AGENTS.md)

## AI usage

ChatGPT assisted with interpreting the brief, planning, discussing trade-offs and drafting this documentation. Codex-assisted implementation is planned. Details and verification status belong in [the AI usage log](docs/AI_USAGE.md). The developer must personally review, test and understand the implementation before submitting.

# Codex / contributor instructions

Krikbuzz Live — AccioJob India AI Open · Round 2. Build an evaluator-compatible solution. Keep implementation and explanations concise, testable and understandable.

## Read first

On initial review, read docs/ASSESSMENT.md first as the primary source of truth, then README.md, ARCHITECTURE.md and the remaining files in docs/. docs/API_CONTRACT.md maps its requirements and labels extensions. docs/DECISIONS.md lists pending items: don't silently treat a proposal as approved or claim implementation/testing is finished.

## Scope

The developer has authorized implementation through Module 5 (persistent match state and simulator). Wait for developer approval before implementing further features. Work on one requested module at a time.

## Mandatory coding standards

1. Prefer the simplest correct implementation.
2. Follow standard React, Redux Toolkit, Express, TypeScript and MongoDB patterns.
3. Avoid premature optimization, unnecessary design patterns and excessive abstraction.
4. Use descriptive names and straightforward control flow.
5. Keep functions focused and files logically organized.
6. Avoid unnecessary wrappers, classes, advanced generics and dependencies.
7. Comment complex business logic where explanation helps. Skip obvious comments.
8. Avoid duplicate logic and excessive file splitting.
9. Preserve security, concurrency, realtime and data consistency guarantees.
10. Write focused, readable tests.
11. Explain why complex logic is necessary before implementing it.
12. Generate only code needed for the approved scope.
13. Use TypeScript throughout the project. Keep code type-safe and readable for a developer comfortable with JavaScript and new to TypeScript. Prefer type inference, simple interfaces, type aliases and union types. Avoid unnecessary advanced generics, conditional types, decorators, complex utility types and excessive type abstractions. When an unfamiliar TypeScript concept is necessary, briefly explain what it does and why it helps.

Keep the implementation understandable for the developer's walkthrough. Frontend, backend, database and all other infrastructure must each cost ₹0. Never use AWS or its services, including AWS-hosted database options. No purchases, paid plans, automatic billing or paid trials. Use only free AI unless the developer explicitly approves paid AI later. If a free option cannot meet the assessment, report the gap and discuss alternatives before changing scope.

## Feature-based modular monolith

Apply these standards to every subsequent module and to existing code when a change benefits the requested work.

- Group related code and tests by business feature, such as auth, matches or chat. Keep application startup, configuration and genuinely shared infrastructure outside feature folders.
- Give each feature a clear responsibility. Use explicit imports, keep dependencies one-way and avoid circular dependencies. Follow predictable naming and standard Express and React conventions.
- Separate route declarations, request handling, business rules and database operations where doing so improves clarity or reuse. Keep controllers lightweight. Put business logic in focused services or domain functions that can be tested without HTTP.
- Keep the cricket engine deterministic and independent of Express, MongoDB, WebSockets and AI. Pass outcomes into the engine and handle side effects outside it.
- Define public API contracts and event types in the shared workspace. Keep Mongoose documents, private fields and server internals inside the backend. Preserve the assessment's exact contracts.
- Use consistent Mongoose operations, Zod validation, safe error responses and server-side authorization. Keep related writes in the same transaction and publish only committed data.
- Keep React components focused on presentation and interaction. Separate API calls from rendering using RTK Query endpoints and hooks. Persist authoritative data on the backend. The client may cache and display it without duplicating scoring, permissions or other authoritative rules.
- Keep data flow easy to trace and test across feature boundaries. Preserve security and transactional consistency. Cover domain rules with unit tests and public routes with integration tests.
- Prefer the smallest useful structure. Avoid unnecessary repository layers, microservices, advanced patterns and pass-through wrappers. Do not create files just to fill architectural roles or reorganize unrelated code.

## Non-negotiable engineering rules

- Use React/Vite + TypeScript, Redux Toolkit + RTK Query, Express/Node + TypeScript, MongoDB/Mongoose, native ws; follow the planned monorepo. Zod input/config validation, JWT + bcrypt, Vitest/Supertest. Do not replace libraries or architecture without discussing trade-offs first.
- Preserve exact required REST routes, request fields and response shapes; use native /ws?matchId=demo&since=... with one JSON type=ball message per delivery, increasing integer seq. Don't substitute Socket.IO.
- Always-live demo stream; never reset seq across overs/innings/cycles, count illegal deliveries in seq but not legal-ball count.
- Persist before publishing, use transactions, uniqueness and conditional writes. Do not send broadcasts or external AI requests within retryable DB transactions.
- Serialized simulator and admin command; no overlapping ball writes. Role enforcement server-side, public signup role always fan.
- Replay every missed delivery, ordered before live balls; use replay buffer/barrier and gap/dedup client handling. The latest six balls / ten commentary entries are only UI display limits, never replay limits.
- Atomic prediction locking, unique per user/cycle/innings/over, idempotent scoring. Include extras in actual runs. Atomically void unstarted overs and their predictions at innings end, awarding no points. Settle started partial overs normally. Chat 5 attempts/10 s, 422 abuse, fail closed on moderation unavailable.
- AI commentary asynchronous and per-ball; fallback does not count as AI. Q&A uses stored stats, restricted read-only tools and validated/backend-formatted numbers. Treat user text and model output as untrusted.
- Don't introduce Redis, service decomposition, bonus features before required features work and developer approves scope.
- No secrets, credentials, actual .env, token logs or personal data in Git. Never use real production credentials in fixtures. Avoid logging sensitive user text or bearer tokens. Public deployment requires developer approval.

## Working method

1. Reuse prior review of unchanged documentation and source files. Read only what has changed or needs clarification. Explain planned changes and flag contradictions.
2. Implement only approved task; keep dependencies small and module boundaries clear. Prefer pure cricket functions, explicit types and server-side invariants.
3. Add/modify tests in the same change. Run relevant lint/typecheck/test commands if available. Document what actually ran and any failure or unavailable dependency.
4. Keep responses concise. Explain relevant changes to data flow, concurrency and limitations without repeating previously explained architecture.
5. Update README, architecture, decisions, feature status and AI log whenever actual behavior changes; do not invent test evidence or completion.
6. Show git status/diff summary and suggest a real commit message. Do not auto-commit/push or backdate commits unless the developer explicitly requests that action.

## Tests and release gates

- During implementation, run only tests relevant to the change. Avoid redundant tests and unnecessary testing abstractions.
- Run the complete regression suite once before completing a module. Do not run it after every minor change.
- Do not repeat successful verification commands unless relevant code has changed.
- Summarize test results instead of displaying lengthy logs. Investigate detailed logs only when tests fail.
- Preserve essential security, correctness and assessment coverage, including the release gates below.
- Required contract tests must interact with actual public routes; use isolated DB/fixtures. Use mocks only in appropriate unit tests and label them.
- Test auth roles, score/overs/extras, monotonic seq/rollover, transaction/restart recovery, overlap during replay, concurrent locking/settlement, rate limits, moderation and grounded answers. 50-client load test must count all expected sequences and per-client latency, not just establish connections.
- Use real AI smoke checks before claiming AI functionality; no secrets in results.
- Final deployment must work without developer, in incognito, until Jan 31. Verify costs/storage/quotas. Report limitations explicitly.

## Developer review

The developer is responsible for reviewing and understanding every line and following the assessment's actual rules. Do not fabricate commits, tests, credentials or claims of independent authorship.

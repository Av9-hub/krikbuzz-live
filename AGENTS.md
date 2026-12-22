# Codex / contributor instructions

Krikbuzz Live — AccioJob India AI Open · Round 2. This repository is a documentation-only baseline on Day 1. The goal is to build the evaluator-compatible solution, not to maximize generated code. Keep implementation and explanations concise, testable and understandable.

## Read first

Read README.md, ARCHITECTURE.md and every file in docs/. The supplied required API contracts recorded in docs/API_CONTRACT.md take precedence over suggested extensions. docs/DECISIONS.md lists pending items: don't silently treat a proposal as approved or claim implementation/testing is finished.

## First task

Before modifying application code, summarize the design, check it for inconsistencies and risks, identify finalized vs pending choices, and provide the Day 1 implementation plan. Wait for the developer's approval. After that, work on one requested module at a time. Do not implement all five days at once.

## Non-negotiable engineering rules

- Use React/Vite + TypeScript, Redux Toolkit + RTK Query, Express/Node + TypeScript, MongoDB/Mongoose, native ws; follow the planned monorepo. Zod input/config validation, JWT + bcrypt, Vitest/Supertest. Do not replace libraries or architecture without discussing trade-offs first.
- Preserve exact required REST routes, request fields and response shapes; use native /ws?matchId=demo&since=... with one JSON type=ball message per delivery, increasing integer seq. Don't substitute Socket.IO.
- Always-live demo stream; never reset seq across overs/innings/cycles, count illegal deliveries in seq but not legal-ball count.
- Persist before publishing, use transactions, uniqueness and conditional writes. Do not send broadcasts or external AI requests within retryable DB transactions.
- Serialized simulator and admin command; no overlapping ball writes. Role enforcement server-side, public signup role always fan.
- Replay every missed delivery, ordered before live balls; use replay buffer/barrier and gap/dedup client handling. The latest six balls / ten commentary entries are only UI display limits, never replay limits.
- Atomic prediction locking, unique per user/cycle/innings/over, idempotent scoring. Include extras in actual runs. Chat 5 attempts/10 s, 422 abuse, fail closed on moderation unavailable.
- AI commentary asynchronous and per-ball; fallback does not count as AI. Q&A uses stored stats, restricted read-only tools and validated/backend-formatted numbers. Treat user text and model output as untrusted.
- Don't introduce Redis, service decomposition, bonus features or additional paid dependencies before required features work and developer approves scope.
- No secrets, credentials, actual .env, token logs or personal data in Git. Never use real production credentials in fixtures. Avoid logging sensitive user text or bearer tokens. Do not purchase/subscribe or deploy publicly without developer approval.

## Working method

1. Read currently relevant repository docs and existing files. Explain planned changes and flag contradictions.
2. Implement only approved task; keep dependencies small and module boundaries clear. Prefer pure cricket functions, explicit types and server-side invariants.
3. Add/modify tests in the same change. Run relevant lint/typecheck/test commands if available. Document what actually ran and any failure or unavailable dependency.
4. Explain changed files, data flow, concurrency behavior, limitations and a concise walkthrough the developer can understand.
5. Update README, architecture, decisions, feature status and AI log whenever actual behavior changes; do not invent test evidence or completion.
6. Show git status/diff summary and suggest a real commit message. Do not auto-commit/push or backdate commits unless the developer explicitly requests that action.

## Tests and release gates

- Run existing tests before changing behavior and after changes.
- Required contract tests must interact with actual public routes; use isolated DB/fixtures. Use mocks only in appropriate unit tests and label them.
- Test auth roles, score/overs/extras, monotonic seq/rollover, transaction/restart recovery, overlap during replay, concurrent locking/settlement, rate limits, moderation and grounded answers. 50-client load test must count all expected sequences and per-client latency, not just establish connections.
- Use real AI smoke checks before claiming AI functionality; no secrets in results.
- Final deployment must work without developer, in incognito, until Jan 31. Verify costs/storage/quotas. Report limitations explicitly.

## Developer review

The developer is responsible for reviewing and understanding every line and following the assessment's actual rules. Do not fabricate commits, tests, credentials or claims of independent authorship.

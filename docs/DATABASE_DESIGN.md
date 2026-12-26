# Database design (MongoDB)

Users, authSessions, spentTokens, matches, matchCycles, balls and overs are implemented. Other collections remain planned. Transactions require a replica set. Only the engine supplies nested snapshots stored as Mongoose Mixed fields.

| Collection | Key data |
| --- | --- |
| users | _id, email, name, passwordHash, role (fan/admin), createdAt, updatedAt |
| authsessions | _id (JWT sid), userId, role at issue, unique current digest, expiresAt (TTL), absoluteExpiry |
| spenttokens | _id (consumed digest), sessionId, expiresAt (TTL at session cap) |
| matches | _id (demo), state (cycleId, seq, firstInnings, current, target), timestamps |
| matchCycles | matchId, cycleId, first and second innings including player stats, status, result, timestamps |
| balls | matchId, cycleId, seq, innings, over, batter, bowler, delivery, battingRuns, extras, totalRuns, isLegal, scoreAfter, inningsEnded, result, createdAt |
| overs | matchId, cycleId, innings, over, totalRuns, legalBalls, status (OPEN/LOCKED/SETTLED/VOID), timestamps |
| predictions | _id, userId, matchId, cycleId, innings, over, bucket (0-5/6-10/11+), points, status (PENDING/SETTLED/VOID), createdAt, settledAt |
| chatMessages | _id, matchId, cycleId, userId, name, text, createdAt |
| aiJobs | _id, deterministic jobKey, type (COMMENTARY/INNINGS_SUMMARY), matchId, cycleId, ballSeq (for commentary), innings (for summary), status (PENDING/PROCESSING/COMPLETED/FAILED), attempts, nextRetryAt, leaseUntil, expiresAt (completed only), createdAt |

Match state holds the minimal current snapshot for recovery. Cycle state retains both innings and player stats. Update duplicated snapshot/cycle fields in the same transaction; define one canonical computation in the cricket engine. Ball scoreAfter must contain enough context (cycle, innings, score, legal balls and transition metadata) to apply replay correctly across innings/rollover. Store compact player-stat deltas or authoritative stats snapshot as needed; agree DTO before coding. Avoid copying full rosters into every ball. Wides/no-balls increment seq but not legal balls. Use one-based innings (1,2) and over numbers (1..20); legal-ball display is separate.

Signup inserts the user and session in one transaction. Rotation conditionally replaces the current digest and records its predecessor in one transaction. Logout or reuse deletes the session. Expiry checks run on every authorization and renewal because MongoDB TTL cleanup is asynchronous. Retain consumed digests to detect reuse of older generations.

## Relationships

```mermaid
erDiagram
  MATCHES ||--o{ MATCH_CYCLES : contains
  MATCH_CYCLES ||--o{ BALLS : contains
  MATCH_CYCLES ||--o{ OVERS : contains
  OVERS ||--o{ PREDICTIONS : receives
  USERS ||--o{ PREDICTIONS : makes
  USERS ||--o{ CHAT_MESSAGES : posts
  MATCH_CYCLES ||--o{ CHAT_MESSAGES : scopes
  MATCH_CYCLES ||--o{ AI_JOBS : queues
```

## Indexes

| Collection | Fields in order | Constraint / query |
| --- | --- | --- |
| users | email | UNIQUE, lookup |
| matchCycles | matchId, cycleId | UNIQUE |
| balls | matchId, seq | UNIQUE; ascending replay and high-water retrieval |
| balls | matchId, cycleId, innings, over, seq | Over history |
| overs | matchId, cycleId, innings, over | UNIQUE; lock coordination |
| predictions | userId, matchId, cycleId, innings, over | UNIQUE |
| predictions | matchId, cycleId, innings, over, status | Settlement |
| predictions | matchId, cycleId, status, userId | Leaderboard aggregation |
| chatMessages | matchId, createdAt descending, _id descending | Cursor pagination |
| aiJobs | jobKey | UNIQUE; one job per logical output |
| aiJobs | status, nextRetryAt | Poll ready work |
| aiJobs | status, leaseUntil | Recover expired processing |
| aiJobs | expiresAt | TTL expireAfterSeconds=0, set only on completed jobs |

The over predictionCount is incremented transactionally to serialize submissions with lock and void writes. The _id index on matches identifies the stream. Create indexes before serving prediction/auth requests; do not rely solely on app checks. Ensure cycleId is globally unique if matchId is omitted from a compound index.

For replay: find {matchId: "demo", seq: {$gt: since}}, sort seq ascending; apply a captured upper bound for socket replay. Verify index use with explain during development.

## Persistence invariants

- Every committed delivery receives one globally increasing seq within its stream. No gaps from an aborted transaction; recover ambiguous commits before issuing another logical delivery.
- Score, over status, current seq, cycle/player stats, ball and durable commentary job commit atomically. Prediction settlement is atomic and idempotent.
- Lock N and open eligible N+1 together on the first delivery of N. In the innings-ending transaction, change any remaining OPEN over and its PENDING predictions to VOID with zero points. Exclude VOID from rankings. A started partial over settles normally.
- Prediction submit must write to the same open-over document as the simulator's lock (not read alone) and create only one record. Transaction retry revalidates lock/cycle.
- Leaderboard is a query over settled predictions in the active cycle, not a mutable score maintained separately (initially).
- Approved chats persisted prior to broadcast; rejected messages not in public chat collection.
- AI job lease expires so another worker can reclaim after crash. Persist the validated commentary on the ball before deleting/expiring completed jobs; no silent loss of failed jobs. Record attempt outcomes.

## Retention and capacity

At a delivery every 3 seconds: 28,800/day, 864,000/30 days, 1,152,000/40 days. At an illustrative 500-byte raw ball document, 40 days is ~576 MB before indexes, commentary size, other documents, overhead and compression. Measure actual BSON size and database stats on representative fixtures. Do not assume a free-tier quota is adequate.

Retain *all* ball events through assessment, plus match cycles, predictions, users and approved chat. Completed AI job docs may expire after 24h (proposal); pending/failed jobs retained for recovery and diagnosis. Limit AI retries and monitor storage; if storage exceeds budget, review hosting/storage layout rather than truncate required replay.

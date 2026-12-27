# API and WebSocket contract

[Assessment](ASSESSMENT.md)-required routes and bodies take precedence over all proposed extensions. JSON request/response, HTTP bearer token for protected REST routes. Use `demo` as public match ID. DTO examples are illustrative; fields not explicitly mandated may be extended consistently.

## Mandatory REST API

The assessment fixes the paths, listed payloads, bearer auth, admin-only simulate and 422 for abuse. The project has approved the access rules below. Unspecified response fields and status codes remain proposals unless marked implemented.

All match viewing is public, including live scores, WebSocket updates, replay, commentary, scorecards, leaderboard and chat history and updates. Guests need no token for these reads.

| Method | Path | Access | Required contract |
| --- | --- | --- | --- |
| GET | /api/health | Public | 200, exactly {"status":"ok"} when healthy |
| POST | /api/auth/signup | Public | {email,password,name} -> {token,user} |
| POST | /api/auth/login | Public | {email,password} -> {token,user} |
| GET | /api/matches | Public | List of available match streams including demo (shape proposed below) |
| GET | /api/matches/:id/balls?since=<seq> | Public | {"balls":[...]} every ball strictly after seq in ascending order |
| POST | /api/matches/:id/predictions | Fan/admin | {innings,over,bucket}; bucket must be "0-5", "6-10", or "11+" |
| GET | /api/matches/:id/leaderboard | Public | Current-cycle leaderboard |
| POST | /api/matches/:id/chat | Fan/admin | {text}; abuse 422 |
| POST | /api/matches/:id/ask | Fan/admin | {question} -> {"answer":"..."} |
| POST | /api/matches/:id/simulate | Admin only | Queue one immediate delivery through the simulator |

Protected requests use `Authorization: Bearer <token>`. Validate token signature/expiry and server-side role, reject signup role escalation, never expose passwordHash. Test both unauthenticated and fan access to admin route.

### Session extensions

Signup and login retain the required request fields, JSON response and status codes. Both also set the __Host-krikbuzz cookie (Path=/, HttpOnly, Secure, SameSite=Strict). Only the 15-minute access JWT appears in JSON. The refresh cookie alone never authorizes a match action.

- POST /api/auth/refresh rotates the cookie and returns 200 with the same {token,user} shape. Invalid, expired or replayed credentials return 401. A competing write that loses rotation returns 409 without changing the cookie.
- POST /api/auth/logout revokes the cookie's session and expires the cookie. Returns 204 even if already signed out.
- Both extensions require the exact configured Origin and X-CSRF: 1. No body required. Wrong origins return 403 on all auth routes. Signup and login still accept originless JSON API clients.
- Per process and IP, signup and login share 20 attempts per fixed minute. Refresh and logout each allow 60 per minute. Excess attempts return 429 with Retry-After. Restart resets counters. A reverse proxy may group users under one IP. Verify proxy trust and limits before deployment.

### Signup/login

```json
{"token":"<jwt>","user":{"id":"user-id","name":"Test Fan","email":"fan@example.com","role":"fan"}}
```

Implemented locally. Signup returns 201 and login returns 200. Signup ignores supplied roles and always creates a fan. Email is trimmed and lowercased. Names are trimmed to 1–80 characters. Signup passwords require at least 8 characters, with a 72 UTF-8 byte maximum on both routes. Errors use 400 for invalid bodies, 409 for duplicate email and 401 for invalid credentials. Bearer middleware rejects invalid or expired tokens with 401 and insufficient roles with 403.

### Module 5 HTTP behavior

The public match list returns {matches:[...]} with id, numeric cycleId, lastSeq, innings, status, target and score. Replay defaults to since=0, rejects invalid or duplicate cursors with 400 and returns 404 for unknown matches. Each delivery includes the engine outcome, scoreAfter and inningsEnded, plus the result on match completion. Admin simulate returns 200 with {ball:...} after commit, 401 without valid authentication, 403 for a fan and 404 for an unknown match with valid admin access. WebSocket ball delivery and replay completion are implemented locally.

### Get matches / snapshot

Example list response: `{"matches":[{"id":"demo","cycleId":1,"lastSeq":105,"innings":1,"status":"LIVE","score":{"runs":68,"wickets":2,"legalBalls":42}}]}`. UI bootstrap may use supporting snapshot endpoint, returning consistent score, roster/stats, prediction window, recent balls and cursor from the same committed state.

### Replay

`GET /api/matches/demo/balls?since=105`

```json
{
  "balls": [
    {
      "matchId": "demo",
      "cycleId": 1,
      "seq": 106,
      "innings": 1,
      "over": 8,
      "totalRuns": 4,
      "isLegal": true,
      "scoreAfter": {"runs":72,"wickets":2,"legalBalls":43}
    }
  ]
}
```

Integer since >= 0, exclusive lower bound. Omitted since defaults to 0. Snapshot the committed high-water mark at request start. Return every matching ball; don't impose a UI history limit. Use bounded database batches/streaming of the required JSON envelope if needed for large histories. Unknown match -> 404; invalid cursor -> 400. If none, return {"balls":[]}.

### Predictions

```json
{"innings":1,"over":9,"bucket":"6-10"}
```

One-based innings and over (T20). Accept N+1 throughout over N and until the first delivery of N+1, including a wide or no-ball. Open over 1 at innings initialization. Void predictions for any over that never starts, awarding no points. Backend binds current cycle, and validates that the requested next over is OPEN in the authoritative state. Optional cycleId is accepted to reject a stale UI at rollover; never require it for contractual tests. 201 returns {prediction: {matchId,cycleId,innings,over,bucket}} and 409 if duplicate/locked/stale cycle. The implemented public leaderboard includes cycleId, lastSeq and open (null or {cycleId,innings,over}) alongside `{"leaderboard":[{"userId":"...","name":"Fan","points":10,"rank":1}]}` sorted by points desc, stable tie ordering. Equal points share rank with user ID ascending.

### Chat / Ask

```json
{"text":"Great batting!"}
```
Implemented POST /api/matches/:id/chat accepts only {text}. Trimmed single-line text must contain visible content and fit 280 UTF-16 units. Invalid input returns 400. A saved message returns 201 with {message:{id,name,text,createdAt}}. Abuse returns 422, a sixth valid attempt in ten seconds returns 429 and moderation failure returns 503.

Public GET /api/matches/:id/chat?limit=20&before=<nextCursor> returns {messages,nextCursor} newest first across match cycles. Omit before on the first page. Limit is 1 to 50, default 20. Pass the last returned cursor unchanged until nextCursor is null. The chat event carries no seq.

```json
{"question":"Who is the top scorer?"}
```
Required success/refusal shape: `{"answer":"This information is not available in the current match data."}`. Use verified data for supported questions.

## WebSocket

`/ws?matchId=demo&since=105` on the backend; use wss in production. Public read-only match subscription, so evaluator clients and guests can follow without login. No client chat/prediction mutation through WebSocket; REST bearer auth for commands.

Both query parameters are required exactly once. The only active match is `demo`. Use a non-negative safe integer for `since`. Malformed subscriptions and unknown matches return HTTP 400 before upgrade. A cursor beyond the committed sequence or a client data message closes the socket with 1008. Start with `since=0` for full history or pass the last applied sequence. A gap or failed replay closes with 1011. Reconnect without advancing the cursor.

Each replayed and live delivery is one JSON message (not a batch wrapper), with exact mandatory `type: "ball"` and increasing integer `seq`.

```json
{
  "type": "ball",
  "matchId": "demo",
  "cycleId": 1,
  "seq": 106,
  "innings": 1,
  "over": 8,
  "totalRuns": 4,
  "isLegal": true,
  "scoreAfter": {"runs":72,"wickets":2,"legalBalls":43}
}
```

The example is abbreviated. The full event is the shared BallEvent, containing MatchBall fields and the ball discriminator. A separate `{"type":"replay_complete","matchId":"demo","lastSeq":106}` follows historical and buffered balls, even when there is no backlog. It never consumes a sequence. Distinguish delivery innings from state after innings/cycle transition.

Other proposed event contracts:

| type | Suggested data |
| --- | --- |
| commentary | matchId, cycleId, ballSeq (or seq reference), commentary |
| chat | Implemented. matchId, cycleId, message (id, name, text, createdAt) |
| leaderboard | Implemented refresh marker with matchId and cycleId after over start or settlement. Refetch on replay_complete too. |
| prediction_locked | matchId, cycleId, innings, over |
| innings_summary | matchId, cycleId, innings, highlights |
| match_completed | matchId, cycleId, result |
| match_started | matchId, cycleId, initial snapshot |

Non-ball events do not consume ball seq or advance the ball cursor. Client must reconcile non-ball state on reconnect. A replay_complete marker signals completion; ensure it is not emitted before buffered balls have been drained and transition to live is ordered.

## Supporting endpoints (proposed, implement as needed)

- GET /api/auth/me — authenticated identity.
- GET /api/matches/:id — consistent current snapshot including lastSeq, recent balls, stats and prediction window.
- GET /api/matches/:id/chat — implemented paginated chat history.
- GET /api/matches/:id/predictions/me — authenticated user's predictions.
- GET /api/matches/:id/history — paginated older balls (separate from complete required replay endpoint).

## Errors

Use stable `{"code":"PREDICTION_LOCKED","message":"This over has already started."}` shape; never expose a stack trace. 400 invalid input, 401 unauthenticated, 403 forbidden, 404 unknown match, 409 conflict, 422 abusive chat, 429 rate limited, 500 unexpected error, 503 temporary dependency outage.

## Module 9 contracts

POST /api/matches/:id/ask accepts only a trimmed question of 1 to 250 UTF-16 units. Fan or admin bearer required. Five validated attempts per rolling ten seconds per user, independently of chat. Invalid body 400, unauthorized 401, unknown match 404, rate limit 429. Both success and refusal return 200 with only the answer string field.

Public GET /api/matches/:id/commentary returns up to ten entries newest first. Pass ?before=<ballSeq> for earlier entries. Each contains cycleId, ballSeq and commentary {source, text}. The source is "fallback" or "ai". New balls and replay include commentary. A completed AI update has type "commentary", matchId and those entry fields. It never advances seq. Clients refresh after replay.

## Scorecard rates

The scorecard extension includes numeric strikeRate on batters and economy on bowlers. Each is null when its denominator is zero. Presentation rounds to two decimals.

## Private prediction extension

GET /api/matches/:id/predictions/recent requires fan or admin authentication and returns { predictions } with up to three of the caller's picks, newest match, innings and over first. Each includes cycleId, innings, over, bucket, status and points. Only SETTLED points are displayed. Both private reads use private, no-store caching.

Authenticated GET /api/matches/:id/predictions/me?cycleId=1&innings=1&over=2 returns { prediction } for that window, or { "prediction": null } if absent. The server takes the owner from the authenticated session. The response includes only cycleId, innings, over, bucket and status on a match. The required POST and public leaderboard are unchanged.

## AI tools (implemented)

Allowlist names: get_match_score, get_top_scorer, get_batter_stats, get_bowler_stats, get_over_stats, get_match_result, get_recent_balls, get_innings, get_chase. Tools are read-only, validated, scoped to real persisted simulated data. The supplied brief gives exact public route names but does not enumerate AI tool names beyond a general instruction to preserve required names. Verify the assessment portal for any additional mandated names before changes.

## Contract test priority

Test literal route paths, required request fields, auth permissions, required response keys, every missed seq, 50 socket clients, monotonic seq across cycle rollover, prediction concurrency, 422 abuse and no broadcast, 429 rate limit, data-grounded Ask. Do not change required shapes to accommodate frontend shortcuts.

### Module 10 extension

Public GET /api/matches/:id/scorecard returns MatchCard (shared/src/matches.ts) with lastSeq, cycleId, current innings, opponent, first innings when complete and chase target. Unknown match returns 404.

Ask clarifications use the same HTTP 200 answer string as other successful requests. Send a complete new question to clarify. The statistics plan and Cloudflare output remain internal.

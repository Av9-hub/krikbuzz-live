# Feasibility review · 23 December 2026

## Decision

₹0 each for frontend, backend, database and every other infrastructure component. No AWS services, paid plans, purchases or automatic billing. AI must remain free unless explicitly approved later. Cloudflare Workers Free was used for bounded synthetic verification only. The [published free allocation](https://developers.cloudflare.com/workers-ai/platform/pricing/) is 10,000 neurons daily shared by all AI features. Both activation settings remain off pending approval. No reviewed combination has verified unattended operation through 31 January 2027.

## Provider comparison

| Candidate | Always-on, WebSockets and simulation | Persistence and transactions | Limits, duration and billing |
| --- | --- | --- | --- |
| [Cloudflare Pages Free](https://developers.cloudflare.com/pages/platform/limits/) | Static Vite build only. Connect directly to a separate WSS backend. | No database in static hosting. | 500 builds/month, 20,000 files, 25 MiB per asset. [No card required](https://www.cloudflare.com/products/pages/). Avoid Functions and paid add-ons. No fixed trial expiry identified. |
| [Render Free](https://render.com/docs/free) | [Native ws supported](https://render.com/docs/websocket), but 15 minutes without inbound traffic stops simulation. Reject even if 50 sockets work while awake. | Ephemeral filesystem. Needs external DB. | 750 hours/month shared. January needs 744 hours. Exhaustion can suspend service, bandwidth overages can bill if a payment method exists. |
| [Oracle Cloud Always Free A1](https://docs.oracle.com/en-us/iaas/Content/FreeTier/freetier_topic-Always_Free_Resources.htm) | VM could run Node, native ws and a continuous timer without inbound traffic. Test 50 sockets and TLS. | 200 GB combined boot and block volumes. Candidate for self-managed MongoDB replica set. | 1,500 OCPU-hours and 9,000 GB-hours/month. 2 OCPUs and 12 GB for 744 h use 1,488 and 8,928 respectively. Capacity may be unavailable. Seven days of low CPU, network and memory can trigger reclamation. [No SLA, card verification, unlimited Always Free duration](https://www.oracle.com/cloud/free/faq/). Never upgrade or rely on trial credits. |
| [MongoDB Atlas Free](https://www.mongodb.com/docs/atlas/reference/free-shared-limitations/) on a non-AWS region only | Database only. Backend fans out from one shared connection pool. | Persistent replica set. Verify multi-document rollback and retry before use. | 0.5 GB uncompressed BSON plus indexes combined, 100 operations/s, 10 GB each way per rolling seven days. Pauses after 30 days inactive. Stay on Free only. Reject at projected size. |

At 28,800 balls/day over 40 days, even 500 bytes per ball needs 576 MB before other records and indexes. Keep all history. At 1 KB per delivery to 50 continuously connected fans, allow 57.6 GB outbound over 40 days before replay, chat and protocol overhead. A simultaneous full replay at that size adds another 57.6 GB. Check transfer quotas and suspension behavior before deployment.

## Options to discuss

- Oracle is conditional on free capacity, acceptance of card verification and reclamation risk. Separate persistent data volumes from boot storage. Follow [MongoDB production transaction requirements](https://www.mongodb.com/docs/manual/core/transactions-production-consideration/) for a multi-node replica set. Validate ARM support, memory, disk usage and restore. Members sharing one VM still share one failure point.
- Alternatively, seek an institution-provided non-AWS server with existing storage, free public TLS, permission to host and unattended operation through January. None confirmed.
- Before selection verify zero billing exposure, region, DNS, TLS renewal, backups, restart recovery and no-viewer cadence. Test every seq and per-client latency under one second on 50 deployed sockets, including reconnect overlap. No live performance evidence yet.

## Module 9 commentary budget

The Module 9.1 finite check used [Granite 4.0 H Micro](https://developers.cloudflare.com/workers-ai/models/granite-4.0-h-micro/) and provider-reported usage.neurons. The prior moderation model cost 4.5994 neurons per message and missed every unsafe test. Granite averaged 0.1561 per completed moderation call. Ask averaged 0.1603 per routed question.

| Traffic per day | Projected neurons |
| --- | ---: |
| 28,800 deliveries in 7,200 successful four-ball batches | 4,200 |
| Same commentary with one extra billed request per eight batches | 4,725 |
| 1,000 moderation calls | 156 |
| 1,000 routed questions | 160 |
| Combined with the retry allowance | 5,041 |
| Remaining under 10,000 | 4,959 |

The estimate prices each timeout like an average completed request because Cloudflare returned no usage for timed-out requests. The 32-ball smoke sample includes one such timeout. It excludes pending backlog, admin deliveries and partial batches. Allow about nine seconds to fill each batch at normal cadence, plus polling and generation. Real traffic, retry rates and long-run quota consumption remain unverified. Check pending jobs and the Workers dashboard before any activation.

## Module 11 revised capacity estimate

Local multi-part Ask measurement on 27 December 2026 averaged 0.3822 neurons per question across six calls. Budget roughly 382 neurons per 1,000 similar calls, replacing the earlier Ask estimate. This small sample cannot guarantee daily usage.

At 2.7 seconds plan for 32,000 balls/day. In the approved five-minute test at the prior cadence, 24 successful four-ball responses used approximately 13.5922 neurons after subtracting moderation and Ask from 14.2228 total. This projects to 4,531 neurons/day for commentary alone. Adding 12.5% billed retries, 1,000 chats and 1,000 routed questions at the Module 9.1 average gives about 5,413 neurons/day. Using the slightly higher Module 9.1 commentary average gives about 5,566. Neither estimate includes historical backlog, partial batches, admin commands or unrelated account usage. Check the dashboard before continuous activation. Exhaustion can stop AI and chat posting.

At 32,000 deliveries/day for 35 days even 500 bytes per ball totals 560 MB before indexes, AI jobs and other collections. Atlas Free is too small. Oracle Always Free remains conditional on capacity, reclamation risk, compatible MongoDB hardware and verified persistent storage. No provider selected.

# ADR-0067 · Resolution evidence, Worker inventory and delivery diagnostics

Status — Accepted for P1 implementation. Release and live acceptance are separate.

## Observation lifetime

The v1 evaluator joined attempts to mutable task status and selected the UTC day from updated_at.
Expiry changes both. Hard deletion also removes the attempts before a daily cell seals. The v1
taxonomy groups an upstream rejection with a network timeout. Historical rates are incomplete.

Migration 0023 captures a projection in the transaction that first transitions a queued, detecting
or resolving task to success or failure. The attempt and candidate inserts must precede this
transition. Each terminal transition generates a fresh random grouping key, unrelated to the task
ID. No submitted URL, user, ticket, task ID, media URL, payload or credential is copied.
Only the committed provider gets success credit. Failed attempts and retries retain ordering,
the aggregate collapses repeats, and terminal time determines the UTC day across midnight.
No-attempt tasks remain in the task diagnostics and contribute no artificial Provider sample.

The projection expires after 35 days and participates in bounded cleanup. Task and media TTLs
are unchanged. In a populated installation the first full UTC day following migration starts v2.
Keep the incomplete cutover day out of automatic evaluation. Existing summaries and sealed
history remain untouched. Fresh databases can exercise historical fixtures. The new aggregator
and taxonomy are both version 2. Provider unavailability has its own count. Incompatible windows
take the existing missing-evidence path. Do not convert old qualifications automatically.

## Worker inventory

For the single public NL Worker, publish only parsed manifests to a Redis key scoped by
deployment and region every 20 seconds. Expire after 60 seconds even if Redis is unavailable.
Admin reads use this inventory, including the actual artifact capabilities. Missing, malformed
or stale snapshots mark routing health degraded and suppress claims of enabled providers.
The snapshot cannot grant traffic, authorize probes or modify the independent policy write path.
A multi-Worker fleet will need per-instance aggregation before heterogeneous rollouts.

## Ticket and media handling

Check host policy, provider and delivery mode before committing a ticket. Keep the one-use
redemption transaction and generic public refusals. Internal reasons distinguish missing or
expired candidates, rejected policy, replay, expiration and unknown tokens. No submitted URL,
token or identifier is added to diagnostic messages. After an issue conflict the affected
format offers explicit fresh resolution. Other formats and valid results remain available.

Instagram remains single-attempt. Only a top-level list with no usable direct MP4 may fall
back to nested direct video in the same response. A host validation error cannot trigger
another route inside this adapter. YouTube artifacts must also pass the bounded local MP4,
video and audio check already used for Streamable. Dailymotion keeps its existing path.

## Publication

Catalog stability is a hard limit on published platform SEO flags. Both live and older snapshots
must respect it for robots metadata, alternates, JSON-LD and sitemap membership. Generate the
sitemap from the runtime snapshot. The seed directory is valid only when that snapshot contains it.
Move code-owned integrations below successful page lookup. Keep analytics, publisher verification
on the homepage and ads.txt independent of actual ad loading. No current page is approved for
ad script loading. Adding a page requires a reviewed allowlist entry.

## Rollout and rollback

Migrate before running the new evaluator. Verify the Worker publication, Admin snapshot,
nightly cutover and first sealed v2 window independently. When carrying forward a published
Beta revision, preview and publication both suppress its obsolete index and sitemap flags.
Keep prior revisions intact and continue blocking affirmative flags on new drafts and ready pages.
On rollback keep the additive SQL objects and retain v2 history. Pause the old evidence writer
before rollback to avoid publishing v1 rows over the v2 date range. If the trigger itself is
faulty, remove only the trigger in a reviewed migration and mark the resulting gap incomplete.
Never infer downloads from successful issuance or replay user input to restore lost history.

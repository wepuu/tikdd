# New server reliability checks

Migration is deferred. [Release #184](release-184-nl.md) ran on the existing NL
host. For a future migration follow the
[release runbook](production-deployment.md) and [ADR-0072](architecture/adr/0072-platform-availability.md).
Record exact build, deployment, region, observed Worker inventory, policy revision
and sanitized outcomes for each phase. Qualify the new egress independently.

## P0 — deployment and admission

1. Verify fresh database, configuration and release backups and isolated restore.
   Use CI-published SHA and digest pins. Reapply normal preflight thresholds without
   carrying forward historical OOM exceptions. Check clock sync and memory limits.
2. Run migration 0025 with the standard roles present. Verify API upsert and Admin
   read permissions. Keep old images available for rollback. The table is additive.
3. Verify API and Worker share deployment ID, region and Redis. Match new egress
   to explicitly approved manifests and rollout rules. Never reuse an NL label
   to qualify a different region. Check read-only status before admitting traffic.
4. Test planned, manually paused and all-circuits-open links. Expect no new job
   or quota use. Check localized hints, available suggestions and one platform-only
   observation per form. Inspect UTC today, 7-day and 30-day totals. Verify malformed
   payload, foreign origin and URL-bearing fields cannot create observations.
   Expire the test snapshot and check normal guarded routing still applies.

## P1 — YouTube and recovery

- Check ROUTE_MAX_ATTEMPTS permits a second candidate. Exercise primary success,
  rate limiting, terminal denial, queue expiry, insufficient time and cancellation
  using fixtures first. Confirm the original deadline survives switching and that
  elapsed time to result or timeout stays within 120 seconds in an active browser.
- Qualify the isolated route with two distinct approved public clips before rollout.
  Check the configured single preparation slot, 720p ceiling, 300 MiB per file,
  1 GiB aggregate and 15 minute expiry. Verify normal routing and controlled fallback
  separately. Inspect the attempt ledger, browser filename, actual bytes, audio and
  video tracks, single-use ticket replay refusal and eventual cleanup.
- Keep DOWNLOAD_PROBE_YOUTUBE_BACKUP unset until the route and canonical YouTube
  sample in DOWNLOAD_PROBE_SAMPLES have been reviewed. Enable with true only on
  the approved Worker. Check busy queues skip work, five-minute ticks, daily idle
  and 30-minute recovery reservations. Verify manual pause survives a recovery cycle.
- Compare Admin public resolution counts, fallback outcomes, timeouts and attempt
  P50/P95 with the ledger. Compare transport and user feedback separately. Smoke
  test TikTok, Instagram, Facebook and X. Monitor resources and user errors for
  ten minutes. On regression disable the affected rule and backup probe first,
  revert Worker configuration and restore the previous pinned release if needed.
  Keep Admin running, calibration off and existing SEO and advertising policy unchanged.

## Independent OK.ru gate

Run python -B -m unittest scripts/test_okru_qualification.py offline first.
On the new host use a disposable, resource-limited container without credentials
or host mounts, with restricted public egress and yt-dlp 2026.12.12. Invoke
python -B scripts/okru-qualification.py --reviewed-samples-stdin with exactly two
distinct authorized public canonical OK.ru video page links on separate stdin lines.
Do not retain inputs or upstream responses. Stop on first failure.

A 206 response and MP4 signature only establish prefix access. If either sample
fails, keep OK.ru closed and proceed independently with other platforms. Even if
both pass, require a separate bounded delivery implementation, explicit host policy,
track checks, ticket and browser tests before enabling a route or publishing a page.

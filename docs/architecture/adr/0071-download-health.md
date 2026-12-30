# ADR-0071 Download outcomes and low-traffic probes

Extends ADR-0006 and supersedes the natural-probe-only decision in ADR-0043
for explicitly configured NL routes. No provider priorities or grants change.

## Evidence

Migration 0024 records a public redemption under SHA-256 digests of random
ticket and task identifiers. Store only route, timing and categorical outcomes.
No URL, user, filename, IP address, credential or media is retained. The
bounded cleanup job removes rows older than 48 hours. Admin displays 24 hours.

Delivery distinguishes a completed server response from an aborted socket.
For server downloads keep the final chunk pending until length validation,
audit persistence and source cleanup finish. Otherwise the reverse proxy
can consume Content-Length and close before the application finishes its response.
The Web app can report validated browser bytes and ask whether the file was
saved. A direct cross-origin redirect has no automatic completion signal.
The endpoint accepts only the Web origin, a ticket id and an enumerated result.
The first report per category wins within ten minutes of redemption. Unknown
or expired receipts produce the same empty response. These voluntary answers
can be biased or forged. Only server observations affect circuit decisions.
Admin reports the fraction of affirmative answers among responses. Show
unknown transfers separately. Two failures at 50% or higher in either
observed category trigger a critical Admin alert. A failed probe warns.

## Recovery

The existing rolling circuit aggregates the latest attempt per distinct task
and route. An observed Delivery 5xx replaces the corresponding success.
Network reports, missing responses and cancellations cannot open a circuit.
An open circuit excludes the provider and normal bounded fallback applies.

DOWNLOAD_PROBE_SAMPLES is an optional JSON array of up to four canonical
public URLs, one per supported platform. Configure only approved samples.
The NL Worker checks every five minutes, selects recovery before idle checks
and makes at most one attempt with a 25 second signal. Redis NX reservations
limit idle checks to once per route per day and recovery checks to once per
route per 30 minutes. Rollout, concurrency and half-open leases still apply.
Only TikCD, NoAdsDL, FDown and the isolated X extractor are mapped. No
provider fallback or delivery ticket is created by a synthetic request.
The check tests resolution, including artifact preparation where applicable.
It cannot confirm a cross-origin browser save. Probes are excluded from user
download counts and recorded separately. A newly observed successful probe
can close a half-open route under the low-traffic policy.

## Rollback

Unset DOWNLOAD_PROBE_SAMPLES and apply Worker-only config to stop active
checks. Keep Admin running and calibration off. Roll back application images
and configuration together if needed. Migration 0024 is additive.

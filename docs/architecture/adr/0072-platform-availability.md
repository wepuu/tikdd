# ADR-0072 — Platform availability, anonymous demand and bounded YouTube fallback

Accepted for local implementation. Production activation awaits migration.

## Decision

Keep the SEO catalog independent of runtime eligibility. The production Worker projects
its router ranking into six public states by deployment and region every 20 seconds.
The 60-second Redis snapshot contains only platform IDs and states. Preview does not
take leases, make provider calls or authorize requests. A healthy subset can still
serve users. Missing inventory, indeterminate rollout and pending half-open trials
allow normal admission checks. Worker rollout, circuit and concurrency checks always
apply. A snapshot may lag recovery until the next refresh.

Web and API block planned, paused and temporarily unavailable platforms before creating
new jobs. Count blocked interest separately in platform_demand_daily using UTC day,
platform and reason. The client sends only a platform slug after a short delay, once
per platform per mounted form. The API validates origin, rechecks state and caps writes
at 60 per minute per region and platform. Counts are approximate interest events.
No URL, user identifier, task or download receipt belongs in this table.

YouTube jobs carry an absolute UTC deadline from API admission. Queue time consumes
the 120-second budget. Reserve five seconds for persistence and polling. Continue
sequential routing and use the remaining budget for the isolated artifact, skipping
preparation below 30 seconds. Web enforces its own 120-second submission deadline.
Fallback progress is ephemeral. Only real public resolution attempts contribute to
Admin resolution timing. Keep browser and transport outcomes distinct per ADR-0071.

## Consequences

Clock synchronization matters. Old jobs without a deadline use a bounded Worker
window. Operators must keep Worker replicas consistent within a deployment and region.
An optional backup probe uses the reviewed YouTube sample, separate reservations,
existing policy and idle capacity. It cannot undo manual denial. An OK.ru prefix
check cannot qualify a route for public delivery.

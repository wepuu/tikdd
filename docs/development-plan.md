# TikDD development roadmap

- Rebaseline source: [`docs/project/current-state-audit.md`](project/current-state-audit.md)
- Repository checkpoint: `main@4fde039c35a000e7ff0d8592f45507a5cdfed50f` (Work Item 115 deployed)
- Roadmap revision date: 2026-09-28

This roadmap starts from the audited repository state, not from historical completion labels. TikDD
already has the core Provider, routing, health, rollout, Delivery, Admin, CMS, locale, and technical
SEO architecture. Future work extends or productizes those systems. It does not recreate them.

The public X and Instagram Betas are live through SSSTwitter, SaveFromIns, and Delivery. Work Item
26 is closed after a successful post-CI re-test on the supplied public Reel: GitHub-built images,
the full-allocation Instagram rule (revision 13), a non-zero MP4 transfer, and a clean 15-minute
watch are recorded in its closeout. Work Item 22 completed the earlier Instagram qualification with
two real browser downloads and a clean 15-minute watch. Work Item 22.1 shipped reviewed result
thumbnails with the existing platform-icon fallback from `main@c3fbd217` on 2026-09-08. ADR-0020
replaces elapsed calibration and evidence prerequisites with a lightweight release loop: PR CI,
GitHub-built immutable images, backup, one real browser download, a short health watch, and fast
rollback. X and Instagram remain experimental rather than `stable`. Work Item 50 completed the
TikTok stability and sitemap promotion based on the successful natural-traffic closeout; it does not
change the X/Instagram status. Work Item 23 is merged and deployed from
`main@177775c9193f3699ddfcb96c962b9df23ca193aa`; it provides a reviewed,
bilingual Instagram landing page for content review; it is deliberately noindex and absent from
the sitemap/hreflang group until the existing eligibility gate passes. Work Item 24 and Work Item
25A are implemented, merged, and deployed in the current production lineage. Work Item 25B is
implemented and deployed as bounded bilingual GEO seed content; its reviewed Admin publication is
still a separate on-demand operation. PR #64 (`main@13a56f28`) added SaveFromIns sparse-resource
compatibility. Work Item 27 is merged and deployed. Work Item 28 is merged and deployed from
`main@bdf6543a`; it preserves client-direct media delivery while bounding SaveFromIns retries and
adding a safe browser filename hint without starting Admin or calibration. Work Item 29 retains
SaveFromIns as the usable Instagram Beta and pauses paid replacement research. The private Admin
Beta operations view and its UI closeout are merged in Work Item 31. Work Item 32 completed the approved
on-demand NL preview: the owner logged in through `admin.tikdd.cc`, inspected the read-only Beta view,
and Admin was stopped afterward. Admin remains an on-demand, stopped production profile. Work Item 33
addresses the release-script executable bit and stage-gate false positives found during that preview.

The Work Item 93 image is deployed from the exact GitHub SHA. The unique SaveFromIns/Instagram/NL
rollout is enabled at revision 23 with full allocation and all three runtime gates true. The
post-deploy owner-supplied Reel completed one SaveFromIns attempt, one Delivery redirect, and a
non-zero `206 video/mp4` transfer from the reviewed Instagram CDN family. The owner subsequently
completed multiple manual Instagram downloads successfully. SaveFromIns remains an experimental,
single-attempt Beta route; no stable promotion or new Provider traffic is implied by these checks.

The current production YouTube route is NoAdsDL at full allocation with its three gates enabled.
Work Items 113–115 established the bounded asynchronous budget, reviewed combined MP4 preparation,
ordinary-video thumbnails, and the observed Shorts thumbnail query shape. The owner completed
ordinary-video and Shorts browser checks on the exact WI115 release. YouTube remains experimental
and is not promoted to stable; SnapYT remains a disabled secondary candidate. Work Item 116 is the
productization step for localized public YouTube pages, route-qualified SEO, sitemap membership,
and Admin support-truth alignment.

## Baseline classification

### Completed engineering baseline

- Decoupled Web, API, Worker, Delivery, Canary, evaluator, cleanup, Admin API, and Admin services.
- Dynamic platform slugs with explicit Host recognition and spoofed-Host rejection.
- Runtime-validated Provider manifests with per-platform priority, delivery modes, evidence state,
  and region eligibility.
- Sequential bounded fallback, typed error decisions, sanitized attempts, health aggregation,
  circuits, restrictive guards, rollout controls, and deterministic first-choice traffic shares.
- Two delivery-verified X adapters and redirect Delivery policies.
- Password-authenticated owner Admin with route management, platform presentation, structured
  content, locales, immutable publication snapshots, and technical SEO eligibility.
- Work Item 13 generic capability-evidence and traffic-distribution baseline merged at `416c0f1`.

### Current production baseline

- X Public Beta is live from GitHub-built immutable images.
- The SaveFromIns/Instagram/NL rule is revision 13, enabled at full allocation after the
  2026-09-09 closeout; its three runtime gates are true and the pilot guard is false.
- The exact SSSTwitter/X/NL rollout rule is enabled at full allocation with circuit monitoring and
  an emergency deny path.
- Historical Work Item 22 qualification proved real X and Instagram resolve, delivery-ticket, and
  non-zero browser transfers. The PR #64 smoke and the first Work Item 26 attempt are retained as
  failure history; they do not describe the current rollout state.
- The Work Item 22.1 release returned a reviewed Instagram thumbnail as `200 image/jpeg` with a
  non-zero 48,905-byte body and no redirect; all six core containers remained healthy with zero
  restarts during the 15-minute observation.
- The Work Item 23 release returned HTTP 200 for both localized Instagram Beta routes, retained
  `noindex`, and passed one real X download, one real Instagram download, and a 15-minute
  post-deploy watch with zero core-container restarts and zero observed API/Delivery 5xx.
- `config/x-pilot-evidence.json` remains truthfully `pending`; it is optional diagnostic evidence.
- Admin remains available for the owner workflow; calibration remains intentionally stopped. Provider
  gates and rollout rules remain platform-specific and are changed only through an authorized release.

### Work Item 26 current status

Work Item 26 is complete. The fail-closed Worker guard remains in place, while the exact
SaveFromIns/Instagram/NL rule is enabled at revision 13 and full allocation after an explicit
authorization. The closeout records a `video/mp4` response with 4,476,966 non-zero bytes and a
15-minute healthy observation. The earlier candidate-lifecycle and timeout failures remain useful
diagnostics, not release blockers.

### Work Item 27 current status

Work Item 27 adds only lightweight operability: provider-neutral retry/unavailable/expired copy in
Web and a read-only `pnpm beta:report` aggregate over public X/Instagram tasks, attempts, and
delivery outcomes. It creates no migration, endpoint, telemetry stream, or always-on service. Admin,
calibration, and other Providers remain off. The next release still follows the fixed loop of
targeted tests, PR CI, GitHub images, backup, deployment, one real download, short observation, and
fast rollback. It is merged and deployed from `main@e462914`.

### Work Item 28 current status

Implementation and production proof are complete on `main@bdf6543a0e3c7fced09dc7b309616251d5f111f1`.
The one-use Delivery redirect keeps media bytes between the reviewed Provider CDN and the user's
browser. The filename hint is best effort because a cross-origin CDN may choose the final name.
SaveFromIns/Instagram remains bounded to two queue attempts; only network, timeout, and 5xx failures
may consume the second attempt. Internal diagnostics remain sanitized and no database migration or
public endpoint was added. The six core containers were healthy with zero restarts during the
15-minute post-deploy watch, and one real X plus one real Instagram browser download returned
non-zero media. Admin, calibration, X behavior, and other Providers remain unchanged.

### Work Item 29 current status

SaveFromIns remains the owner-approved, usable Instagram Beta Provider. The seven-day read-only
report (15/29 Provider attempts, 51.72%; 37/41 Delivery outcomes, 90.24%) is retained as an
operational signal, not an automatic release blocker. Paid replacement candidates are paused. Future
free candidates supplied by the owner will be screened one at a time under the existing public-only,
no-cookie, no-challenge-bypass and redirect-only rules. See the [Work Item 29 record](work-item-29-instagram-provider-replacement-feasibility.md).

### Work Item 30 current status

Work Item 30 is merged in the current main lineage: it adds a sanitized, authenticated Admin Beta health view
backed by the existing read-only persistence aggregation. It shows bounded X/Instagram task,
Provider-attempt, and Delivery summaries for 24-hour and 7-day windows without adding a migration,
public endpoint, Provider capability, or traffic control. See the [Work Item 30 record](work-item-30-admin-beta-operations.md).

### Work Item 31 current status

Work Item 31 closes the Admin UI pass for the Beta view and is merged by PR #69 in
`main@3eedddb8`. `Beta 健康` now sits inside the existing 运行 navigation, the panel uses
consistent operator-facing Chinese copy, and malformed legacy aggregate fields fail safe instead
of crashing RouteInspector. Desktop and 390px mobile layouts were reviewed against the existing
design tokens, and CI passed. Admin remains stopped in production. See the [Work Item 31 record](work-item-31-admin-beta-preview.md).

### Work Item 32 current status

Work Item 32 is complete after the approved owner-only preview on 2026-09-10. The GitHub-built Admin
image `ghcr.io/wepuu/tikdd-release-admin@sha256:4da7f14f51f0cad6a8ca9696d894b36ce4ed59c7ad969fd36540a7821d682629`
started alongside the Admin API; `https://admin.tikdd.cc/login` returned 200 with no-store/noindex
security headers, the `solo` account authenticated, and the read-only Beta health view rendered.
Admin API remained loopback-only (`127.0.0.1:3301` publication for the shared UI namespace; internal
4100 was not published). After the preview, both Admin containers were stopped and the public route
returned 404; the six core containers remained healthy and X/Instagram rollout state was unchanged.

The first `admin-start` command exposed a stage-gate contract mismatch (the host gate still expected
Admin 404 while on demand) and the stop check exposed that stopped Admin health state must be ignored.
These are recorded for Work Item 33 and are not Provider or application failures.

### Work Item 33 current status

Work Item 33 is merged and deployed from `main@8218b56881f847e6b3abd9acbd846bbc5dc55e6b`. The
production release script is executable, passes an explicit Admin expected-status contract to the
host gate, and cleans up the Admin pair when startup or the on-demand gate fails. The release used
GitHub-built immutable images, an encrypted PostgreSQL backup, a host-gate hash update, and a clean
15-minute health observation; Admin was stopped again after the approved preview. See the [Work Item
33 record](work-item-33-admin-lifecycle-gate-fix.md).

### Work Item 34 current status

Work Item 34 is merged in `main@4256ca5f6358e8825d9dd6fec611287dce9935a9` and deployed with the
current production lineage. This is a read-only Admin
operability slice: the Beta view adds a 1-hour window, per-platform latest activity timestamps, and
a cadence signal derived only from persisted aggregates. The signal distinguishes normal, observe,
cooldown-suggested, insufficient-data, and no-recent-event states; it never claims an exact upstream
cooldown and never sends a Provider request. SaveFromIns diagnostics now classify raw abort/timeout
errors as `provider_timeout` while preserving the existing Router retry policy. No migration,
rollout, gate, Provider capability, or production profile change is included. See the [Work Item 34
record](work-item-34-admin-provider-cadence.md).

### Work Item 35 current status

Work Item 35 is merged in `main@4256ca5f6358e8825d9dd6fec611287dce9935a9` and deployed as a follow-up to the
read-only cadence view. Admin now has an explicit server-enforced write scope: `readonly` (the
default, including when production configuration omits the setting), `content-draft` (locale/page/
shared-content drafts only), and `full` (the existing route, platform, qualification, publication,
and recovery commands). The Admin UI mirrors the scope, keeps safe content proofing available in
`content-draft`, and disables publication/retry/rollback until `full` is explicitly selected. This
slice adds no migration, Provider request, rollout/gate change, or production profile start. See the
[Work Item 35 record](work-item-35-admin-content-draft-mode.md).

### Stage 1 current status

Stage 1 is merged through PR #73 and deployed in the current production lineage at
`main@96a4ad63792cba274387c4d2558a68f447083f09`. It adds code-owned Google Analytics and Google
AdSense identifiers to the existing shared-content draft and immutable publication flow. The values
are disabled by default, editable in `content-draft`, and rendered by Web only after publication.
This stage does not add a public endpoint, arbitrary script editor, Provider request, rollout change,
calibration profile, or permanent Admin process. See the [Stage 1 record](stage-1-admin-integrations.md)
and [ADR-0028](architecture/adr/0028-code-owned-google-site-integrations.md).

### Stage 2 current status

Stage 2 / Work Item 36 is implemented, merged in PR #74, and deployed from
`main@ac6bbee66e1bcb9b1cf6dd9ea27510198108b506`. The read-only Admin publication control room
derives its state from the existing content, SEO, settings, and immutable-publication read models.
It adds no new persistence model, public endpoint, Provider capability, rollout change, or permanent
Admin process. The GitHub-built Web, Service, and Admin images were verified against the merge SHA;
the six public core containers are healthy and Admin remains stopped. See the [Stage 2 record](stage-2-admin-publishing-center.md).

### Stage 3 current status

Stage 3 / Work Item 37 is merged and deployed from `main@f25c516c8dbdefc90a4f1cc72044e1360ab68003`.
It groups bilingual X/Instagram Beta content, a read-only Admin growth-readiness view, and a fixed
privacy-safe GA event catalog. It adds no Google reporting API, analytics database, Provider,
rollout change, calibration profile, media delivery mode, or permanent Admin process. X and Instagram
were Beta/noindex at that release and integration identifiers remained disabled until an owner
published a validated snapshot. Work Item 108 supersedes that historical indexing boundary. See the
[Stage 3 record](stage-3-growth-content-measurement.md).

### Stage 4 current status

Stage 4 / Work Item 38 is merged and deployed from `main@8f6eb9bb08196ece7ccb4601df2dd9a877c6bddf`.
It creates the first bilingual structured content set (homepage, FAQ, help, privacy, terms, X, and
Instagram) as code-owned starter data, exposes a read-only preview and idempotent Admin action that
creates only `ready` drafts before the first snapshot, and keeps publication behind the existing
`full` mode. Web fallback and Admin bootstrap share the same contracts. The release used GitHub-built
immutable images, an encrypted PostgreSQL backup, and a successful staged health gate; no Provider,
rollout, calibration, or permanent Admin process changed. See the [Work Item 38 record](work-item-38-content-bootstrap.md).

### Stage 5 current status

Stage 5 / Work Item 39 is complete. The owner-authorized on-demand session created and reviewed the
bilingual starter drafts, published the first immutable snapshot at `r1`, and received Web
acknowledgement for 16 changes across 14 paths. PostgreSQL/configuration backups were captured before
the session, the six core containers remained healthy with zero restarts, and Admin returned to
`readonly` and was stopped (public Admin route 404). Provider traffic, rollout, calibration, and
Delivery remained unchanged. See the [Work Item 39 record](work-item-39-first-content-publication.md).

### Stage 6 current status

Stage 6 / Work Item 40 is implemented locally on the current release line; its external release closure
is still handled through the normal approval flow. It hardens the Admin publication control room and
its production lifecycle without adding a new persistence or delivery path. The Admin UI uses the
authoritative content/publication/SEO read models for blocker counts, make the sequence
`内容就绪 → 发布前检查 → 部署确认 → 快照传播 → 公共读取` explicit, and show a clear disabled reason
for every unavailable publish action. Published `r1` with zero diff is shown as complete rather than as
an outstanding first-publication alert.

The official release script will accept an explicit expected Admin write mode, verify the running
container matches it, fail closed and stop Admin on mismatch, and provide a release-env-bound one-shot
account operation. `admin-stop` continues to verify the 404 route while leaving the six core services
untouched. Tests cover authoritative-versus-legacy status, idle/propagating/propagated/failed UI
states, mode mismatch cleanup, Compose validation, and the existing `pnpm check` gate. This batch does
not call SaveFromIns, change any Provider or rollout state, run calibration, alter indexability, or
start Admin in the production deployment path. See the [Work Item 40 record](work-item-40-admin-publication-ops.md).

### Stage 7 current status

Stage 7 / Work Item 41 is merged and deployed from
`main@c01da20954e398eb9f01e69808bcc8c5b72b49db`. It adds the lossless structured page editor for all
five code-owned templates (homepage, platform, guide, FAQ and legal), nested steps/FAQ/sections,
explicit draft discard, and a live preview. Existing SEO paths, noindex/sitemap policy, redirects and
social metadata remain protected. The owner-only Admin preview remains on-demand and production
Admin is stopped outside approved sessions.

### Stage 8 current status

Stage 8 / Work Item 42 is implemented locally on branch `codex/stage8-admin-simplification`. The Admin
console is reorganized into four focused workspaces—概览、内容、Providers、设置—while legacy anchors
continue to map to the correct workspace. Routine content, site settings and Google integration forms no
longer expose deployment/reason audit fields; the server command contracts still receive internal
reason, confirmation, revision and idempotency values. Provider route and qualification controls keep
their explicit safety confirmations. No persistence schema, Provider traffic, rollout rule, calibration
profile or production Admin lifecycle is changed in this batch. See the [Work Item 42 record](work-item-42-admin-workspace-simplification.md).

### Stage 9 / Work Item 43: Provider capability and routing foundation

The local Stage 9 batch adds a shared effective-route score/plan projection and a focused Admin
Providers view. It shows the bounded primary/fallback order and sanitised exclusion reasons without
probing a Provider or changing traffic. Future free-provider adapters still require isolated public,
no-cookie and no-challenge validation; SaveFromIns remains the current Instagram Beta provider and
no paid replacement is planned. See [ADR-0030](architecture/adr/0030-effective-provider-route-plan.md),
the [Work Item 43 record](work-item-43-provider-routing-foundation.md), and the
[Provider onboarding checklist](provider-onboarding-checklist.md).

### Stage 2 Provider expansion / Work Item 44: Free Provider portfolio and routing optimization

Work Item 44 is implemented locally on `codex/wi44-free-provider-portfolio`. It adds a code-owned,
offline qualification contract for free candidates and a bounded access-friction adjustment to the
shared effective route score. The adjustment is neutral without a health sample, cannot override a
deliberate Admin order or a large priority gap, and leaves sequential fallback, circuit breakers,
attempt limits, and rollout gates unchanged.

No new Provider was added because no new owner-supplied candidate passed review in this batch.
DLPanda remains resolution-only; SaveFromIns remains the current Instagram Beta and must not be
probed repeatedly. There is no live third-party request, database migration, public API, Host-policy
change, rollout change, calibration start, or permanent Admin process. See [Work Item 44 record](work-item-44-free-provider-portfolio.md)
and [ADR-0031](architecture/adr/0031-free-provider-intake-and-bounded-routing.md).

Exit requires an owner-supplied free candidate to pass the offline intake, deterministic fixtures,
explicit Host/redirect review, delivery verification (when applicable), and the existing CI,
GitHub-image, backup, deployment, and short-observation loop. Until then the current X/Instagram
production routes are unchanged.

### Work Item 45 current status

Work Item 45 adds the first disabled TikTok free-Provider adapter in the portfolio lane. The
accepted candidate is SnapTik Monster: one bounded probe returned a public, no-login/no-challenge
HTML result with an MP4 link on the exact reviewed `tikcdn.beubagah.com` host. The adapter is
fixture-tested, redirect-only, and guarded by independent terms and Delivery-audit flags. SSSTik is
deferred after an empty parse response; TTSave is deferred because its current flow starts a
server-side MP4 job; Collabstr is rejected as a non-resolution marketplace. No rollout rule,
production traffic, migration, X/Instagram change, or frequent live test is included. See the
[Work Item 45 record](work-item-45-tiktok-provider-batch.md) and
[SnapTik Monster Provider record](providers/snaptik-monster.md).

### Work Item 46 — TikTok Beta launch batch

Work Item 46 closes the current TikTok implementation as one stage-level release batch. It adds
the bilingual `/[locale]/tiktok-downloader` platform page, updates homepage/FAQ/help/legal copy and
metadata to identify TikTok as experimental, and extends the fixed GEO source registry. The page
remains `noindex`, outside sitemap/hreflang, and does not promote TikTok to `stable`.

The implementation is intentionally combined with the unpushed Work Item 45 branch so the owner
can authorize one PR, one GitHub-image build, and one production deployment instead of a sequence of
small releases. The SnapTik Monster adapter, exact Delivery Host policy, and independent gates stay
disabled until that deployment's explicit enablement step. X and Instagram rollout/gates remain
unchanged; Admin and calibration remain off.

Release proof is one currently public TikTok browser download followed by a 15-minute health watch.
No scheduled canary or repeated live probing is added because the free Provider may rate-limit
requests. After ten natural tasks, Admin aggregates determine whether SnapTik remains the TikTok
primary or a later free-Provider validation batch is needed.

See the [Work Item 46 record](work-item-46-tiktok-beta-launch.md).

### Work Item 47 — TikTok Beta launch readiness

The current production image is `main@cae65866c6391d7e703007481060d3d6f941bcc5`. X and
Instagram rollout/gates are unchanged, while SnapTik Monster and all TikTok provider gates remain
disabled. The deployed content snapshot predates the TikTok landing pages, so `/tiktok-downloader`
is currently a controlled Admin publication task rather than a live public route.

This stage-level batch makes the Admin read model include X, Instagram, and TikTok, accepts TikTok
as a privacy-bounded Web analytics platform, and lets the proofing desk prefill a missing code-owned
page from the reviewed starter record. The starter SEO contract is exact (`/tiktok-downloader`,
`noindex`, no sitemap/hreflang); existing revisions remain the write base and are never overwritten.
No migration, public upstream URL, provider activation, or new media path is introduced.

After PR CI and GitHub-image deployment, the owner may use Admin on demand to create the TikTok
`content-draft`, mark it ready, and publish one full snapshot. A separate production approval is
required before creating or enabling the unique `snaptik-monster / tiktok / nl` rule. Activation
proof is one real public TikTok download and a short health watch, followed by natural-task
observation in the Admin Beta aggregate. Repeated synthetic probing is intentionally avoided.

See the [Work Item 47 record](work-item-47-tiktok-beta-launch-readiness.md).

### Work Item 48 — SnapTik Delivery browser handoff

The failed TikTok activation produced successful Delivery ticket creation but no ticket redemption;
the tickets expired unused before the browser reached `/d/{ticket}`. Work Item 48 changed the Web
flow to create the one-use ticket and navigate the current tab in one user action. It was merged in
PR #82 and deployed from `main@5008685f2f50528ac1861e5b95c14d549013d1c1` using GitHub-built immutable
images. Delivery remains redirect-only, keeps its exact Host/DNS policy and 60-second ticket
boundary, and never transfers media bytes. The Web UI reports the handoff and requests a fresh
ticket for “download again” rather than reopening a consumed ticket. SnapTik, Admin, calibration, and other Providers remain
disabled pending the separate TikTok activation decision.

The change added SnapTik to the Delivery redirect matrix, tests opaque browser navigation, and
documents layered production acceptance. CI, the GitHub-image/backup deployment loop, and the
post-deploy health checks passed. The next action is one separately approved TikTok browser test;
no repeated Provider probes are planned. If the Delivery GET and 302 succeed but the CDN transfer
fails, SnapTik remains disabled and the next free-Provider feasibility item is opened.

See the [Work Item 48 record](work-item-48-snaptik-delivery-handoff.md).

### Work Item 49 — TikTok Beta closure and free-Provider expansion gate

Work Item 49 is complete. It published the bilingual TikTok snapshot and enabled the unique
`snaptik-monster / tiktok / nl` rule at revision 4 with `allocationBps=10000` after one approved
browser acceptance. Production records show successful task creation, Provider attempt, ticket
creation, redirect validation, and browser handoff; X and Instagram remain unchanged.

### Work Item 50 — TikTok stable promotion and sitemap publication

Work Item 50 promotes TikTok from `experimental` to `stable` after the owner confirmed successful
natural traffic. The sanitized production aggregate contains eight successful public TikTok tasks
(seven after the acceptance task) and no recorded SnapTik failures, with matching successful
Delivery outcomes. The code-owned bilingual TikTok pages now carry reviewed GEO content and are
eligible for `indexable=true`, reciprocal hreflang, structured data, and sitemap inclusion. X and
Instagram remain experimental/noindex. The corresponding SEO fields must still be saved and
published in one on-demand Admin session after the merged code is deployed; the active immutable
snapshot, not the source starter alone, controls the production sitemap.

The release keeps the current TikTok rollout and gates unchanged, does not run calibration, and does
not start Admin outside the publication session. Verification is limited to image provenance,
backup/deploy health, snapshot acknowledgement, localized metadata, sitemap paths, and preservation
of X/Instagram noindex boundaries. See the [Work Item 50 record](work-item-50-tiktok-stable-seo.md).

The next free-Provider feasibility batch now has an owner-supplied queue but is not part of the
Work Item 50 release. TikTok candidates are `tokvid.io`, `tikvid.cc`, `tikcd.com`, and `tikvid.io`;
Instagram candidates are `snapinsta.to`, `gramsnap.com`, and `savevid.net/en`. Work Item 51 records
the first offline screening result and keeps every candidate out of production rollout until its
fixtures, exact page/media Host policy, and Delivery verification pass.

The Web flow now performs the Delivery handoff in one browser action. After handoff it shows a
status message and a “download again” action that creates a fresh one-use ticket; it does not
render or reopen the consumed ticket. Natural-traffic evaluation has since passed and is closed by
Work Item 50, which promotes TikTok to stable and prepares the reviewed pages for sitemap
publication. The free-Provider batch remains a contingency for a future regression and evaluates
owner-supplied candidates behind disabled manifests until each passes fixtures, Host policy,
Delivery verification, CI, deployment, and one acceptance request.

### Work Item 51 — 免费 Provider 组合验证与二级路由

Work Item 51 is implemented on top of `main@9c0a259`. The offline candidate matrix covers the four
TikTok and three Instagram candidates supplied by the owner. TikVid.cc and SnapInsta.to have
fixture-backed, resolution-only adapters with exact provider-page allowlists and independent
activation gates. The remaining candidates stay in the code-owned intake matrix; SaveVid.net is
rejected because its public claims include private-content downloading, which conflicts with the
public-only boundary.

The intended preference chains are `SnapTik Monster → TikVid` for TikTok and
`SaveFromIns → SnapInsta` for Instagram. Router fallback remains sequential, bounded, and terminal
aware. Because the new capabilities declare `deliveryModes: []`, production rejects them before any
provider call; only development fixtures prove the secondary order. No rollout rule, migration,
Delivery host policy, public API, or live candidate probe is added in this item. See the
[Work Item 51 record](work-item-51-free-provider-fallback-batch.md).

### Work Item 52 — 免费 Provider 交付资格验证

Work Item 52 closes the first live qualification loop for the two Work Item 51 adapters without
promoting either one. The NL TikVid check confirmed that the public form uses browser-default GET
and a same-site 302, but the authorized sample produced zero valid MP4 resources. The NL SnapInsta
landing request returned an explicit Cloudflare challenge, so no Instagram URL was submitted.

The shared adapter now models the HTML GET default and rejects generic navigation links that merely
contain download wording. Both manifests and the offline portfolio record `canary_failed`; they
remain disabled, resolution-only, and absent from production route policies. No Delivery Host policy,
rollout rule, migration, public contract, production deployment, or challenge bypass is added. The
next candidate batch may assess TokVid/TikCD/TikVid.io for TikTok and GramSnap for Instagram. See the
[Work Item 52 record](work-item-52-free-provider-delivery-qualification.md).

## Coordinated future lanes

The lanes may progress concurrently only where their gates permit. Lane B can productize existing
operations while Lane A gathers evidence. Lane C can prepare non-indexable content and feasibility
research, but production activation and indexing remain downstream of Lane A and platform-specific
qualification.

### Lane A — Production Foundation

Primary objective: operate and improve the X Beta without weakening Manifest, Delivery, rollout,
or network safety boundaries.

This lane owns:

- Provider/deployment region consistency;
- exact SSSTwitter/X scheduled Canary coverage;
- reproducible application deployment;
- recurring Canary, evaluator, and cleanup supervision;
- real deployment preflight and backup;
- GitHub-built immutable production images;
- one real browser delivery journey per release;
- short post-deploy health observation and fast rollback.

Additional platforms remain separate small work items and require their own Provider and delivery
review. X remains Beta until real usage supports a later stability decision.

### Lane B — Platform Operations

Primary objective: make existing qualification and operational truth understandable and usable by
the single site owner.

This lane owns:

- graphical Provider/platform/region qualification journeys;
- calibration proposal visibility and reviewed policy-lock workflow;
- evidence sufficiency and freshness visibility;
- deployment-region versus Manifest eligibility diagnostics;
- scheduled-Canary coverage, last-run, freshness, and failure diagnostics;
- platform support-truth presentation;
- an operational readiness dashboard.

Provider capabilities, Host and media policies, region eligibility, delivery modes, and platform
Host rules remain code-reviewed boundaries. Admin may order, allocate, cap, pause, or deny within an
existing capability. It must not become a second capability authority or qualification engine.

### Lane C — Growth

Primary objective: prepare high-quality localized acquisition content without publishing unsupported
availability claims.

This lane owns:

- editorial preparation for platform landing pages;
- explicit noindex pre-production page state;
- fixed code-owned JSON-LD templates derived from validated published fields;
- a controlled GEO/answer-oriented content model;
- locale and interface-copy completeness;
- content quality, review, and publication flow.

The existing SEO eligibility system remains authoritative. Indexing continues to require all of:

1. `stable` platform catalog state;
2. qualified and monitored production routing for the deployment region;
3. safe verified Delivery coverage;
4. locale/content readiness;
5. successful immutable publication eligibility.

No second SEO eligibility system or arbitrary JSON-LD editor will be introduced.

## Revised future Work Items

### Work Item 14 — Project rebaseline

Scope: documentation and roadmap alignment only.

Deliverables:

- establish `main@416c0f1` as the audited engineering checkpoint;
- preserve the audit's distinction between completed code and missing operational evidence;
- replace obsolete future-roadmap assumptions with the three coordinated lanes;
- retain historical Work Item and Milestone context below;
- record the stale Cloudflare Access wording in `apps/admin-api/README.md` as a documentation
  cleanup item; ADR-0011 and password-authenticated runtime behavior remain authoritative.

Exit: this roadmap and the current-state audit pass repository documentation checks and are reviewed
as one documentation-only rebaseline. No runtime or production state changes are part of Work Item
14.

### Work Item 15 — X production configuration consistency

Lane: A.

Implementation status (2026-08-30): complete on the Work Item 15 branch. Region consistency and
fail-closed preflight hardening are implemented, and the new owner-authorized exact SSSTwitter/X
tuple is configured for recurring bounded scheduled Canary checks. No Canary was executed and no
production traffic or rollout grant was created.

Resolve the reviewed deployment-region versus Provider Manifest contradiction and configure an
exact authorized SSSTwitter/X scheduled Canary tuple.

Required outcomes:

- select one consistent, reviewed concrete production-region model;
- update only the code-owned Manifest/deployment boundary appropriate to that decision;
- prove the Router sees both intended deliverable X Providers in the selected region;
- add the exact authorized SSSTwitter/X Canary pairing and deterministic configuration tests;
- make preflight validation detect future deployment/Manifest region contradictions.

Admin must not expand a Provider capability or region. No traffic is enabled by this Work Item.

### Work Item 16 — Production deployment foundation

Lane: A.

Phase A status (2026-08-30): the reviewed deployment design freeze is merged into `main`.

Phase A.1 alignment selects the shared Ubuntu 24.04 `nl` host model: host systemd owns shared
cloudflared, host Nginx serves the existing PHP site and loopback-published TikDD request services,
and TikDD Compose owns neither ingress service. Final public 80/443 closure occurs only after every
shared site passes Tunnel verification. Admin BFF/Admin API retain the approved shared-network-
namespace and loopback-only API boundary.

Phase B status (2026-08-30): the reproducible production foundation is implemented on
`codex/work-item-16-deployment-implementation`. It adds three production image targets, dedicated
Compose, external secret bootstrap, private datastores, explicit migration/preflight/operational
jobs, Nginx templates, immutable release/rollback tooling and an offline topology gate. No real
host, Cloudflare, firewall, Provider, rollout or production migration action was performed. Work
Item 17 scheduling and the X Production Evidence Gate remain pending.

Phase C1 status (2026-08-30): a read-only audit of the actual NL host returned the historical
classification `NOT READY FOR DEPLOYMENT`. Phase C1.1 fixes the remediation model without rewriting
that result. The existing NL VPS is the approved target. Phase C2 uses staged coexistence and
observed host-resource gates while preserving permanent shared MySQL, host Redis, shared
Nginx/PHP-FPM/panel services and all existing websites. Another VPS, an 8 GB prerequisite, stopping
MySQL or stopping host Redis are not Work Item 16 readiness requirements.

Private TikDD PostgreSQL and TikDD Redis intentionally coexist with the permanent host datastores.
Admin remains on demand and operational jobs remain one-shot. Only resources proven
`legacy-TikDD-exclusive` may be stopped after new-stack and ingress verification; nothing is deleted
during the initial rollback-confidence period. P0-DR-01's encrypted off-host PostgreSQL backup and
isolated restore drill are complete and recorded in
[`docs/p0-dr-01-backup-restore.md`](p0-dr-01-backup-restore.md). Scheduling, retention and recurring
restore testing remain a later reviewed operational decision.

Phase C2 is gated separately: Gate A prepares containers, Gate B proves shared-host coexistence,
Gate C performs Tunnel/Nginx ingress cutover while retaining the legacy TikDD rollback path, and
Gate D stops only proven legacy-TikDD-exclusive resources. None of these gates grants Provider
traffic or starts Work Item 17.

Phase C2 status (2026-08-31): Gates A, B and C passed on the approved NL host. TikDD Web, API and
Delivery are live through the dedicated `tikdd-nl` Cloudflare Tunnel and loopback-only Nginx origin.
`https://www.tikdd.cc` is canonical; the apex permanently redirects while preserving path/query.
Admin remains stopped and unpublished, all Provider/rollout/Canary gates remain disabled, and the
unrelated PHP sites retain public 80/443. Work Item 16's deployment-foundation implementation is
complete. Encrypted off-host PostgreSQL backup plus a proved restore remains P0 production
hardening and must be closed before production traffic is treated as fully recoverable.

P0 stabilization status (2026-08-31): the X production failure was classified as no eligible route
while the intentional Provider and rollout gates were closed; no adapter defect was evidenced. A
bounded Nginx migration for the historical `/i` family and an explicit legacy-slug allowlist passed
release validation.

P0-X-E2E-FINAL-VERIFY status (2026-09-03): complete. One owner-authorized production task traversed
X, SSSTwitter, normalized result persistence, encrypted redirect candidates, Delivery ticket
creation and one-use 302 browser handoff without CDN/media transfer. `P0-X-HTTP-01` is resolved
technically. X remains experimental/non-stable and is now released through ADR-0020's lightweight
Beta loop.

Work Item 17 status (2026-09-04): implementation and production recurring-run proof complete.
Host-owned systemd timers
invoke isolated Docker Compose one-shot wrappers for Canary, evidence and cleanup. The persisted
operational read model exposes last/next run, freshness, lease state and bounded failures; its
readiness verifier fails closed for missing, stale or failed state. Scheduled Canary authorization
is machine-restricted to `ssstwitter-x-recurring-001` in `canary-global`; public X allocation and
all Worker Provider flags were disabled at that checkpoint. Calibration remains an optional,
default-off diagnostic profile.

Add reproducible deployment for the current service architecture in the selected production
environment. It must deploy the required application services rather than PostgreSQL and Redis only.

The deployment design must preserve process/network separation, loopback/private Admin boundaries,
Nginx/Cloudflare origin protection, secret isolation, production mock refusal, health/readiness
checks, and rollback. Exact hosting substrate and process topology require an implementation-time
decision based on the selected NL environment.

Exit: a clean environment can reproducibly provision and start the reviewed public and private
application processes without enabling public Provider allocation.

### Work Item 17 — Scheduled operational services

Lane: A, with read-model dependencies consumed by Lane B.

Status: implementation and production proof complete (2026-09-04). See
[`docs/work-item-17-scheduled-operational-services.md`](work-item-17-scheduled-operational-services.md)
for the implementation, production activation and recurring-run evidence.

Establish recurring production supervision for:

- Canary;
- evidence evaluator;
- cleanup.

Each service must expose sanitized last-run, next/expected-run, freshness, lease/singleton state,
and bounded failure state. Missing or stale execution must fail readiness safely and must never be
interpreted as healthy. Scheduling must reuse the existing application entry points and persistence
models.

Exit: restart-safe recurring execution and observable freshness are proven in the deployment
environment without contacting any Provider outside exact authorized Canary tuples.

### Work Item 18 — Qualification Admin productization

Lane: B.

Status: implemented, verified, and deployed to the NL production host on 2026-09-05. Admin remains
stopped and all public Provider rollout remains disabled. See
[the implementation record](work-item-18-qualification-admin.md).

Expose the existing qualification, calibration, policy, and evidence primitives as one coherent
owner workflow.

Required views/actions:

- exact Provider/platform/region qualification state and prerequisites;
- calibration window/sample completeness;
- proposed policy values and evidence provenance;
- explicit owner review and policy lock;
- promotion/hold/deny eligibility and restrictive guard effects;
- optimistic revision, idempotency, bounded reasons, and authoritative receipts.

This Work Item must call the existing backend model. It must not create a second qualification
engine, bypass approval/Manifest/Delivery gates, or allow automatic traffic grants.

### Work Item 19 — Operational truth dashboard

Lane: B.

Status: implementation, verification, and NL production deployment complete on 2026-09-05. The
dashboard adds no write path; Admin remains stopped and calibration, Provider production traffic,
and the public pilot remain unstarted. See
[the implementation record](work-item-19-operational-truth-dashboard.md).

Present a single, explainable support ladder that distinguishes:

- catalog recognition;
- Provider resolution capability;
- delivery verification;
- scheduled-Canary status and freshness;
- current runtime production availability;
- platform lifecycle;
- SEO/index eligibility.

The dashboard must expose exclusion reasons such as region mismatch, no delivery mode, failed/stale
Canary, missing rollout grant, restrictive guard, open circuit, and incomplete content. It must not
show planned catalog breadth as downloadable support.

Exit: the owner can answer “why is this platform unavailable or non-indexable?” from sanitized,
authoritative projections without source-code inspection or direct database queries.

## Optional X evidence operations

ADR-0017 through ADR-0019 remain implemented diagnostic tools for the exact SSSTwitter/X/NL tuple.
They have been deployed but the isolated calibration profile has not been started. Under ADR-0020,
calendar-length evidence is not a launch gate and must remain `pending` until actually observed.

The public Beta release gate is deliberately small: passing PR CI, immutable GitHub images, a
pre-deploy backup, one real resolve-and-download browser journey, healthy core services, and a
15-minute observation. Provider terms, delivery host validation, rollout control, admission,
circuit breakers, and emergency deny remain mandatory.

### Work Item 20 — Instagram Provider feasibility

Lane: B with Lane C preparation. May run during the X evidence window, but cannot enable Instagram
production traffic, stable promotion, or indexing.

Status: complete with one technical candidate on 2026-09-06. DLPanda was rejected after owner
testing confirmed that it does not provide a usable Instagram path for TikDD. `reelsvideo.io`
required Cloudflare Turnstile and returned HTTP 429 to both the synthetic and reviewed real-sample
probes. The later candidate `savefromins.com` resolved the first reviewed public Reel without a
login or interactive challenge and its direct Instagram CDN candidate passed a bounded public-DNS,
HTTPS, MP4, and Range check. Production use remains unapproved until its automated-use terms and
the variable Instagram CDN host policy receive an explicit review. No candidate was added to a
Manifest and no production state changed. See
[the feasibility record](work-item-20-instagram-provider-feasibility.md).

Evaluate authorized Provider candidates using exact reviewed test tuples. Cover adapter feasibility,
normalized errors, region behavior, delivery feasibility, challenge behavior, request bounds, and
commercial/technical constraints. Reuse the existing platform catalog entry and Provider research
boundary. Do not add a generic extractor or treat yt-dlp catalog presence as current availability.

Exit: an evidence-backed go/no-go and selected Provider/delivery approach, or a documented decision
that no safe candidate currently exists.

### Work Item 21 — Instagram Provider adapter

Lane: B.

Status: merged and deployed from `main@00bc4b9` on 2026-09-06 with all activation gates false and
zero Provider attempts. The `savefromins.com` adapter includes deterministic fixtures, normalization,
typed errors, bounded requests, NL-only routing, three fail-closed activation gates, and the
ADR-0021 reviewed `cdninstagram.com` subdomain policy. Production qualification and traffic remain
blocked until automated-use approval and a separate owner-authorized rollout. Do not adapt DLPanda
or `reelsvideo.io` around their current boundaries.

Implement the selected capability through the existing Provider architecture:

- runtime-validated Manifest capability and per-platform priority;
- explicit page Host and redirect/network bounds;
- sanitized deterministic success/failure fixtures;
- normalized result and typed error decisions;
- candidate-mode and delivery-host policy tests when delivery is approved;
- production-disabled activation and exact region scope.

Reuse the current contracts, Router, attempt ledger, health, rollout, Delivery, and evidence systems.
Do not introduce an Instagram-specific task API or downloader architecture.

### Work Item 22 — Instagram qualification

Lane: B, gated by Work Item 21 and an independently reviewed Instagram delivery path.

Status: complete. The initial authorized Phase B attempt failed closed, disabled the rollout before
the runtime gates, and identified the missing reviewed Meta FNA CDN family. ADR-0022 added the
versioned, label-boundary Delivery policy for `fna.fbcdn.net` while keeping the parent `fbcdn.net`
family denied. After that repair, both owner-supplied public Reels completed real browser downloads
and the route passed its 15-minute production observation. Instagram remains an experimental Beta,
not stable support.

Qualify exact Provider/Instagram/region tuples through targeted tests, rollout, Delivery outcomes,
circuit monitoring, and the ADR-0020 lightweight release loop. Calibration and longer evidence
windows remain optional diagnostics. Resolution-only proof may advance technical feasibility but
cannot qualify production download delivery.

Exit: the route has current reviewed delivery evidence and an operator-approved bounded rollout;
catalog promotion remains a separate product decision after the required observation window.

### Work Item 22.1 — Reviewed result thumbnails

Lane: B product repair.

Status: merged and deployed from `main@c3fbd217` on 2026-09-08. ADR-0024 permits only reviewed
exact-host X and Instagram result thumbnails and retains the platform-icon fallback. Production
smoke verified a reviewed Instagram image response with a non-zero body and no redirect; the six
core containers remained healthy with zero restarts during the 15-minute observation.

### Work Item 22.2 — Production support truth alignment

Lane: B product truth maintenance.

Align the platform catalog, homepage metadata, README, and roadmap with the live X and Instagram
Betas. Both platforms remain `experimental`; this work does not add an Instagram landing page,
change rollout, expand the sitemap, start Admin, or start calibration.

Exit: API catalog output reports Instagram as experimental, both homepage locales describe X and
Instagram, and the current roadmap points to Work Item 23 without changing SEO eligibility.

### Work Item 23 — Instagram landing page

Lane: C. Target public route: `/instagram-downloader/`.

Status: complete and deployed. The bundled fallback snapshot contains reviewed English
and Simplified Chinese platform content, and the public route renders the shared resolver, localized
steps, limitations, and FAQ through the existing structured page template. The SEO passport permits
an experimental platform page only when it is explicitly noindex; requesting indexability still
returns `platform_not_eligible`. The page is absent from sitemap and hreflang by derivation.

The normal production path remains content-editorial: create or revise the two locale cells through
the existing Admin structured editor, preview and publish one immutable snapshot, then separately
review the SEO passport. This work item does not start Admin, change Provider rollout, or promote
Instagram to `stable`.

Exit: reviewed localized content is publication-ready, and indexability is still derived rather than
manually asserted.

### Work Item 24 — Structured data foundation

Lane: C.

Status: implemented, merged, and deployed in the current production lineage. This increment adds
ADR-0025, a bounded template collection in the SEO passport, and a server-side JSON-LD renderer. It
does not change Provider rollout, start Admin, or make the Instagram Beta indexable.

Implement fixed code-owned JSON-LD templates derived only from validated fields in the active
published snapshot. Initial schema candidates are:

- `SoftwareApplication`;
- `FAQPage`;
- `HowTo`;
- `BreadcrumbList`.

Templates must match visible content, page type, locale, canonical path, and eligibility. Admin may
edit the validated source fields but cannot submit arbitrary JSON-LD, scripts, remote entities, or
executable markup. This changes the public structured-data boundary and requires an ADR before
implementation.

### Work Item 25 — GEO content model

Lane: C.

Introduce a controlled answer-oriented platform-page model containing concise direct answers,
limitations, review metadata, and a product-approved source/citation model. Extend the existing
structured CMS and publication workflow rather than introducing a separate content store.

The model must prevent mass-generated thin pages, unsupported availability claims, hidden fallback
translations, and structured data that does not match visible content. The citation, review, and
content-freshness semantics are a new product domain and require an ADR before persistence or public
rendering changes.

#### Work Item 25A — Bounded GEO content foundation

Status: implemented and merged at `main@d8ba331471e1af2f8fcd716e597b0135ba3469a2`; deployed in
the current production lineage. The content remains subject to the separate on-demand Admin
publication step.

This first slice adds an optional, backward-compatible `geo` object to platform-page JSONB content,
with a concise direct answer, review state, review timestamp, and code-owned source references. It
adds an indexability blocker for unreviewed platform content, renders the answer and approved
sources visibly, and exposes only fixed source choices in Admin. It does not add a migration, start
Admin in production, change Provider rollout, or make the Instagram Beta indexable.

#### Work Item 25B — Instagram GEO editorial seed and publication

Status: implemented and merged by PR #63; deployed in the current production lineage. The bundled
seed is available for review, but no permanent Admin process or automatic publication is implied.

Populate the existing bilingual Instagram Beta pages with bounded, non-indexable GEO inputs using
the 25A contract. Reuse `limitationsMarkdown` for limitations, use only code-owned source IDs, keep
the content in draft until an owner review is actually performed, and keep localized labels valid.
This slice adds no schema or migration, does not start Admin permanently, and does not change
Provider, rollout, calibration, or stable-platform state. If the production database has an active
snapshot, publishing the reviewed content is a separate on-demand Admin operation followed by
stopping Admin again.

Exit: the bundled and reviewed content snapshots validate in both locales, the Instagram pages
render the direct answer and fixed sources while remaining noindex, and the existing download flow
is unchanged.

### Work Item 26 — Instagram Beta reliability closure

Lane: A with a bounded Provider decision; no new platform or SEO surface.

Status: closed after the post-CI production retest recorded in the Work Item 26 closeout. The
historical SaveFromIns adapter now tolerates sparse resources, while the later reliability follow-up
is tracked by Work Item 28. The original production smoke on 2026-09-08 did not produce a new
successful Instagram transfer: one supplied
URL was terminal `content_not_found` and a previously successful Reel returned `invalid_result`.
This is insufficient evidence for a reliability claim and does not justify widening the direct-media
mode or Delivery Host allowlist.

Scope:

1. Reproduce once with a currently public Reel that is verified in a browser, recording only the
   sanitized response shape and Provider attempt code.
2. If a trusted direct MP4 is present, add the exact bounded fixture and adapter/routing regression
   test. Keep the response count, timeout, retry, SSRF, redirect, and Delivery policies unchanged.
3. If no trusted direct MP4 is present or the Provider is challenged repeatedly, stop patching the
   adapter and open a separate Provider replacement feasibility item. Do not accept new download
   modes, runtime-discovered hosts, cookies, or challenge bypasses.
4. Release through the MVP loop: targeted tests, `pnpm check`, PR CI, GitHub immutable images,
   encrypted backup, manual deployment, one real Instagram transfer, and a 15-minute watch.

Failure handling is rule-first: if the real transfer or core health gate fails, set the exact
SaveFromIns/Instagram/NL rollout rule to `enabled=false` and `allocationBps=0` with CAS, then close
the three SaveFromIns gates. X remains unchanged. A version-wide failure is the only condition that
justifies rolling back the application image.

Exit: one current public Reel resolves to a direct MP4, Delivery returns a non-zero video response,
core services remain healthy with no material 5xx/circuit event, and the production record is updated
without claiming stable support. Until then, Instagram remains Beta and noindex.

## Reusable platform launch pipeline

Every platform after Instagram follows the same evidence path:

```text
Provider research
  -> adapter
  -> deterministic fixtures
  -> exact scheduled Canary
  -> tuple qualification
  -> delivery verification
  -> bounded rollout
  -> stable platform promotion
  -> localized landing page
  -> indexing eligibility
```

The ordering is a gate sequence, not a promise that every researched platform will launch. A failed
or challenged Provider may remain documented as technical evidence without receiving delivery,
traffic, stable status, or an indexable page. Facebook, Pinterest, Reddit, Threads, and other future
candidates reuse this process and the same normalized architecture.

## Explicit duplication guard

Future work must not recreate these existing systems:

- Provider registry and capability model;
- sequential bounded fallback engine;
- deterministic first-choice traffic distribution;
- health aggregation and circuit breakers;
- rollout, restrictive guard, and emergency kill switch;
- password-authenticated Admin application and Admin API;
- graphical routing controls;
- structured CMS, revisions, immutable publication, and recovery;
- locale registry;
- canonical, hreflang, robots, and sitemap generation;
- stable-before-indexing gate;
- public direct-link API;
- generic media proxy.

The last two are existing prohibited boundaries, not missing features. Future entries may extend or
productize the other systems, but replacement requires explicit architecture review and an ADR.

## Architectural invariants for future work

1. Provider-specific payloads remain inside `packages/providers` and normalize through public
   contracts.
2. Platform IDs remain explicit catalog slugs with reviewed Host rules and spoofed-Host tests.
3. Provider capabilities, priorities, network boundaries, region eligibility, delivery modes, and
   platform Host rules remain code-owned.
4. Fallback remains sequential, bounded, deadline-aware, and terminal-aware.
5. Admin may narrow runtime policy but cannot invent Provider capability or network access.
6. Automated controls may hold, reduce, or deny; they cannot grant or raise traffic.
7. Delivery never becomes a generic proxy and every delivery target uses a reviewed Host policy.
8. Public results never expose upstream URLs, credentials, cookies, headers, candidates, or
   Provider-native payloads.
9. Public Web consumes complete immutable published snapshots and never exposes drafts.
10. Task, result, Admin, API, Delivery, and other private/dynamic pages remain non-indexable.
11. Only stable, deliverable, monitored, localized, publication-eligible platform pages may be
    indexed.
12. Qualification, rollout, health, Delivery, platform lifecycle, and SEO eligibility remain
    independent fail-closed gates.
13. Mock and failure-injection Providers remain development-only and refuse production startup.

## Roadmap decisions still requiring implementation evidence

- The exact production hosting substrate and process topology for the selected NL environment are
  not defined by the repository.
- The production scheduler/supervisor technology for recurring services is not selected.
- Work Item 15 selected explicit reviewed concrete deployment regions in Provider Manifests; Admin
  cannot broaden that code-owned region admission at runtime.
- The exact authorized SSSTwitter/X scheduled-Canary input is recorded in
  `config/provider-canaries.json`; removing it or explicit owner revocation ends that authorization.
- The start date and sufficient sample thresholds for the real X evidence window cannot be inferred
  from source control.
- GEO citation/source requirements and content-review ownership need product decisions before Work
  Item 25 persistence or UI design.

## Historical roadmap context (preserved)

The Milestone 0-6 text below records the architecture's original direction and is retained for
traceability. It is not the authoritative current-state report. Completion and production-readiness
claims must be interpreted through the rebaseline audit and the revised Work Items above.

## Milestone 0 — Extensible foundation (historical)

- Executable pnpm TypeScript monorepo with Web, API, worker, and delivery boundaries.
- Dynamic platform slug contract and curated platform catalog seeded from common yt-dlp families.
- Runtime-validated provider manifests with per-platform priorities and region eligibility.
- Sequential fallback router, terminal/retryable error taxonomy, time budgets, and attempt ledger.
- PostgreSQL task state, Redis/BullMQ queue, development mock, OpenAPI, English and Simplified
  Chinese landing pages, CI checks, threat model, and ADRs.

Exit criteria: `pnpm check` passes and a Docker-backed mock task completes through Web → API → queue
→ worker → PostgreSQL, including one recorded provider attempt.

## Milestone 1 — Provider feasibility lab

- TwitterSaver and DLPanda adapters now have validated manifests, bounded HTTP clients, sanitized
  fixtures, typed error mapping, deterministic fallback tests, and an authorized technical canary
  corpus. TwitterSaver resolved the X canary; DLPanda returned a regional challenge and safely
  triggered fallback. Both remain disabled for production.
- Do not integrate credentials until terms, data handling, and commercial use are approved.
- Add one isolated adapter package per site with a manifest, sanitized fixtures, response size
  limits, timeouts, concurrency control, error mapping, and contract tests.
- Create an authorized test corpus across 5–8 platform families and important URL variants.
- Scheduled authorized canaries now persist expiring metadata-only measurements for status, latency,
  formats, link lifetime, normalized failures, and fallback depth. Geographic comparison and cost
  calibration remain pilot operations.
- Provider/platform/region aggregation, revisioned Redis circuit state, atomic half-open leases, and
  Router consumption are implemented behind an explicit versioned-policy gate.
- A development-only failure-injection adapter proves priority order, fallback, terminal stops, and
  route budget exhaustion without participating in production routing.
- [ADR-0008](architecture/adr/0008-provider-qualification-and-pilot-controls.md) defines the
  candidate-to-stable qualification lifecycle, independent technical-test and production approval,
  three-day internal SLO calibration, operator-only promotion, and a future restrictive automatic
  guard. Its implementation begins with work item 10.1; no provider is enabled by this decision
  alone.
- [ADR-0009](architecture/adr/0009-pilot-evidence-and-delivery-outcomes.md) is implemented with exact
  provider/platform/region/class evidence windows, distinct-task sampling, unlinkable delivery
  outcomes, UTC sealing/replay/retention, protected aggregate diagnostics, and a scheduled
  restrictive evaluator. Work item 11.5 adds the final fail-closed engineering boundary before
  reviewed internal deployment inputs.
- Work item 11.5 implements a deny-first deployment plan/report, short-lived runtime-bound
  attestation, API/Worker internal-startup enforcement, and deterministic failure rehearsal. Its
  checked-in plan remains pending until deployment scope, Provider-use confirmation, and current
  technical signals exist; no audit workflow is planned.
- Work item 10.1 rejected DLPanda/X in the current region after `provider_challenge` and selected
  SSSTwitter at `canary-ready` after a corrected-parser canary. SSSTwitter remains disabled and out
  of the worker until work item 10.2 completes its exact delivery-host policy and candidate mapping.
- Work item 10.6 provides `pnpm verify:work-item-10`, a 12-stage offline Docker/CI gate covering both
  real X adapters, routing, delivery, rollout/guard controls, cleanup, public-state contracts,
  verification-residue checks, and the full repository build. It passes while the separate
  sanitized seven-day evidence index remains `pending`; production traffic stays denied.

Exit criteria: at least two providers demonstrate deterministic fallback, and each launch candidate
platform has seven consecutive healthy canary runs with documented compliance approval.

## Milestone 2 — First production resolution path

- Runtime per-provider/platform/region/percentage rules, emergency deny, durable audit, and expiring
  Redis distribution are implemented; production rules remain disabled until reviewed rollout.
- Task idempotency, active canonical-source suppression, and task-ID queue deduplication are
  implemented. Trusted-proxy-derived anonymous quotas plus distributed provider concurrency are
  also implemented. Independently scheduled bounded retention cleanup, dry-run metrics, and
  Docker-backed cascade/repeat verification are implemented; authenticated user policy and broader
  abuse signals remain.
- A protected read-only diagnostics surface reports health, rollout, priority, recent sanitized
  failures, fallback depth, and canary health without entering public OpenAPI or Web.
- Store internal delivery candidates separately from the public normalized result, encrypted or
  short-lived.
- Publish 3–5 stable platform families based on evidence; keep experimental/planned entries out of
  indexable SEO pages.

Exit criteria: authorized public URLs resolve without provider-native payloads, secrets, or upstream
URLs crossing the public API boundary, and rollout can be disabled without a Web deploy.

## Milestone 3 — Controlled media delivery

- Implement validated, short-lived redirect delivery first.
- Add byte-range proxy only for providers that require server-held headers.
- Add signed tokens, host and DNS validation, bandwidth and concurrency accounting, file-size limits,
  audit events, and abuse response controls.
- Add S3-compatible temporary objects and lifecycle rules for merge/transcode jobs.

Exit criteria: the API never transfers media bytes; the delivery service cannot proxy an arbitrary
host; temporary artifacts expire automatically.

## Milestone 4 — Isolated yt-dlp and FFmpeg provider

- Build a resource-limited runner image with pinned yt-dlp and FFmpeg versions and no inbound network
  access.
- Feed yt-dlp JSON through the same provider and normalized-result contracts.
- Generate a versioned extractor snapshot for catalog discovery; keep host admission curated.
- Add cookies only through an explicit secret boundary for approved owned accounts, never from user
  input or public API fields.
- Canary dependency updates, retain the previous image, and support fast rollback by platform and
  region.
- Add merge/transcode states, progress events, CPU/memory/disk limits, and cancellation.

Exit criteria: yt-dlp can be enabled, disabled, upgraded, or rolled back without deploying Web/API,
and a failing extractor cannot exhaust the general worker pool.

## Milestone 5 — Platform and SEO expansion

- Promote catalog entries from planned → experimental → stable using explicit operational gates.
- Add distinct, human-reviewed platform pages only for stable locale/platform combinations.
- Add reciprocal hreflang, locale sitemaps, structured data, localized limitations, and help content.
- Keep tasks, results, catalog diagnostics, and temporary files non-indexable.
- Add more locales through editorial review and measure Core Web Vitals and accessibility budgets.

Exit criteria: every indexable platform page has a working monitored provider in that region and
locale, and no thin pages are generated from the raw yt-dlp list.

## Milestone 6 — Reliability and scale

- Partition queues and autoscaling by provider runtime kind, region, and resource profile.
- Add per-provider concurrency leases, distributed circuit breakers, budgets, SLOs, alerts, and
  runbooks.
- Add controlled traffic experiments for score weights and optional hedged requests.
- Add disaster recovery, data retention verification, privacy operations, takedown operations, and
  dependency supply-chain controls.

Exit criteria: failure of one provider, region, or heavy media workload does not degrade task
creation or unrelated platform families.

## Work Item 53 — Technical free-Provider qualification

Work Item 53 supersedes page-copy screening with a technical evidence signal. Candidate records now
distinguish `reachable`, `resolved`, `no-media`, and `blocked`; these states defer implementation
without turning transient access friction into a permanent rejection. TikCD has a disabled,
resolution-only adapter backed by the observed `tikwm.com/api` JSON protocol and a reviewed
`tiktokcdn-us.com` delivery policy. Its single-sample result is not production qualification. The
`provider:preflight` command is manual and sanitized; it does not run in CI or create rollout rules.
See [ADR-0032](architecture/adr/0032-technical-provider-evidence.md) and the
[Work Item 53 record](work-item-53-technical-provider-qualification.md).

### Work Item 54 — Production convergence and TikCD secondary route

Work Item 54 is deployed from `main@2e3745e8759f708d0afccb7c2a0e76f3ef9ae50f` using GitHub-built
immutable images. The second TikCD protocol sample, strict redirect adapter and sequential
SnapTik → TikCD fallback code are in place; production health and migration checks passed. Following
owner approval, the three TikCD activation gates are true and the unique `tikcd-tiktok-nl` rule is
enabled at 10000 allocation behind SnapTik Monster (revision 2, no expiry). Two real browser
handoffs succeeded through the SnapTik primary; no forced failover was performed, so no TikCD
production attempt is recorded. Continue observing natural fallback traffic without increasing
request volume. See the [Work Item 54 record](work-item-54-tikcd-secondary-route.md).

### Work Item 55 — Instagram free-Provider qualification and routing boundary

Work Item 55 closes the next Instagram Provider batch as a technical evidence decision. A bounded NL
inspection of GramSnap's actual client protocol found a browser form backed by `POST /api/convert`
with a `target_url` payload, plus browser-held `x-token` and Cloudflare token state. Because the
server-side resolver cannot safely obtain or forward those tokens, GramSnap is recorded as
`technicalState=blocked` and remains out of manifests and production routing. No SaveFromIns
frequency amplification, challenge bypass, or new Delivery Host policy was introduced.

The existing Admin Providers route detail and Beta health aggregate already expose the sanitized
attempt, fallback, delivery and circuit facts needed for natural observation, so no new audit or
database subsystem is added in this batch. SaveFromIns remains the sole Instagram production route;
future candidates must expose a server-callable public protocol before a sequential secondary adapter
is considered. See the [Work Item 55 record](work-item-55-instagram-provider-qualification.md).

### Work Item 56 — Instagram Provider technical test batch

Work Item 56 completed a single bounded NL protocol probe for `fastdl.app`, `snapinsta.to`,
`igram.world`, `sssinstagram.com` and `inflact.com/instagram-downloader/`. The probe checked DNS/TLS,
HTTP status/content type, same-host redirects, challenge markers, forms and client endpoint evidence;
it did not use SaveFromIns, user cookies, login, browser tokens or challenge bypass. Every candidate
was blocked by a Cloudflare/browser-state or login/session boundary before a Reel submission, so no
candidate is `resolved` or `qualified` and no second confirmation sample was attempted. The temporary
probe was removed from both NL and the repository. `provider:preflight` and the offline portfolio now
contain the explicit candidate mappings and sanitized technical states. SaveFromIns remains the only
Instagram production route; this evidence-only batch does not create an adapter, host policy, rollout
rule, or deployment. See the [Work Item 56 record](work-item-56-instagram-provider-technical-batch.md).

### Work Item 57 — Instagram Provider batch 2

Work Item 57 tested the next owner-supplied batch from NL: SaveFrom.net's Instagram page, Collabstr,
IGExport, FastVideoSave and InDown. SaveFrom.net, Collabstr and IGExport exposed Cloudflare or
browser-token/storage boundaries before an anonymous request. FastVideoSave accepted one GET form
submission but returned no media. InDown returned HTTP 419 from its download form, so an anonymous
CSRF/session chain could not be established within the one-request limit. No candidate reached
`resolved` or `qualified`, and no second sample was attempted. The candidate mappings and sanitized
states are recorded in the [Work Item 57 record](work-item-57-instagram-provider-batch-2.md).

This is an evidence-only closeout: no Adapter, Delivery host policy, rollout rule, database change,
or production deployment was made. SaveFromIns remains the only Instagram production route. The
next provider batch must use new candidates or a demonstrably changed anonymous protocol and should
not repeat blocked candidates merely to increase request volume.

### Work Item 58 — Instagram API Provider technical batch

Work Item 58 tested three owner-supplied API candidates from NL using one primary public Reel each:
AHM7 AllDL, Prexzy APIs and experimental ClipLatch. AHM7 and ClipLatch timed out at the bounded
10-second limit. Prexzy's `igv2` response contained no media, its sequential `instagram` endpoint
timed out, and its `aiov2` endpoint returned one MP4 whose media host passed the HTTPS/public-DNS/
Range check. The second confirmation Reel did not complete, so Prexzy is recorded as
`technicalState=resolved` but not `qualified`. No exact response fixture or Adapter is committed
until two-sample success is established without guessing the Schema. See the
[Work Item 58 record](work-item-58-instagram-api-providers.md).

This remains evidence-only: no Delivery host policy, environment gate, rollout rule, database
change or production deployment was made. SaveFromIns remains the sole Instagram production route.

### Work Item 59 — Instagram Provider 技术验证（批次 3）

Work Item 59 从 NL VPS 对六个新候选执行了一次无凭据、无重试的协议级检查：EmbedSocial.jp、
ReelsVideo、Save-Free、AnonSaver、Snap-Insta 和 DLReel。ReelsVideo 与 Save-Free 暴露
Turnstile/验证码或浏览器态字段，AnonSaver 返回 Cloudflare 访问挑战；三者记录为
`technicalState=blocked`。Snap-Insta 的匿名表单请求返回 HTML 且没有可验证 MP4，EmbedSocial.jp
和 DLReel 仅返回页面而未发现可安全调用的公开解析协议，三者记录为 `technicalState=no-media`。

没有候选达到 `resolved` 或 `qualified`，所以没有执行第二 Reel 确认，也没有保存原始响应或完整
CDN 地址。临时探测脚本已从本机和 NL VPS 删除。本批次只更新了 preflight 映射、离线候选矩阵、
测试和证据记录，不创建 Adapter、Delivery Host policy、rollout rule、数据库变更或生产部署。
SaveFromIns 仍是唯一 Instagram 生产路线。详见
[Work Item 59 记录](work-item-59-instagram-provider-batch-3.md)。

### Work Item 60 — Instagram Provider 多维度技术验证

Work Item 60 从 NL VPS 对 VidsSave、FDown.vn、DownloadMedia.app 和 Bolta AI 执行网络、TLS、
HTTP、页面/客户端协议、真实解析与媒体 Range 的多维度验证。四站均可通过公开 DNS、TLS 1.3
和 HTTP 200 页面检查，但没有一个返回可由 TikDD 安全规范化并由客户端无 Cookie 直连下载的
MP4。

FDown 是本批次最接近可用的协议：页面匿名签发的临时 XSRF/session 可以调用同源
`POST /api/instagram/download`，实际字段通过 422 响应确认是 `url`，正确请求返回 HTTP 200
JSON 和两个同站资源；两个资源的无 Cookie Range 请求均返回 HTML，而不是 `206 video/*`，
因此记录为 `technicalState=no-media`。DownloadMedia 的 GET 表单提交没有返回媒体，VidsSave
和 Bolta AI 没有暴露可复现的公开下载协议，也都记录为 `no-media`。

本批次没有候选达到 `resolved` 或 `qualified`，不执行第二样本，不创建 Adapter、Delivery Host
policy、rollout rule、数据库变更或生产部署。SaveFromIns 仍是唯一 Instagram 生产路线。详见
[Work Item 60 记录](work-item-60-instagram-provider-multidimensional-validation.md)。

### Work Item 61 — Instagram client and edge-redirect validation

Work Item 61 excludes Provider-page handoff and reviews every previously supplied Instagram
candidate against two alternatives. Prexzy is the only candidate with both anonymous API CORS and
two successful NL media results, but the real browser call did not complete inside the 10-second
window. Coupling Web directly to a Provider would also bypass normalization, routing, attempt-ledger
and circuit-breaker boundaries, so browser-direct Provider API access is not being shipped.

A fixed-Provider, fixed-sample Cloudflare Worker prototype passed five local tests for authorization,
Instagram host validation, static media-host validation, fail-closed behavior and byte-free `302`
delivery. The Cloudflare runtime probe remains unverified because the Wrangler runtime dependency
could not be downloaded and the official Playground did not load within the test window. No Worker,
proxy, Adapter, rollout or production change was deployed. A production Edge Resolver requires a
new ADR covering one-use tickets, Provider/host policy, throttling, redaction and rollback. See the
[Work Item 61 record](work-item-61-instagram-client-edge-delivery-validation.md).

### Work Item 62 — Free Provider Lab and server-side protocol evidence

Work Item 62 adds an evidence-only Provider Lab for the owner-supplied Prexzy, AHM7, Cobalt,
TikTok Downloader Worker, ClipX, PostVault, ClipLatch, TikWM, AnyDownloader and ReClip candidates.
Remote checks are sequential and low-frequency with a ten-second timeout, public-DNS/HTTPS and
redirect validation, and a bounded media Range probe. Sample URLs, response bodies, cookies,
tokens, titles, authors and complete CDN URLs are never persisted or printed. A 429, challenge or
upstream 5xx stops that candidate without an automatic retry.

The NL run found no new two-sample `qualified` candidate: Cobalt and TikWM were blocked by access
challenges, the TikTok Downloader Worker and PostVault returned transient upstream errors, and
ClipX was only reachable without a confirmed active endpoint. Previous Prexzy, AHM7 and ClipLatch
evidence remains unchanged and does not qualify an adapter. AnyDownloader and ReClip were reviewed
only as local Docker candidates; both download and store media on the server, so they do not fit
TikDD's redirect-only path. Local Docker Desktop was unavailable during this batch, and neither
source was built or started.

The code-owned lab catalog, sanitized probe tests, preflight mappings and offline portfolio records
are documented in the [Work Item 62 record](work-item-62-free-provider-lab.md). This closes as
evidence-only: no adapter, Delivery host policy, rollout rule, database change, Admin lifecycle
change or production deployment. SaveFromIns remains the sole Instagram production route; future
provider work must present a demonstrably server-callable anonymous protocol or a separately
approved isolated yt-dlp/FFmpeg design.

### Work Item 63 — Non-Instagram platform Provider validation

Instagram Provider research is paused. Work Item 63 used the six owner-supplied public samples for
Facebook, Vimeo and Pinterest to exercise the existing DLPanda adapter from NL VPS. All six samples
hit `provider_challenge` at the DLPanda request boundary before any media request, normalized result
or Delivery candidate was available. The common failure across three platforms and two samples per
platform indicates an access boundary at DLPanda/NL, not a platform-specific parser defect. No
challenge bypass, login, cookie, browser state or full media download was attempted.

No new adapter, Host policy, rollout rule, environment gate, database or production change was made;
the existing DLPanda capabilities remain resolution-only/unverified and all production routes are
unchanged. The evidence and cleanup record are in the [Work Item 63 record](work-item-63-multiplatform-provider-validation.md).

The next stage is a consolidated non-Instagram candidate batch, prioritizing genuinely new free
Providers for Facebook, Vimeo and Pinterest. SocialKit and SaveAPI remain deferred until a separate
commercial-API review covers official protocol, terms, pricing, quotas, secret injection and
rollback.

### Work Item 74 — Facebook Beta productization and bounded dual routing

Work Item 74 productizes the already audited Facebook route without changing its transport
boundary. FDown Isuru remains primary and SocialDownloader remains the unique NL secondary route;
the public homepage and starter metadata now describe Facebook as Beta, while sitemap and stable
platform pages remain unchanged. The Admin route workspace continues to expose the exact provider,
allocation, gate, circuit and fallback projection without adding persistence or operator audit
fields.

SocialDownloader keeps the reviewed `socialdownloader-space-facebook-media-v1` policy and
`browserHandoff=navigate`. A fresh low-frequency protocol probe did not establish a repeatable CORS
and browser-save contract, so no `cors-download` policy is introduced and no automatic-save claim is
made. The one-use Delivery redirect remains byte-free and Provider-page handoff remains forbidden.
See [Work Item 74](work-item-74-facebook-beta-productization.md).

### Work Item 64 — Facebook free Provider candidate batch

Work Item 64 tested the owner-supplied `fdown.net`, `fdownloader.vn` and `fget.io` candidates from
NL VPS using the bounded Provider Lab. `fdown.net` returned HTTP 403 with an access challenge.
`fdownloader.vn` exposed a same-origin `POST /api/download` request with a URL field, but both
public Facebook samples returned HTTP 419 JSON and no media, indicating an anonymous CSRF/session
boundary. `fget.io` was reachable but exposed no safe public parsing endpoint; only static page
assets were observed. No candidate reached `resolved` or `qualified`.

The test input and protocol inspection scripts were temporary and removed after the run. No response
body, Cookie, Token, Provider page or CDN URL was persisted. The three candidates are recorded in
the offline Provider portfolio as blocked/no-media evidence. No adapter, Host policy, rollout rule,
environment gate, database change or production deployment was made. Existing DLPanda, Facebook,
X, TikTok and Instagram production states remain unchanged.

## Definition of done for every new adapter

1. Compliance owner and upstream terms review are documented.
2. Manifest and platform capability matrix are validated at startup.
3. Sanitized success and failure fixtures cover every mapped error class.
4. Contract, timeout, cancellation, SSRF/redirect, and secret-leak tests pass.
5. Scheduled canaries, metrics, circuit thresholds, and a rollback flag exist.
6. The adapter launches disabled and is promoted gradually by platform and region.

### Work Item 65 — mixed free Provider technical batch

Work Item 65 tested four owner-supplied candidates from the NL VPS using protocol evidence rather
than page claims. Instagram Video Downloader (Vercel) exposed a form-encoded `POST /api` call but
the endpoint returned HTTP 404 HTML. ReelSaver.fun returned HTTP 422 JSON without media. ViDown's
separate API origin returned HTTP 403 for Instagram and timed out for Facebook. These three are not
usable for a TikDD route in the observed access boundary.

FDown Isuru exposed an anonymous JSON `POST /download` protocol. Both existing Facebook samples
returned HTTP 200 and four media resources each passed public-DNS and bounded Range validation on
the `fbcdn.net` suffix. It is recorded as `technicalState=resolved`, not production-qualified:
fixtures, a tolerant parser, manifest, Delivery Host policy and browser handoff still need review.
See the [Work Item 65 record](work-item-65-provider-candidate-batch.md). No production state changed.

### Work Item 66 — FDown Isuru Facebook Beta adapter

Work Item 66 implements the first Facebook candidate with repeatable anonymous protocol evidence.
The adapter uses one bounded JSON `POST /download` request, tolerant parsing of the observed
`video_info`/`available_formats` response, typed terminal versus retryable failures, and no Cookie,
login or challenge bypass. Only MP4 resources on the reviewed `fna.fbcdn.net` suffix are encrypted
as Delivery redirect candidates; the public result remains URL-free.

The Provider is registered in Worker, API diagnostics and Admin route previews behind three
default-off gates: `ENABLE_FDOWN_ISURU_PROVIDER`, `FDOWN_ISURU_TERMS_APPROVED` and
`FDOWN_ISURU_DELIVERY_AUDIT_APPROVED`. Sanitized success, private, unavailable, rate-limit,
challenge, no-media and malformed fixtures plus Host/redirect tests are included. The adapter is
not yet production-enabled or deployed; browser Delivery verification and rollout approval remain
the next release step. See [Work Item 66](work-item-66-fdown-isuru-facebook-beta.md).

### Work Item 67 — FDown Isuru Facebook 下载修复

Work Item 67 repairs the first FDown delivery failure observed from NL. Real successful responses
contained public MP4 resources on ordinary `*.fbcdn.net` subdomains, while the previous adapter
accepted only `*.fna.fbcdn.net`; candidates were therefore discarded before Delivery. Versioned
policy v2 now accepts real `fbcdn.net` subdomains while retaining v1 for legacy tickets and the
existing HTTPS/public-DNS/redirect/one-use checks. Facebook jobs make one FDown request per task,
queue-level replay is disabled for this Provider, and internal diagnostics contain only sanitized
counts and timing. No public contract, database, Admin or other Provider state changes. See
[Work Item 67](work-item-67-fdown-facebook-repair.md).

### Work Item 68 — FDown runtime configuration binding

The first Work Item 67 browser check did not invoke FDown because the Worker retained the previous
environment snapshot and all three FDown gates were false. Work Item 68 adds the release-env-bound
`worker-config-apply` operation, force-recreates only the Worker, and verifies the configuration
revision and FDown gates inside the running container before rollout. It records the event as a
runtime binding failure rather than Provider evidence; FDown parsing and Delivery policy v2 remain
unchanged until a real Provider attempt is observed. See
[Work Item 68](work-item-68-provider-runtime-config-binding.md).

### Work Item 69 — FDown thumbnail and client save

Work Item 69 restores FDown's reviewed `*.xx.fbcdn.net` thumbnail and adds an optional Delivery
`browserHandoff` strategy. FDown v2 uses a bounded credential-free browser CORS fetch and Blob
save so media bytes travel from the user's browser to Meta CDN; Delivery remains a one-use 302
and never proxies media. Failed saves offer an explicit fresh-ticket playback fallback without
replaying the Provider. Other Providers retain navigation, and production FDown rollout/gates
remain unchanged pending a separately authorized deployment. See
[Work Item 69](work-item-69-fdown-thumbnail-client-save.md) and
[ADR-0034](architecture/adr/0034-fdown-thumbnail-client-save.md).

### Work Item 72 — SocialDownloader Facebook secondary routing

Work Item 72 将 Work Item 71 中 Facebook 两个可重复样本的 SocialDownloader 证据落到一个
默认关闭的适配器和版本化 Delivery policy。FDown Isuru 保持高优先级；只有可回退的上游
失败才顺序尝试 SocialDownloader，每个任务最多一次 Provider 请求，422/no-media、私有和
不支持内容不触发更低级路由。Delivery 仅允许精确的
`www.socialdownloader.space/api/video`，仍使用一次性票据和 302，不由 NL VPS 读取媒体。
`ENABLE_SOCIALDOWNLOADER_PROVIDER`、`SOCIALDOWNLOADER_TERMS_APPROVED` 和
`SOCIALDOWNLOADER_DELIVERY_AUDIT_APPROVED` 默认均关闭。X/TikTok 虽已补充一次协议样本，仍因
缺少浏览器交付审计保持 Lab-only；Instagram、YouTube 不加入。详见
[Work Item 72](work-item-72-socialdownloader-secondary-routing.md) 和
[ADR-0035](architecture/adr/0035-socialdownloader-secondary-routing.md)。

### Work Item 71 — 多平台免费 Provider 技术资格验证

Work Item 71 对 SocialDownloader、Social Media Downloader、Instagram Video Downloader、
ReelSaver、Gram Grabberz、FacebookOne 和 ReelDown 执行了协议级被动检查及受限主动矩阵。
SocialDownloader 的 X、Instagram、TikTok 和 Facebook 主样本能返回 MP4，但均为 Provider
自有流式地址；Facebook 第二样本也成功，Instagram 第二样本返回 422，因此没有 direct-CDN
或透明 302 的可生产候选。YouTube 主样本超时，未继续请求确认样本。其他候选分别被
RapidAPI 密钥依赖、429、404/422、挑战或网络不可达阻塞/延后。

本批次共发出 15 个受限请求，低于 55 请求预算；没有下载完整媒体，没有使用账号、Cookie、
验证码或 Provider 页面接力。Provider Lab 已升级为 schema 2 的按平台 `activeEndpoints`，
并强制矩阵平台白名单、顺序执行、单媒体 1 KiB Range 和脱敏输出。证据详见
[Work Item 71 记录](work-item-71-multiplatform-provider-qualification.md)。

本项不创建 Adapter、Delivery Host Policy、数据库迁移、门禁、rollout rule 或生产部署。
SocialDownloader 仅保留为后续服务器代理风险评审的条件候选；现有 X、TikTok、Instagram、
Facebook 生产 Provider 和 Admin/calibration 状态不变。

### Work Item 73 — SocialDownloader Facebook 生产资格审计与受控上线

Work Item 73 follows the merged `main@774491d` baseline and closes the operational gap left by
Work Item 72. It first deploys the default-off code with the existing Facebook route unchanged,
then audits the Provider-owned `/api/video` stream through the one-use Delivery redirect and a
real browser. The audit covers redirects, MIME, Range, expiry, Content-Disposition/CORS and save
behavior; it must not turn TikDD into a media proxy or expose the Provider page. The release
script now verifies both FDown Isuru and SocialDownloader gate triplets during the isolated
Worker configuration apply.

Only after two one-shot browser checks pass may the owner enable the three SocialDownloader gates
and create the unique `socialdownloader-space/facebook/nl` rollout rule. The steady-state route
remains `FDown Isuru → SocialDownloader`; a temporary SocialDownloader-first policy is used only
for the owner-controlled audit and is removed immediately afterward. A failed audit disables the
rollout and gates without changing existing X, Instagram, TikTok, FDown, Admin or calibration
state. See [Work Item 73](work-item-73-socialdownloader-facebook-production-audit.md) and
[SocialDownloader Provider notes](providers/socialdownloader.md).

### Work Item 75 — Multi-platform Provider routing and Facebook Beta closeout

Work Item 75 models SocialDownloader as one Provider with independent Facebook, X, TikTok,
Instagram, and YouTube capabilities. Rollout rules, circuits, Delivery policies, and Admin health
remain keyed by `provider/platform/region`. Only Facebook is delivery-verified and active in
production; the other capabilities remain Lab-only until their own two-sample and browser handoff
evidence is complete.

Because the hosted service can rate-limit the NL egress IP across platforms, the Worker applies a
shared fail-fast concurrency/interval budget and honors bounded `Retry-After` cooldowns. Admin Beta
Health now includes Facebook while remaining a sanitized read-only aggregate. The four manually
verified Facebook samples close the operational acceptance evidence; Facebook remains Beta and
outside the sitemap. See the [Work Item 75 record](work-item-75-multiplatform-provider-routing.md)
and [ADR-0036](architecture/adr/0036-multi-platform-provider-routing.md).

### Work Item 76 — SocialDownloader X/TikTok secondary routing

Work Item 76 converts the existing NL protocol evidence for SocialDownloader X and TikTok into
independently gated secondary capabilities. X remains behind the existing approved X route; TikTok
keeps `SnapTik Monster → TikCD` ahead of SocialDownloader. Each capability has its own versioned
Delivery policy, rollout tuple, circuit and rollback decision even though both use the reviewed
`www.socialdownloader.space/api/video` stream.

The Worker now separates `SOCIALDOWNLOADER_APPROVED_PLATFORMS` from
`SOCIALDOWNLOADER_DELIVERY_VERIFIED_PLATFORMS`; both default to `facebook`, and the latter must be
a subset of the former. This prevents a new image from creating X/TikTok traffic before the
platform-specific browser handoff audit. A platform rollback removes only that platform from both
lists and disables its rollout rule. Instagram and YouTube remain Lab-only, Facebook remains the
active Beta secondary route, and the shared request budget/Retry-After protection applies across
all SocialDownloader platforms. See the [Work Item 76 record](work-item-76-socialdownloader-x-tiktok-routing.md)
and [ADR-0037](architecture/adr/0037-socialdownloader-platform-activation.md).

### Work Item 77 — SocialDownloader production route closeout

Work Item 77 records the owner-observed local-browser handoff for X and prepares the existing
SocialDownloader X capability as the sequential fallback after SSSTwitter. The NL VPS is not used
as a media-download probe: a server-side 403 can coexist with a successful user-browser download
because Delivery remains a one-use 302 to the Provider stream.

TikTok received one isolated browser handoff check. SnapTik Monster and TikCD were temporarily
disabled only for that check and restored immediately afterward. The resolve returned a format,
but the Download action was rejected as unavailable for secure Delivery, so the SocialDownloader
TikTok rule was disabled and TikTok was removed from both runtime lists. TikTok remains Lab-only;
Facebook and X remain active, while Instagram and YouTube stay Lab-only. No adapter, public
contract, database, Host policy, media proxy, sitemap or calibration change is included. See the
[Work Item 77 record](work-item-77-socialdownloader-production-closeout.md).

### Work Item 78 — Multi-platform route operations pulse

Work Item 78 adds a compact read-only `平台路由体温` view to the Admin Providers workspace. It
reuses the sanitized effective route plan, route health summaries, and persisted Beta aggregates to
show each platform's active primary/fallback chain, sample count, weighted success/fallback rates,
and latest observation. Missing samples remain `等待自然流量`; disabled capabilities remain
`当前无生产路线`.

This slice adds no Provider request, public endpoint, database migration, rollout change, Host
policy, media path, or second routing authority. SocialDownloader/TikTok stays disabled and
Lab-only; X, Facebook, Instagram, and the TikTok SnapTik → TikCD chain retain their existing
production state. See the [Work Item 78 record](work-item-78-route-operations-pulse.md).
### Work Item 79 — Pinterest / Vimeo Provider expansion

Work Item 79 is the next bounded free-Provider batch after the route operations pulse. The
protocol review selected Pinterest as the only current Beta candidate: the anonymous
`pinterest-videodownloader.com/api/pin` endpoint produced repeatable direct `v1.pinimg.com`
MP4 resources for two public Pins, and the media host passed 1 KiB Range/MIME checks. Its
adapter, exact redirect policy and three activation gates are implemented but remain default-off
until the owner-authorized production browser handoff is complete.

The supplied Vimeo candidates are deferred: MediaFetcher and ClipSave produced no media, WhiteHole
had no public extract endpoint, TryUnsora exposed a login boundary, and SocialDownloader was
challenged. A supplemental retest added SnapFetchr, ReelsDownloader.in, SavePanda and SnapVideo:
SnapFetchr exposed only a Provider-side proxy handoff, ReelsDownloader requires an integration
credential (and its web surface loads Turnstile), while SavePanda and SnapVideo did not expose a
callable anonymous resolver in the bounded public surface. No Vimeo adapter, sitemap entry,
Provider-page handoff or media proxy is introduced.
Existing X, Instagram, TikTok, Facebook, Admin and calibration state remains unchanged. See
[Work Item 79](work-item-79-pinterest-vimeo-provider-beta.md),
[ADR-0038](architecture/adr/0038-pinterest-videodownloader-direct-cdn.md).

### Work Item 80 — Pinterest Beta production launch and platform status alignment

Work Item 80 aligns the catalog and bilingual home-page/starter copy with the reviewed Pinterest
capability. Pinterest is now classified as `experimental` and presented as a public Beta, while its
adapter and exact `v1.pinimg.com` redirect policy remain behind the three existing activation gates
until the owner-authorized production browser handoff. The release uses the fixed small-batch loop:
GitHub-built immutable images, backup, health check, two real Pin downloads, and a 10-minute watch.

The code does not add a Pinterest landing page or sitemap entry, public API, database migration,
media proxy, or new routing authority. Vimeo remains deferred, and X, Instagram, TikTok, Facebook,
Admin, and calibration keep their existing platform-specific state. See the
[Work Item 80 record](work-item-80-pinterest-beta-launch.md).

### Work Item 81 — Pinterest schema repair and Beta status closeout

The first controlled Pinterest launch was rolled back after the provider returned an oEmbed-style
`rich` response that the adapter rejected; the same task also revealed that the generic queue
budget replayed the provider three times. Work Item 81 accepts the observed rich/video shape,
keeps optional metadata nullable, limits Pinterest to one Provider execution per submission, and
removes the disabled capability from public Beta copy until direct browser evidence is complete.
It also makes the production release script pass the configured host memory/Swap thresholds into
each stage gate. No media proxy, Host-policy expansion, database migration, sitemap entry, or
change to existing platform routes is included. Pinterest remains Experimental and fail-closed
until two one-shot public samples succeed through TikDD Delivery.

### Work Item 82 — SaveVideo、VidDown、DownBot 多平台 Provider 技术资格验证

Work Item 82 records a bounded protocol review of three newly proposed multi-platform services.
The Lab keeps candidate landing pages separate from per-platform `activeEndpoints`, so a hosted
service's marketing list cannot create a route for every platform automatically. The owner has
now confirmed successful browser use on all three sites. Two bounded NL replays using the supplied
Vimeo samples promoted VidDown to repeatable `resolved`: its anonymous page-token flow returned MP4
candidates and Vimeo CDN Range responses for both samples. SaveVideo still returns an HTML error
from NL, while DownBot's correct JSON request returns HTTP 400 without a job. VidDown is now the
sole lead for the next adapter work; all three remain deferred and production-disabled until
fixture, adapter, Delivery and browser evidence are complete.

No adapter, Delivery Host Policy, gate, rollout, database, public page, sitemap, or production
traffic changes are included. See [Work Item 82](work-item-82-multiplatform-provider-qualification.md).

### Work Item 83 — VidDown Vimeo adapter and gated Beta preparation

Work Item 83 implements the first Vimeo adapter from the Work Item 82 evidence. VidDown uses an
anonymous page-token flow and returns tolerant `data.links[]` MP4 parsing for exact
`player.vimeo.com` media targets; `i.vimeocdn.com` thumbnails are optional. The older evidence
description of `vimeocdn.com` is corrected by the latest exact-host probe. Delivery policy,
Worker/API/Admin registration, preflight and release-script checks are present, but all three
VidDown gates and the `viddown-net / vimeo / nl` rollout tuple remain disabled.

This item deliberately does not mark Vimeo stable, add sitemap content, or deploy production. A
future release must separately audit browser handoff/save behavior; a 302 that opens a Vimeo player
is not proof of a saved file. SaveVideo and DownBot remain deferred candidates, and existing X,
Instagram, TikTok, Facebook, Pinterest, Admin and calibration state is unchanged. See [Work Item
83](work-item-83-viddown-vimeo-beta.md) and [ADR-0039](architecture/adr/0039-viddown-vimeo-direct-cdn.md).

### Work Item 84 — VidDown Vimeo handoff diagnostic closeout

The first NL recheck returned no media because VidDown had changed its anonymous token flow and the
page exceeded the former adapter response bound. That run is retained as a historical protocol-drift
diagnostic; the adapter's bounded error classification remains unchanged. See [Work Item 84](work-item-84-viddown-vimeo-handoff.md).

### Work Item 85 — VidDown dynamic token repair and Vimeo Beta validation

Work Item 85 updates the adapter to prefer VidDown's strictly validated inline dynamic token, retain
the legacy endpoint as a bounded fallback, and read the current page within a 256 KiB limit. The
repaired flow was reproduced against both reviewed Vimeo samples with loader success and MP4
candidates. Production gates and rollout remain disabled until the browser handoff/save audit,
exact-SHA image deployment, and two one-attempt downloads complete. Vimeo remains Experimental/Beta
and is not added to the sitemap. See [Work Item 85](work-item-85-viddown-vimeo-token-repair.md).

### Work Item 86 — VidDown dynamic token and challenge-chain repair

The first authorized production browser validation after Work Item 85 reached
VidDown once and returned `provider_challenge`; the route was immediately
disabled and the second sample was not submitted. Work Item 86 adds internal,
sanitized phase diagnostics and tightens inline-token parsing, legacy fallback boundaries,
and short-lived request-chain cookie merging. It does not bypass challenges,
change Delivery, add a proxy, or alter existing provider traffic. VidDown stays
disabled until a bounded NL canary and two sequential browser downloads pass.
See [Work Item 86](work-item-86-viddown-challenge-repair.md).

### Work Item 87 — VidDown landing challenge false-positive repair

The authorized Work Item 86 production window produced three one-attempt failures at the VidDown
landing phase. Each response was HTTP 200 HTML with the same size as the previously successful
protocol page, and none reached token selection or the loader API. The generic challenge detector
was treating static Cloudflare/Turnstile library references as an active interstitial.

Work Item 87 keeps the shared default behavior for other Providers and gives VidDown a structural
classifier: HTTP 403 remains blocked, while HTTP 200 requires document-level access-denied or
Cloudflare interstitial evidence. Structural challenge evidence still wins when a token is present;
otherwise a valid inline token is accepted when the normal page loads challenge-related libraries.
Sanitized diagnostics now record a bounded reason enum and cookie
presence only. Production stays at rollout revision 4 with zero allocation and all VidDown gates
closed until the repaired exact image passes one bounded NL canary and two sequential owner browser
downloads. See [Work Item 87](work-item-87-viddown-challenge-classifier.md) and the
[ADR-0039 addendum](architecture/adr/0039-viddown-vimeo-direct-cdn.md#challenge-classifier-addendum-work-item-87).

### Work Item 88 — Admin growth truth and workspace refinement

Work Item 88 fixes two owner-console trust gaps before further Provider expansion. Google Analytics
and AdSense now show draft versus active-snapshot state, use the existing publication command, load
once from the localized Web layout, and expose the published AdSense account through bounded
metadata and `/ads.txt`. Download reporting now separates tasks, Provider attempts, tickets,
redirect validation, and browser handoff instead of presenting unlike events as completed downloads.

Admin is reorganized into five readable single-owner workspaces, with a dedicated Downloads and
traffic view, dynamic platform rows from Provider manifests, larger type, tighter information
density, and low-frequency recovery controls collapsed in Settings. No audit workflow, database
migration, Provider traffic change, media proxy, or production activation is part of this item. See
[Work Item 88](work-item-88-admin-growth-truth-ui.md) and the
[ADR-0028 addendum](architecture/adr/0028-code-owned-google-site-integrations.md#activation-truth-addendum--work-item-88).

### Work Item 89 — Production operations and route closeout

Work Item 89 accepts the Work Item 88 Admin and Google integration behavior against production
facts, reconciles the download funnel with PostgreSQL, and removes empty capability-only cards from
the event-focused Downloads workspace. It also makes the Admin API and Worker share the same
validated SocialDownloader platform boundary so the control-plane manifest matches the live
`facebook,x` configuration.

The current route order is frozen by tests as SSSTwitter → SocialDownloader for X, SaveFromIns for
Instagram, SnapTik Monster → TikCD for TikTok, FDown Isuru → SocialDownloader for Facebook, and
VidDown for Vimeo. The owner-authorized production window then enabled Pinterest at full allocation
on the existing unique revision-3 rule. Two public Pins each produced one Provider attempt and a
validated `206 video/mp4` response from the exact reviewed `v1.pinimg.com` host; the circuit remained
closed and the core services remained healthy. Pinterest stays Experimental/Beta and outside the
sitemap. See [Work Item 89](work-item-89-production-operations-route-closeout.md).

### Work Item 90 — Multi-platform Beta productization and support truth

Work Item 90 aligns the six currently usable production platform families before another Provider
expansion batch. Facebook and Vimeo move from `planned` to `experimental`; Pinterest remains
experimental and TikTok remains the only stable platform. The code-owned bilingual content set adds
noindex Facebook, Vimeo, and Pinterest pages, while the release-owned homepage and shared copy name
all six supported platforms. Only the homepage and TikTok remain sitemap-eligible.

Admin gains a compact read-only support-truth ledger derived from existing sanitized catalog,
route, natural-event, content, and SEO models. It highlights cross-authority drift without probing a
Provider, changing traffic, or claiming that a browser handoff proves a saved file. This batch adds
no public API, migration, Provider, Delivery mode, rollout, gate, or calibration change. See
[Work Item 90](work-item-90-multiplatform-beta-productization.md).

### Work Item 91 — Instagram recovery and bounded fallback decision

Work Item 91 responds to a seven-day window with no successful SaveFromIns attempts. Production
containment CAS-disables only the Instagram/NL rule at revision 16. The adapter now distinguishes
explicit upstream failures from schema drift, records only bounded structural diagnostics, accepts
missing optional quality, and uses one Provider execution per Instagram task. The existing Delivery
host policy and public contracts remain unchanged.

A current two-sample SocialDownloader Instagram recheck produced one reviewed 206 MP4 stream and
one timeout, so it remains Lab-only and no fallback rule or policy is created. Instagram reopens
only after the exact GitHub image passes two sequential one-attempt browser downloads. See
[Work Item 91](work-item-91-instagram-recovery.md) and
[ADR-0040](architecture/adr/0040-instagram-single-attempt-recovery.md).

### Work Item 92 — SaveFromIns latest strategy and latency recovery

Current public protocol checks show that SaveFromIns still returns a direct top-level MP4 for the
supported Reel path, while its UI also has a separate asynchronous `resource_content`/SSE flow for
popup resources. Four bounded samples passed the existing reviewed CDN boundary, but one valid parse
required approximately twenty seconds; the previous ten-second TikDD timeout caused false
`provider_timeout` failures. Work Item 92 raises only the SaveFromIns manifest timeout to 25 seconds,
keeps one execution and the 30-second route deadline, prefers direct resources, and adds sanitized
header/body timing. It does not add Provider-page handoff, async SSE delivery, a media proxy, or a
new host policy. At that historical point Instagram remained disabled pending the next release
validation. See [Work Item 92](work-item-92-savefromins-latency.md) and
[ADR-0041](architecture/adr/0041-savefromins-direct-first-latency-boundary.md).

### Work Item 93 — SaveFromIns single-attempt deadline alignment

The exact Work Item 92 deployment produced one 25-second `provider_timeout`; containment disabled
the rollout and gates before any second request. A later single no-retry NL diagnostic returned the
reviewed direct-first success shape in about five seconds, so Work Item 93 treats the event as
intermittent upstream latency rather than a parser or Delivery defect. It extends SaveFromIns to
40 seconds, Instagram routing to 45 seconds, and Web polling to 60 seconds while keeping every
Instagram task single-attempt. Other platform route budgets are unchanged. See the
[Work Item 93 record](work-item-93-savefromins-single-attempt-deadline.md) and
[ADR-0042](architecture/adr/0042-instagram-single-attempt-deadline.md).

### Work Item 94 — Production metrics and route-health closeout

Work Item 94 is the next consolidated maintenance release after the Instagram recovery. It fixes
the read-only Admin aggregate so cleanup-expired tasks with a retained normalized result or error
remain counted as successful or failed outcomes; only tasks with neither payload are genuine
uncompleted expirations. It also exposes the sanitized half-open recovery count in the existing
route view so an operator can distinguish a waiting recovery probe from an open circuit.

The change does not add a migration, Provider request, route, retry, Delivery mode, or rollout
authority. Existing six-platform routing and the enabled SaveFromIns/Instagram/NL revision 23 rule
remain unchanged. Production verification compares the Admin aggregate with direct PostgreSQL
results and checks container/rollout health without synthetic Provider traffic. See the
[Work Item 94 record](work-item-94-production-metrics-route-closeout.md).

### Work Item 95 — Low-traffic circuit recovery and operational closeout

Work Item 95 is the grouped follow-up to the metrics correction. The production health policy is
versioned as `production-low-traffic-v2` and closes a half-open route after one successful natural
probe, matching the project's small request volume. The single probe lease, bounded cooldowns,
failure thresholds, sequential fallback, no-retry Provider boundaries, rollout allocations, and
gates remain unchanged. Cache hits and synthetic release checks are explicitly excluded from health
evidence.

Admin now makes a zero-count half-open route readable as waiting for a natural recovery probe. The
release adds no migration, Provider adapter, public endpoint, route policy, or calibration activity.
Production application must use the official release path and verify the Worker-loaded policy before
waiting for the next distinct natural request. See the [Work Item 95 record](work-item-95-low-traffic-circuit-recovery.md)
and [ADR-0043](architecture/adr/0043-low-traffic-circuit-recovery.md).

### Work Item 97 — Production truth repair and secondary-provider qualification

Work Item 97 fixes a production-readiness defect in the read-only Beta aggregate. The task-status
query now computes cleanup-aware terminal state in a CTE before grouping, so PostgreSQL accepts the
query and Admin/`pnpm beta:report` can again be compared with the retained task, Provider-attempt,
and Delivery records. No migration, endpoint, Provider capability, rollout, or Delivery mode is
added.

The existing SocialDownloader Instagram capability was rechecked from NL with two sequential
anonymous requests. Both returned HTTP 403 without a media resource, so it does not qualify as an
Instagram fallback. SaveFromIns remains the only Instagram production route; its request budget
and current rollout are unchanged. Previously rejected Vimeo and Pinterest candidates are not
retested. A future secondary route still requires two public samples, direct/transparent Delivery
evidence, and an independent Provider/platform/region rollout rule.

See the [Work Item 97 record](work-item-97-operability-provider-redundancy.md).

### Work Item 98 — xHamster hidden homepage promotion and public Beta page

Work Item 98 adds explicit xHamster recognition and a disabled-by-default LocoLoader adapter for
public links. The adapter uses the upstream landing cookie and dynamic form key, accepts only
reviewed HTTPS `*.xhcdn.com` MP4 resources, and performs one bounded attempt because the free
upstream route is quota-limited. Delivery remains a normal one-time redirect and never exposes the
upstream URL in public results.

At that release the bilingual xHamster page was directly reachable but noindex. Work Item 108 and
ADR-0049 supersede that historical stable-only rule: the homepage still does not promote xHamster,
while its dedicated localized page may be indexed only after the same production-route, delivery,
content, and publication gates as every other Beta platform. See
[Work Item 98](work-item-98-xhamster-locoloader.md), [ADR-0044](architecture/adr/0044-xhamster-beta-nonindexable.md),
and [ADR-0049](architecture/adr/0049-route-qualified-multilingual-seo.md).

### Work Item 99 — LocoLoader low-quota multi-platform routing

Work Item 99 adds the shared Redis extraction budget for the existing LocoLoader adapter. The NL
Worker fleet reserves at most two anonymous extraction POSTs per six-hour window by default, keeps
one in-flight lease, spaces calls by one second, and never returns a consumed token. Queue replay is
disabled; a locally exhausted budget is a typed fallback-eligible failure and does not call the
upstream. The values are environment configuration, not per-user limits or quota bypass controls.

The manifest now describes xHamster, X, TikTok, and Facebook as separate capabilities. Only
xHamster is approved and Delivery-verified; the other capabilities have no Delivery mode or host
policy and remain Lab-only until independent protocol fixtures and browser Delivery evidence are
complete. Existing platform Providers retain their priority, and no new production rollout rule,
database migration, public contract, SEO surface, or media proxy is introduced. See [Work Item 99](work-item-99-locoloader-low-quota-routing.md)
and [ADR-0045](architecture/adr/0045-locoloader-shared-extraction-budget.md).

### Work Item 100 — 9xBuddy xHamster primary route

Work Item 100 adds 9xBuddy as a disabled-by-default xHamster Provider candidate above the
quota-limited LocoLoader route. The adapter follows the current dynamic bootstrap, token, signed
extract, conversion, and progress protocol; it prepares one MP4 artifact near 720p and returns a
one-time Delivery redirect to the exact `ab.9xbud.com` host. TikDD and the NL VPS do not proxy
media bytes, and Provider URLs, tokens, signatures, and conversion descriptors remain internal.

The 9xBuddy route has a 90-second xHamster timeout floor, one in-flight request, and a two-second
minimum spacing. Queue replay is disabled. Dailymotion is manifest-visible Lab capability only
until a separate two-sample Delivery audit. The existing LocoLoader xHamster route remains the
sequential fallback with its shared two-extraction/six-hour budget. Production enablement requires
two distinct public xHamster browser downloads after CI, exact-SHA image verification, backup, and
an explicit `9xbuddy / xhamster / nl` rollout rule. See [Work Item 100](work-item-100-9xbuddy-xhamster-primary.md)
and [ADR-0046](architecture/adr/0046-9xbuddy-xhamster-provider-artifact.md).

### Work Item 101 — 9xBuddy bootstrap challenge classification and xHamster fallback

Work Item 101 fixes a false-positive 9xBuddy bootstrap challenge: the normal landing bundle
contains the literal `challenge-platform` string, which the generic response classifier previously
treated as an access challenge before parsing `window.__INIT__`. The adapter now uses a
bootstrap-aware landing classifier, records only redacted bootstrap/content-type diagnostics, and
keeps real 403/Turnstile/blocked pages fail-closed. The 9xBuddy primary route, exact artifact host
policy, one-attempt queue boundary, and conversion limits are unchanged.

After the adapter fix, the existing LocoLoader xHamster capability may be activated as the bounded
priority-480 fallback under its shared two-extraction/six-hour budget. It requires its own gates and
unique `locoloader / xhamster / nl` rule; no other platform is enabled. See [Work Item 101](work-item-101-9xbuddy-bootstrap-challenge-fix.md).

### Work Item 102 — Public Origin binding repair

The production outage affecting xHamster, TikTok, and Instagram submissions was traced to a shared
`WEB_ORIGIN=http://web:3000` value being used for browser CORS. The browser rejected the preflight,
so no new resolve task or Provider attempt was created; this was not a simultaneous Provider
failure. API and Delivery now prefer the explicit `TIKDD_WEB_PUBLIC_ORIGIN`, while Admin content
revalidation may use `ADMIN_CONTENT_WEB_ORIGIN` on the private Compose network. Production release
validation rejects a missing, non-HTTPS, or internal public Origin. Provider gates, rollout rules,
task contracts, and media delivery behavior remain unchanged. See [Work Item 102](work-item-102-public-origin-binding.md)
and [ADR-0047](architecture/adr/0047-public-web-origin-binding.md).

### Work Item 103 — 9xBuddy empty-extract recovery

Production evidence after the public-Origin repair showed three xHamster tasks reaching 9xBuddy
but receiving HTTP 200 extraction envelopes with zero formats. The adapter incorrectly labeled
that ambiguous upstream result as `unsupported_url`, displayed a private/removed/unsupported
message, and had no eligible secondary route. Work Item 103 classifies the empty envelope as a
transient Provider failure, retries only `/extract` once inside the existing bounded execution,
and preserves the `9xbuddy -> locoloader` sequential route. Explicit content errors remain
terminal, queue replay stays disabled, and no Delivery or public contract boundary changes. See
[Work Item 103](work-item-103-9xbuddy-empty-extract-recovery.md).

### Work Item 104 — 9xBuddy dynamic descriptor repair

Work Item 104 restores the xHamster primary route after 9xBuddy changed the descriptor envelope to
hex-encoded reversed Base64 ciphertext. TikDD now recognizes that current encoding before applying
the unchanged bootstrap-derived cipher key and retains the earlier binary-reversal envelope as a
bounded compatibility path. Only a transient empty formats array receives one in-execution retry;
deterministic token, MP4, encoding, decrypt, and path failures do not repeat upstream work.

The same item corrects exhausted LocoLoader shared capacity to remain retryable and presents a
provider-capacity message instead of an unsupported-content message. Provider priority, the exact
9xBuddy artifact host, one-time Delivery redirects, queue replay, public contracts, persistence, and
SEO status remain unchanged. See [Work Item 104](work-item-104-9xbuddy-descriptor-repair.md) and
[ADR-0046](architecture/adr/0046-9xbuddy-xhamster-provider-artifact.md).

### Work Item 105 — GetXHamster primary Provider

Work Item 105 adds GetXHamster as a disabled-by-default xHamster primary candidate. The adapter
uses only the anonymous `/api/video` endpoint, accepts reviewed progressive MP4 entries, ignores
HLS and the Provider's own relay path, and keeps upstream URLs out of public results. The versioned
Delivery policy allows only `*.xhcdn.com` and `*.ahcdn.com` with the existing browser-owned
`cors-download` handoff. GetXHamster is bounded to one in-flight request with configurable spacing
and queue replay disabled; 9xBuddy remains the next route and LocoLoader remains the sequential
fallback. Production gates and rollout stay disabled until CI, image verification, backup, and two
distinct browser downloads complete. xHamster remains Experimental/Beta and is not added to stable
SEO surfaces. See [Work Item 105](work-item-105-getxhamster-primary.md) and
[ADR-0048](architecture/adr/0048-getxhamster-direct-cdn.md).

### Work Item 107 — AnyLoader xHamster POC closeout

Work Item 107 evaluated AnyLoader as a possible xHamster secondary route. The anonymous
`/api/v1/proxy/fetch` endpoint could obtain an xHamster page and expose progressive MP4 and HLS
candidates, but the progressive MP4 responses had no CORS or attachment disposition. The existing
browser handoff therefore cannot save them automatically; HLS would require a new client-side
playlist and segment assembly mode. The bounded POC was rejected at the browser-delivery gate.

No AnyLoader adapter, host policy, gate, rollout rule, server media proxy, HLS stitcher, database
migration, public contract, or production change was introduced. GetXHamster remains primary,
9xBuddy remains disabled, and LocoLoader remains the existing fallback. See [Work Item 107](work-item-107-anyloader-xhamster-poc-closeout.md).

### Work Item 108 — Multilingual SEO/GEO publication

Work Item 108 expands the reviewed public content pack from two to nine locales: English,
Simplified Chinese, Spanish, French, German, Italian, Turkish, Polish, and Japanese. The user-facing
primary action is localized as “Download”; internal resolve-task contracts remain unchanged.

Search eligibility now follows proven production capability instead of requiring the catalog's
stable label. Stable and experimental platforms can publish localized downloader pages only when
their manifest, Delivery verification, rollout allocation, runtime state, reviewed GEO content,
and locale coverage pass the existing gates. Beta labels remain visible. xHamster stays off the
homepage while its dedicated page follows the same route-qualified index policy.

The sitemap is generated from the immutable published snapshot using absolute canonical URLs,
reciprocal hreflang variants, English `x-default`, and the snapshot timestamp. Private and
non-product pages stay excluded. The Admin versioned content-pack action writes ready drafts and
preserves analytics/advertising IDs; the owner must publish a new snapshot explicitly. See
[Work Item 108](work-item-108-multilingual-seo-publication.md) and
[ADR-0049](architecture/adr/0049-route-qualified-multilingual-seo.md).

### Work Item 109 — SnapYT YouTube Beta POC and Delivery audit boundary

Work Item 109 adds a disabled-by-default `snapyt-app / youtube` adapter after a bounded NL review of
SnapYT, YTUltra, and VD6S. SnapYT follows one nonce/AJAX/result-page sequence and normalizes only
combined progressive MP4 itags 18 and 22. Its versioned Delivery policy accepts the exact
`www.snapyt.app/wp-admin/admin-ajax.php` force-download action and a closed query schema; direct
Googlevideo, adaptive streams, conversion, Provider-page handoff, and TikDD media proxying remain
out of scope.

YTUltra remains Lab-only because only one of two samples produced a deliverable MP4. VD6S remains
blocked because its analysis call requires Turnstile. SnapYT ships with three false gates, one
in-flight request, configurable spacing, sanitized diagnostics, no queue replay, and no rollout.
YouTube remains non-production and non-indexable until two distinct browser downloads establish the
no-Cookie/no-Referer attachment path and the normal route-qualified content publication gates pass.
See [Work Item 109](work-item-109-snapyt-youtube-beta-poc.md) and
[ADR-0050](architecture/adr/0050-snapyt-youtube-provider-stream.md).

### Work Item 110 — NoAdsDL YouTube Beta 接入与交付审计

Work Item 110 adds a separate, disabled-by-default `noadsdl / youtube` adapter after two
repeatable anonymous protocol samples. The adapter uses one metadata request, one asynchronous
job request, and at most ten bounded status polls to select a free combined MP4. Its versioned
`noadsdl-youtube-media-v1` policy accepts only the Provider's generated file path; no source CDN,
Provider page handoff, or TikDD media proxy is introduced.

NoAdsDL has its own terms, Delivery-audit, and runtime gates, conservative concurrency/interval
controls, sanitized diagnostics, and no queue replay. It remains a Provider-stream candidate,
not a production qualification or indexable YouTube route. Production requires an exact-SHA
deployment, a unique `noadsdl / youtube / nl` rollout rule, and two real browser downloads before
any gate is enabled. See [Work Item 110](work-item-110-noadsdl-youtube-beta.md) and
[ADR-0051](architecture/adr/0051-noadsdl-youtube-provider-stream.md).

### Work Item 111 — SnapYT 交付完整性修复与 YouTube 二级路由

Current NL evidence showed that SnapYT's format label can return `audio/webm`, while another
sample returned no reviewed combined MP4. Work Item 111 adds a bounded 1 KiB Range validation
before a Delivery candidate is created and requires `200/206`, `video/mp4`, non-zero bytes, and
attachment disposition. NoAdsDL remains priority 740 and SnapYT priority 720 as a sequential
fallback; both remain independently gated and unrolled until two real browser samples pass.
See [Work Item 111](work-item-111-snapyt-delivery-integrity.md) and
[ADR-0052](architecture/adr/0052-snapyt-media-integrity-probe.md).

### Work Item 112 — YouTube format routing and split-stream integrity

Live NL evidence showed two independent schema changes: NoAdsDL now returns sparse combined-MP4
metadata and its asynchronous status response can temporarily omit `status_url`; SnapYT exposes
`fmt=0` for the combined 360p MP4 while other descriptors can resolve to separate audio or video
streams. Work Item 112 accepts both bounded NoAdsDL schemas, retains the original poll URL, and
extends SnapYT validation to five sequential probes with MIME-first composition labels. Separate
audio/video formats are shown as separate downloads; TikDD does not merge, transcode, proxy or
hand off to Provider pages.

Both YouTube adapters remain independently gated, with NoAdsDL priority 740 and SnapYT priority
720. This work item does not enable either route or change production configuration. Release
requires exact-SHA images, isolated NoAdsDL and SnapYT browser checks, then one sequential-route
check; any failure closes the relevant rollout before its three gates. See [Work Item 112](work-item-112-youtube-format-routing.md)
and [ADR-0053](architecture/adr/0053-youtube-format-composition-boundary.md).

### Work Item 113 — YouTube asynchronous completion and stateless delivery repair

Production evidence confirmed that Work Item 112 fixed format parsing but exposed two downstream
failures: NoAdsDL could outlive its ten-poll assumption, and SnapYT now redirects through a dynamic
Googlevideo chain that returns 403 from NL. The two existing YouTube rollout rules were CAS-disabled
at revision 2 with zero allocation before repair work began.

NoAdsDL now retains one job while polling for at most 40 seconds and twenty requests. The YouTube
route receives a 75-second floor and the Web waits 90 seconds; other platforms are unchanged.
Typed Provider failures are no longer overwritten by a simultaneous shared deadline. SnapYT keeps
its exact v1 policy and gains rejection-category diagnostics, but no Googlevideo suffix is added
and its rollout remains closed. NoAdsDL may complete a separate two-sample browser qualification
without SnapYT. See [Work Item 113](work-item-113-youtube-async-delivery-repair.md) and
[ADR-0054](architecture/adr/0054-youtube-async-budget-and-stateless-handoff.md).

### Work Item 114 — NoAdsDL thumbnail and bounded multi-format preparation

Successful production downloads exposed two product gaps: the upstream YouTube thumbnail was
discarded and only one combined MP4 was generated. NoAdsDL now validates exact YouTube thumbnail
hosts and prepares at most two preferred combined MP4 formats sequentially within the existing
40-second and twenty-poll shared budget. The primary format remains mandatory; optional secondary
failure keeps the primary result and produces only sanitized count-level diagnostics.

This does not introduce merging, transcoding, media proxying, a new Delivery policy, persistence or
public-contract changes. `NOADSDL_MAX_PREPARED_FORMATS=1` is the immediate operational rollback.
See [Work Item 114](work-item-114-noadsdl-thumbnail-multiformat.md) and
[ADR-0055](architecture/adr/0055-noadsdl-bounded-multiformat-preparation.md).

### Work Item 115 — YouTube Shorts thumbnail compatibility

Production browser checks confirmed that standard NoAdsDL thumbnails were accepted while a
successful Shorts result used the same exact `i.ytimg.com` host with the bounded `sqp` and `rs`
image parameters. Work Item 115 accepts only that observed single-value query shape while keeping
unknown, duplicate or empty parameters and all existing host/path spoofing cases rejected.

Delivery remains the existing direct browser navigation to NoAdsDL. No media proxy, Blob handoff,
filename guarantee, UI copy, public contract, database or production routing change is introduced.
See [Work Item 115](work-item-115-youtube-shorts-thumbnail.md) and
[ADR-0055](architecture/adr/0055-noadsdl-bounded-multiformat-preparation.md).

### Work Item 116 — YouTube Beta productization and public route

The owner completed ordinary-video and Shorts browser checks against the exact WI115 release.
NoAdsDL remains the enabled YouTube primary at full allocation; SnapYT remains disabled and is not
advertised as a fallback. Work Item 116 turns that verified route into a public product surface by
adding a reviewed YouTube platform page to the nine-locale starter content, updating homepage and
shared support copy, and including the platform in the existing Admin support-truth ledger.

YouTube stays `experimental`/Beta. Its localized pages use the existing route-qualified SEO and
immutable snapshot rules: canonical URLs, reciprocal hreflang, structured data and sitemap entries
are emitted only after the production route, Delivery, content and GEO gates pass. This work does
not create a YouTube-specific SEO exception, change Delivery, enable SnapYT, add a migration, or
run new Provider requests. See [Work Item 116](work-item-116-youtube-beta-productization.md).

### Work Item 117 — Content snapshot revision ordering repair

The first publication after revision 9 exposed a PostgreSQL name-resolution bug in the Admin
publication repository. Queries selected `revision::text` for the JavaScript boundary and then
ordered by the unqualified output alias, so revision `9` sorted ahead of revision `10`. Admin
therefore retried revision `10` and the unique deployment/revision constraint rejected the write.

Work Item 117 qualifies the source BIGINT column in all latest/recent snapshot queries and adds a
regression guard for the 9 → 10 → 11 boundary. It does not change content, schema, Provider
routing, Delivery, or public APIs. See
[Work Item 117](work-item-117-content-snapshot-revision-ordering.md).

### Work Item 118 — OK.ru delivery compatibility POC

Eight free OK.ru candidates were inspected from NL using their actual anonymous protocols and
bounded media checks. OKGrabber repeated resolution across two native samples, but its OK CDN
address was bound to the resolver exit and failed from independent client exits; its download path
returned a Provider HTML page. ToolSphare returned an invalid page descriptor, SaveClips did not
return media in the final check, and the other candidates did not produce portable video.

Work Item 118 therefore closes without an adapter, Delivery policy, gates, rollout, public page, or
production deployment. The candidate matrix and failure reasons are code-owned so a future
upstream change can be evaluated without weakening the current Delivery boundary. OK.ru remains
planned. See [Work Item 118](work-item-118-okru-delivery-compatibility.md) and
[ADR-0056](architecture/adr/0056-okru-portable-delivery-boundary.md).

### Work Item 119 — second OK.ru Provider qualification batch

Four additional owner-supplied OK.ru services were inspected from NL with bounded anonymous
protocol checks. OKVid and PasteDownload exposed reproducible same-origin form submissions but the
primary native sample returned no safe progressive MP4. SnapFrom depended on browser session/token
state without a reproducible anonymous endpoint, while AnyDownloader Web rejected the stateless
token prerequisite. The hosted AnyDownloader candidate remains distinct from the earlier
self-hosted candidate.

No candidate passed the primary-sample media gate, so the second sample, Range, cross-exit and
browser-save checks were intentionally skipped. Work Item 119 closes without an adapter, Delivery
policy, rollout, public page, SEO change or production deployment. OK.ru remains planned. See
[Work Item 119](work-item-119-okru-provider-batch-2.md) and
[ADR-0056](architecture/adr/0056-okru-portable-delivery-boundary.md).

### Work Item 120 — Vidomon OK.ru portable-delivery evaluation

A later browser-protocol review reproduced Vidomon's anonymous page-token and deterministic hash
flow. Two native samples each returned six progressive MP4 descriptors, but preferred direct CDN
entries returned HTTP 400 under both Range and ordinary GET checks. Vidomon's own download wrapper
worked only inside its PHP browser session; a cookie-free request with the session identifier
returned HTML rather than media.

TikDD retains the parser and synthetic fixtures as a resolution-only `canary_failed` record, but
does not register Vidomon in the production Worker, activation gates, rollout control or release
scripts. OK.ru remains `planned`, non-indexable, and absent from the sitemap. Provider-page
handoff, Cookie replay and TikDD media proxying remain outside the architecture. See
[Work Item 120](work-item-120-vidomon-okru-beta.md) and
[ADR-0057](architecture/adr/0057-vidomon-okru-direct-delivery.md).

### Work Item 121 — self-hosted Cobalt multi-platform secondary Provider

Work Item 121 adds an isolated, profile-gated Cobalt Docker service and a runtime-validated
`cobalt-selfhosted` adapter for OK.ru, X, Instagram, TikTok, Facebook, Pinterest and Vimeo. The
Worker calls only the private service with a dedicated API key; the hosted `api.cobalt.tools`
endpoint, user cookies, Turnstile values, YouTube and xHamster remain out of scope. The adapter
normalizes only HTTPS `redirect`/`picker` results and rejects Cobalt tunnels and local-processing
artifacts, so Delivery remains a one-time audited redirect rather than a media proxy.

All Cobalt capabilities start with empty Delivery modes. Each platform needs its own direct-CDN
host-policy, two-sample Range, cross-exit and browser-save evidence before it may be added to
`COBALT_DELIVERY_VERIFIED_PLATFORMS`; the three Cobalt gates remain false in production. The image
is pinned by digest and resource-capped for the NL VPS. See [Work Item 121](work-item-121-cobalt-secondary-provider.md)
and [ADR-0058](architecture/adr/0058-selfhosted-cobalt-secondary-provider.md).

### Work Item 122 - Cobalt private runtime and OK.ru canary

Work Item 122 adds a closed-gate `cobalt-runtime-probe` release operation. It starts only the
private, digest-pinned Cobalt profile, verifies the Docker-secret API key and the reviewed `ok`
service from inside the container network, and never recreates the Worker or exposes a public
port. The companion stop operation releases the service after a failed or deferred canary.

OK.ru is the first canary because prior hosted candidates failed portable delivery. Two public
samples must pass Cobalt redirect/picker parsing, `*.okcdn.ru` policy, NL/local/v2rayN Range
checks and browser saving before the unique Cobalt OK.ru rollout may be enabled. Vimeo and
Pinterest are follow-up secondary checks; existing X, Instagram, TikTok and Facebook traffic is
unchanged. Cobalt gates remain closed until this evidence exists, and OK.ru remains Beta and
non-indexed. See [Work Item 122](work-item-122-cobalt-runtime-okru-canary.md).

### Work Item 124 - Cobalt runtime root-schema correction

The first closed-gate runtime probe reached the healthy, authenticated private Cobalt container but
used the wrong JSON path for the documented service list. The probe now reads `cobalt.services`.
This is a diagnostic-only correction; Cobalt gates, OK.ru rollout, and all public traffic remain
closed until the two-sample delivery canary is completed.

### Work Item 125 - Cobalt OK.ru delivery qualification

Work Item 125 adds a sanitized, code-owned qualification record for the self-hosted Cobalt OK.ru
canary. The closed-gate runtime probe passed, but the first native sample returned Cobalt
`status=error` with no media candidate. The fail-fast canary did not retry or request the second
sample, so Range, cross-exit and browser-save checks were not eligible to run. The sanitized
assessment is `no-media` and cannot mark the route eligible.

Cobalt gates, `COBALT_DELIVERY_VERIFIED_PLATFORMS`, the unique OK.ru rollout, public page, SEO
content and sitemap remain unchanged and closed. Cobalt was stopped, temporary files were deleted,
and OK.ru remains planned/non-indexed. A future retry requires evidence of an upstream Cobalt/OK.ru
protocol change; it must not weaken the host policy or add a media proxy. See
[Work Item 125](work-item-125-cobalt-okru-beta-qualification.md).

### Work Item 126 - Cobalt multi-platform capability matrix

Work Item 126 adds a sanitized, platform-keyed qualification model and documented runtime service
discovery for the private Cobalt instance. Existing Vimeo, Pinterest, X, TikTok, Facebook and
Instagram platforms are evaluated as possible sequential fallbacks, with Vimeo and Pinterest
first because they have the clearest current TikDD delivery boundaries. Additional services that
Cobalt advertises at runtime (such as Reddit, Loom, VK, Snapchat, Xiaohongshu and SoundCloud)
remain discovery-only candidates; this item does not add a platform slug, public page, sitemap
entry or adapter for them.

Only `redirect` and video `picker` items are portable. `tunnel` and `local-processing` are
classified as `proxy-only`, even when Cobalt successfully resolves the source. Each candidate
requires two public samples, a reviewed Host policy, 1 KiB Range checks from NL/local/v2rayN,
and either attachment or audited CORS browser saving. YouTube and xHamster remain disabled, and
the Cobalt gates, rollout rules and production traffic remain closed. See
[Work Item 126](work-item-126-cobalt-capability-matrix.md) and
[ADR-0058](architecture/adr/0058-selfhosted-cobalt-secondary-provider.md).

### Work Item 127 - Cobalt Vimeo/Pinterest qualification

Work Item 127 completed the first closed-gate Cobalt capability batch. Vimeo returned upstream
`error.api.fetch.fail` for both samples and is recorded as `no-media`. Pinterest returned one
redirect candidate and one upstream `error.api.fetch.critical`; its successful candidate passed NL
and v2rayN Range checks but failed the local direct-exit check, so it is recorded as
`delivery-blocked`. The initial probe used a UA outside the production key allowlist and was
discarded; the final evidence used `TikDD/cobalt-secondary`.

Cobalt was stopped, the original secret was restored, and Worker, gates and rollout remained
unchanged. No Vimeo/Pinterest Cobalt route is eligible. See
[Work Item 127](work-item-127-cobalt-vimeo-pinterest-qualification.md).

### Work Item 128 - Cobalt core-platform fallback batch

Work Item 128 prepares one bounded qualification window for existing X, Instagram, TikTok and
Facebook routes. The new evidence model starts fail-closed. The private key is temporarily
restricted to the four service IDs, the production UA is used, and no Worker, gate or rollout is
changed during the test. Each platform requires two samples, the existing Host policy, NL/local/
v2rayN Range checks and browser-save validation. Only a platform with `qualified-secondary` evidence
may become a priority-450 sequential fallback; Vimeo, Pinterest and OK.ru are not retried in this
batch. See [Work Item 128](work-item-128-cobalt-core-platform-fallbacks.md).

The 2026-10-01 closed-gate run completed with the production UA and key accepted. X and Facebook
returned two portable-looking MP4 candidates each, but both failed the local direct-exit check
while NL and v2rayN succeeded, so they are `delivery-blocked` and browser-save validation was not
run. Instagram produced one redirect and one upstream empty-result envelope (`no-media`). TikTok
returned only `tunnel` results (`proxy-only`). Cobalt was stopped, its original secret restored,
and all gates, rollout rules, Worker configuration and existing Provider traffic remained unchanged.
No Cobalt platform is eligible for a production fallback; a future attempt needs an upstream or
client-egress change and must not add a TikDD media proxy.

### Work Item 129 - Cobalt multi-mode client delivery

Work Item 129 replaces the earlier portable-CDN-only assumption with an explicit four-mode Cobalt
boundary. The authenticated API stays private. Direct `redirect` and `picker` results retain their
reviewed CDN policies; signed `tunnel` descriptors use only `media.tikdd.cc/tunnel`; and
`local-processing` runs in the browser with pinned libav.js builds, a 200 MiB combined limit and a
120-second deadline. TikDD Delivery only validates and redeems one-time credentials and never
transfers media bytes.

Activation is mode-specific per platform. Existing stable Providers remain primary and Cobalt is a
bounded sequential fallback. This implementation changes no production gates or rollout rules; a
later platform-by-platform audit must approve the exact result modes before production traffic is
enabled. See [Work Item 129](work-item-129-cobalt-multimode-delivery.md) and
[ADR-0059](architecture/adr/0059-cobalt-multimode-client-delivery.md).

### Work Item 130 - Cobalt multi-mode production qualification

Work Item 130 adds a closed-gate, sequential qualification runner for the four Cobalt response
modes introduced in Work Item 129. It accepts only reviewed X, Instagram, TikTok and Facebook
samples from a temporary mode-600 runtime file, emits sanitized mode and normalization evidence,
and deletes the input after the run. TikTok is the only conditional production-route candidate in
this batch; X and Facebook remain evidence-only and Instagram is tested last. Existing primary
Providers retain priority, and Cobalt traffic remains closed unless two TikTok samples and a real
browser delivery pass a separately reviewed rollout. See
[Work Item 130](work-item-130-cobalt-multimode-qualification.md).

Production closeout deployed `main@a5b85e7` and resolved both TikTok samples through the reviewed
tunnel policy. Local direct and v2rayN exits received attachment MP4 ranges, but the NL
public-origin exit returned HTTP 403. The three-exit gate therefore remains false, Cobalt stays
`proxy-only`, and no production key scope, Worker gate, capability or rollout rule was enabled.

### Work Item 131 - topology-aware Cobalt Tunnel qualification

Work Item 131 replaces the single Cobalt cross-exit flag with topology-aware evidence. Direct
source-CDN results retain the NL, local-direct and local-proxy portability requirement. Provider
Tunnel results instead require two independent user exits plus the exact signed Tunnel boundary;
the origin host's Cloudflare hairpin is recorded separately. Browser local-processing remains
closed pending its own bounded audit.

The release tooling adds a closed-gate `cobalt-tunnel-audit` operation for at most two mode-600,
UID-1000 signed descriptors. It reads at most 1 KiB, follows no redirect, emits no signed value and
deletes the input on exit. The existing TikTok evidence is now `resolved-conditional`, not
production eligible: direct and proxied client exits passed, but the standard one-time TikDD
handoff and a real browser save still require separate evidence. No production Cobalt gate,
capability, key scope or rollout changes in this work item. See
[Work Item 131](work-item-131-cobalt-tunnel-qualification.md) and
[ADR-0060](architecture/adr/0060-cobalt-topology-aware-qualification.md).

### Work Item 132 - Cobalt TikTok secondary activation

Work Item 132 deployed `main@5fdcc546` with every Cobalt gate closed and reran the two approved
TikTok samples through an isolated TikTok-only key. Both samples again resolved as one normalized
Tunnel video. The v2rayN client exit passed the complete bounded media audit, but the direct client
exit received a Cloudflare blocked page before the request reached the query-free Nginx media log.
An unsigned path comparison reproduced the same edge split, so this is not a Cobalt parser,
signature or origin-route failure.

The required second independent client exit, one-time Delivery handoff and browser save are not
complete. The original OK-only key was restored, Cobalt was stopped, temporary credentials and
descriptors were removed, and no gate, capability or rollout changed. A narrowly scoped
`media.tikdd.cc` Cloudflare/browser compatibility work item is required before activation can be
retried. See [Work Item 132](work-item-132-cobalt-tiktok-secondary-activation.md).

### Work Item 133 - Cobalt media-edge repair and failed TikTok activation

Work Item 133 narrowed the existing Cloudflare China deny only for `media.tikdd.cc/tunnel` GET/HEAD.
Direct and proxied user exits then passed both TikTok Tunnel samples with bounded HTTP 206 video
ranges, attachment semantics, exact Web-origin CORS and private caching; unrelated paths and POST
remain blocked. The private API is still unreachable from the Internet.

After an official encrypted PostgreSQL backup, Cobalt and Worker were enabled with only
`tiktok:tunnel`, a key limited to `ok,tiktok`, and the unique
`cobalt-selfhosted / tiktok / nl` revision-1 rule at full allocation. The following Cobalt-only
browser window failed before media resolution. Sanitized replay and container logs proved the key
registry used unsupported `userAgent` instead of `userAgents`, so Cobalt had loaded no API key even
though unauthenticated discovery and container health passed. SnapTik and TikCD were restored, and
the Cobalt rule was CAS-disabled at revision 2/allocation zero. See
[Work Item 133](work-item-133-cobalt-media-edge-activation.md).

### Work Item 134 - Cobalt authenticated readiness and fail-closed release binding

Work Item 134 validates the exact Cobalt 11.7.1 key-registry schema and rejects unknown fields,
including the singular `userAgent` spelling that caused the failed activation. A private one-shot
probe sends an authenticated `POST /` with a deliberately invalid URL and accepts only Cobalt's
link-validation error, proving key and User-Agent acceptance without contacting an upstream
Provider.

The official release path force-recreates Cobalt whenever it is enabled, runs authenticated
readiness before Worker recreation and stops Cobalt if the check fails. Qualification and Tunnel
audit operations use the same boundary. Production rollout remains disabled/allocation zero; a
future retry requires exact-SHA deployment, two-sample requalification and a separately approved
Cobalt-only browser window. See
[Work Item 134](work-item-134-cobalt-auth-readiness.md).

### Work Item 135 - Cobalt TikTok production closeout

Work Item 135 deployed the authenticated-readiness repair at exact merge SHA `0c597b846`, passed
the private authenticated probe, repeated two-sample Tunnel qualification and completed an
approved Cobalt-only owner browser window. The sanitized attempt ledger recorded two successful
`cobalt-selfhosted` attempts, and the owner confirmed a real browser download. SnapTik and TikCD
were then restored as the higher-priority routes; Cobalt remains enabled only as the priority-450
TikTok Tunnel fallback.

The Cobalt result did not include a thumbnail. This is a known normalization limitation: the
adapter currently emits a null thumbnail for every Cobalt mode. Optional platform-owned thumbnail
enrichment is deferred and must not alter the proven media-delivery path. See
[Work Item 135](work-item-135-cobalt-tiktok-production-closeout.md).

### Work Item 136 - optional Cobalt TikTok thumbnail enrichment

Work Item 136 uses TikTok's official oEmbed endpoint only after Cobalt has produced a valid TikTok
media result. Two bounded NL samples identified one exact, portable image host. The enrichment has
its own three-second timeout and 64-KiB response ceiling, never retries, and converts every metadata
failure into a null thumbnail so Cobalt media delivery remains successful. The Web's existing image
error path continues to show the TikTok platform icon. No route, public contract, database or media
Delivery policy changes are introduced. See
[Work Item 136](work-item-136-cobalt-tiktok-thumbnail.md).

### Work Item 137 - Cobalt planned-platform qualification

Work Item 137 evaluates Dailymotion, Reddit and VK in one isolated, closed-gate Cobalt batch.
Dailymotion resolved both samples as signed Tunnel results, but the isolated instance's descriptors
correctly failed at the production media origin and therefore do not satisfy client delivery,
one-time handoff or browser-save gates. The code recognizes only the Dailymotion Tunnel capability;
direct results remain rejected without an explicit Host policy.

The supplied Reddit and VK pages require an authenticated browser session and are recorded as
`browser_state_required`, not generic no-media failures. `vkvideo.ru` is now an explicit reviewed
catalog host with suffix-spoof coverage, while VK remains planned. Production credentials, Worker
configuration, rollout rules, public pages, SEO status and existing traffic are unchanged. See
[Work Item 137](work-item-137-cobalt-planned-platform-expansion.md).

### Work Item 138 - Dailymotion production qualification readiness

Work Item 138 adds a permission-preserving handoff between Cobalt qualification and the existing
Tunnel audit. At most two signed descriptors can be written to a fixed UID-1000, mode-600 runtime
artifact after Host Policy validation; qualification failures remove it and normal output remains
fully sanitized. An audit client must supply an explicit reviewed exit and delete its copy.

Qualification is now isolated per platform rather than by stopping every Cobalt route. The runner
rejects a requested platform already present in Worker approved platforms or verified capabilities,
allowing a closed Dailymotion check while the existing TikTok fallback remains available. This work
item does not modify the production key, Worker configuration, rollout, page status or SEO. See
[Work Item 138](work-item-138-dailymotion-production-qualification-readiness.md).

### Work Item 139 - Dailymotion production qualification closeout

Work Item 139 deployed WI137/WI138 at exact merge SHA `47f9a8d7eab324b51f1e51d7c1fcfdec6512ff9a`
after an encrypted off-host PostgreSQL backup and the complete staged release gate. The production
Cobalt key was temporarily expanded with only `dailymotion` while Worker approved platforms and
capabilities remained unchanged. Both reviewed samples resolved quickly to one Tunnel result, but
the bounded direct-client Range audit returned HTTP 416 and zero media bytes for both samples.

The original key registry was restored, temporary descriptors were deleted, authenticated
readiness passed, and Worker was force-recreated with only `odnoklassniki,tiktok` and
`tiktok:tunnel`. No Dailymotion rollout rule or public content was created. Dailymotion remains
planned and delivery-blocked pending a focused Tunnel Range compatibility repair. See
[Work Item 139](work-item-139-dailymotion-production-qualification-closeout.md).

### Work Item 140 - Isolated yt-dlp Runner POC and bounded relay

Work Item 140 implements the Milestone 4 isolation boundary: a pinned private yt-dlp Runner,
HMAC-only internal contract, manifest-owned Dailymotion/YouTube capabilities and fail-closed
activation gates. Direct delivery remains preferred. A size/time/MIME/redirect bounded NL relay
is available only as a separately audited last resort. No production route is enabled by this item.
See [Work Item 140](work-item-140-isolated-ytdlp-runner-poc.md) and
[ADR-0061](architecture/adr/0061-isolated-ytdlp-runner-and-bounded-relay.md).

### Work Item 141 - yt-dlp Dailymotion qualification and impersonation repair

The first closed-gate NL qualification proved the isolation and HMAC boundaries but both Dailymotion
samples initially failed before media discovery because the pinned image omitted yt-dlp's optional
Firefox impersonation runtime. Work Item 141 installed the official `curl-cffi` extra, asserted the
target at image-build time and added a sanitized runtime-dependency failure class. The repaired
exact-SHA production qualification resolved both samples but found only HLS: one sample was muxed,
while the other required separate audio/video download and FFmpeg merge. The current progressive-MP4
and single-upstream relay designs cannot deliver both correctly. The Runner is stopped, all gates
remain closed, no rollout rule exists and Dailymotion remains planned. A bounded temporary-artifact
and merge pipeline requires a separate ADR before activation. See
[Work Item 141](work-item-141-ytdlp-dailymotion-qualification.md).

### Work Item 142 - yt-dlp temporary artifact delivery and Dailymotion Beta readiness

Work Item 142 adds the bounded complete-file path required by the Work Item 141 evidence. The
isolated Runner prepares one MP4 up to 720p from muxed HLS or separate audio/video inputs and stores
it in a dedicated 15-minute artifact directory. Delivery mounts that directory read-only and uses
the existing `temporary-object` mode, an encrypted opaque artifact descriptor, byte-length and
SHA-256 verification, and a one-use attachment response. Preparation is limited to one concurrent
job, 180 seconds, 300 MiB per file and 1 GiB total storage. YouTube is outside this activation.

The exact-SHA image passed the two approved Dailymotion samples and the controlled Delivery audit
after merge. Both tasks produced one successful `ytdlp-isolated` attempt, complete non-zero MP4
artifacts, one-use attachment responses, and `410` ticket replay responses. The NL rollout is now
enabled at 10000 bps for Dailymotion only; YouTube remains outside activation. The catalog/page
status and multilingual Beta content are completed in Work Item 143. See [Work Item 142](work-item-142-ytdlp-temporary-artifact-delivery.md)
and [ADR-0062](architecture/adr/0062-ytdlp-temporary-artifact-delivery.md).

### Work Item 143 - Dailymotion Beta productization and production-truth closeout

Work Item 143 aligns the product catalog and Admin starter content with the successful Dailymotion
artifact qualification. Dailymotion moves from `planned` to `experimental`, receives a reviewed
the initial nine-locale `/dailymotion-downloader` Beta page, which was explicitly excluded from indexing,
structured-data promotion, and the sitemap under the Stable-only SEO policy. The internal Runner,
artifact limits, one-attempt routing, rollout rule, and existing platform traffic remain unchanged.

The next phase is natural-traffic observation and a separate Stable-promotion review. It must not
be simulated with repeated synthetic downloads. YouTube yt-dlp activation and any new yt-dlp
platform remain separate work items.

### Work Item 144 - yt-dlp Dailymotion artifact thumbnail repair

The Dailymotion artifact path now prints yt-dlp's optional thumbnail metadata and applies the same
strict `s1.dmcdn.net`/`s2.dmcdn.net` HTTPS allowlist already used by normal extraction. Valid
thumbnails reach the normalized public result; missing, malformed, or unapproved values fall back
to the platform icon without affecting MP4 preparation or temporary-object delivery. No public
contract, Delivery policy, gate, rollout, or production configuration changes are introduced.
See [Work Item 144](work-item-144-ytdlp-artifact-thumbnail.md) and
[ADR-0062](architecture/adr/0062-ytdlp-temporary-artifact-delivery.md).

### Work Item 145 - yt-dlp YouTube 最后级兜底准备

Work Item 145 reserves `ytdlp-youtube-artifact-v1` beside the existing direct and bounded relay
policies, and makes artifact filenames platform-aware so Dailymotion and YouTube cannot be mixed.
The new policy is not an activation: NoAdsDL remains the YouTube primary, SnapYT remains closed,
and no YouTube yt-dlp gate or rollout rule is created. The next qualification must use two existing
owner-approved public samples, prefer a portable progressive MP4, and use the bounded 720p artifact
only when YouTube exposes separated audio/video or HLS. Login, Cookie, challenge and unstable
extractor results remain blocked. See [Work Item 145](work-item-145-ytdlp-youtube-fallback.md).

### Work Item 146 - yt-dlp YouTube 闭门资格验证

Work Item 146 adds a one-shot preflight runner for at most two reviewed YouTube samples. It runs
sequentially against the isolated Runner with an explicit `direct`, `relay`, or `artifact`
capability, refuses any YouTube platform already active in Worker configuration, and emits only
sanitized format, candidate, policy, delivery-mode, thumbnail and failure facts. The production
release script requires a mode-600 UID-1000 runtime input and a dedicated `ytdlp-ops` service; it
does not create a rollout or change NoAdsDL, SnapYT or Dailymotion traffic. Delivery redemption and
browser saving remain a separately authorized release gate. See [Work Item 146](work-item-146-ytdlp-youtube-qualification.md)
and [ADR-0063](architecture/adr/0063-ytdlp-youtube-qualification.md).

### Work Item 147 - yt-dlp YouTube 末级兜底验证与受控收口

Work Item 147 is the next release phase for the stacked WI144–WI146 changes. It keeps NoAdsDL as
the YouTube primary and SnapYT closed, then uses the closed-gate Runner qualification for one
ordinary video and one Shorts sample. Only a capability that passes two-sample Delivery-ticket and
browser-save proof may be added to the unique `ytdlp-isolated / youtube / nl` fallback rule. The
yt-dlp capability remains priority 250, below NoAdsDL 740 and SnapYT 720, so it cannot replace the
existing YouTube primary. A failed proof closes the rule and clears only the YouTube capability;
the Dailymotion artifact route and all existing production traffic remain unchanged. See [Work Item
147](work-item-147-ytdlp-youtube-beta-closeout.md).

### Work Item 148 - yt-dlp YouTube upstream stability

Work Item 148 repairs the anonymous YouTube fallback inside the isolated Runner. Production
diagnostics showed that the pinned current yt-dlp image was receiving HTTP 429, LOGIN_REQUIRED,
missing Visitor Data and no GVS PO Token provider from the NL egress; the old adapter flattened all
of those states into `unsupported_url`. The Runner now has a private, digest-pinned PO Token sidecar
boundary, deterministic `mweb` configuration, sanitized failure codes and a YouTube-only one-at-a-
time admission gate with minimum spacing. No account cookies, browser profiles, CAPTCHA interaction
or manual tokens are accepted. YouTube remains closed until a separate two-sample artifact and
browser Delivery proof succeeds; NoAdsDL remains primary and Dailymotion is unchanged. See [Work
Item 148](work-item-148-ytdlp-youtube-stability.md) and [ADR-0064](architecture/adr/0064-ytdlp-youtube-anonymous-po-token-runtime.md).

### Work Item 149 - yt-dlp YouTube release qualification

Work Item 149 closes the release-script gap between a closed-gate qualification and production
traffic authorization. The qualification operation can start the digest-pinned private PO Token
sidecar while YouTube remains absent from Worker approved platforms. After merge and exact-image
deployment, one ordinary video and one Shorts sample must pass the bounded artifact, Delivery-ticket
and browser-save checks before the unique YouTube fallback rule can be enabled. NoAdsDL remains
priority 740, yt-dlp remains priority 250, SnapYT remains closed, and a failure closes only the
YouTube capability. See [Work Item 149](work-item-149-ytdlp-youtube-release-qualification.md).

### Work Item 150 - yt-dlp YouTube 闭门验证与末级路由启用

Work Item 150 is the next operational release stage. The deployed WI148/149 runtime is not
treated as YouTube production capability merely because the Runner is present; the two user
tests that resolved through NoAdsDL do not exercise yt-dlp. First run the protected qualification
with one ordinary public video and one Shorts sample while YouTube remains absent from Worker
approved capabilities. Only if both artifact results are valid may a separately authorized window
temporarily remove NoAdsDL from the test path, enable the unique `ytdlp-isolated / youtube / nl`
rule, and perform two browser Delivery checks. Afterward NoAdsDL returns as priority 740 and yt-dlp
is retained at priority 250 as the last sequential fallback. Any failure closes the yt-dlp rule
first, restores NoAdsDL, removes YouTube approval, and recreates only the Worker. See [Work Item
150](work-item-150-ytdlp-youtube-fallback-activation.md).

### Work Item 151 - yt-dlp 平台扩展、SEO 收录与主备 Provider 路由

Work Item 151 将 yt-dlp 的上游 extractor 清单与 TikDD 产品支持边界分开：清单只用于候选
发现，不能直接产生生产 Provider、Host policy 或 SEO 页面。当前已审查并有活动路由的平台
继续使用各自 manifest 的主 Provider；yt-dlp 只作为经过资格验证的顺序备用。Dailymotion
的九语言编辑页面和本地化 `/platforms` 目录进入 Admin 内容快照；实验平台页面保持
`noindex`，只有明确提升为 `stable` 的平台才进入 canonical、hreflang、结构化数据和
sitemap。计划中的 extractor 不生成页面。已退休的根级 downloader URL 由 Nginx 受限映射
发出一次 301 到 `/en/*-downloader` 正式页面，任意新路径不做 catch-all 跳转。
本项不新增适配器、数据库迁移、门禁、rollout 或媒体交付模式。详见
[Work Item 151](work-item-151-ytdlp-platform-seo-expansion.md)。

### Work Item 152 - yt-dlp 批量平台资格验证与分层接入

Work Item 152 先使用生产固定版本的隔离 Runner，按批验证 Streamable、Rumble、公开
Twitch Clip/VOD、SoundCloud、Bilibili 和 OK.ru。每个平台使用两个匿名公开样本，顺序执行、
不使用 Cookie/登录态，不因 extractor 清单存在就自动开放路由。验证记录解析结果、媒体
交付模式、缩略图边界、跨出口可用性和失败分类；只有通过 Delivery 与浏览器保存验证的
平台才进入实现批次。

接入时保持“已验证第三方 Provider → 已验证 Cobalt → yt-dlp isolated”的顺序。每个平台
使用独立 manifest、门禁、rollout 和版本化 Delivery policy；需要服务器中转时仅允许
平台级、受限的临时产物或 relay，不创建通用代理。Reddit/VK 因现有样本需要登录态而
暂缓。实验平台页面可以提前准备，但在 stable 提升前不进入 sitemap 或搜索索引。详见
[Work Item 152](work-item-152-ytdlp-platform-qualification-batch.md)。

### Work Item 152 status addendum (2026-10-07)

Phase 1 evidence is recorded in [Work Item 152 qualification evidence](work-item-152-ytdlp-qualification-evidence.md). No candidate passed direct or artifact qualification. Streamable is the only follow-up candidate and remains conditional because the two anonymous samples exposed video-only MP4s; it needs a separate bounded artifact POC before any adapter, gate, rollout rule, or public SEO claim. Rumble, Twitch, SoundCloud, Bilibili, and OK.ru remain non-qualified under the stated anonymous NL and delivery boundaries.

### Work Item 153 status addendum (2026-10-07)

The Streamable artifact POC produced two complete audio-video MP4s and one valid silent-video MP4. The two-sample artifact gate is satisfied; implementation may proceed, but Delivery, browser-save, rollout and stable SEO gates remain closed. See [Work Item 153](work-item-153-streamable-artifact-poc.md).

### Work Item 154 status (2026-10-07)

WI154 makes the release script platform-aware: generic yt-dlp qualification starts the private
YouTube PO Token sidecar only when YouTube is requested, while Streamable uses the isolated Runner
alone. After merge, deployment remains closed-gate until two audio-bearing Streamable samples pass
the artifact and browser Delivery checks. No Streamable rollout rule, Worker capability, page,
sitemap entry or Stable SEO status is created by the implementation commit.

### P1 · Download reliability after the production baseline

See [ADR-0067](architecture/adr/0067-terminal-evidence-and-runtime-inventory.md). Local work
covers terminal evidence and error taxonomy, single-attempt Instagram parsing, pre-issue
policy validation, explicit recovery after ticket conflicts, YouTube artifact integrity,
runtime Provider reporting, Stable-only indexing and ad loading controls.

Keep production acceptance separate. Verify a fresh full UTC day and sealed v2 replay after
cleanup. Confirm the public Worker snapshot, rollout and usable delivery for each route.
Do not count a healthy container, a successful parse, or a ticket as a verified saved file.
Instagram's primary upstream still returns a business error. Two public Reels passed a separate
split-track proof. [ADR-0068](architecture/adr/0068-instagram-reel-artifacts.md) describes the
closed artifact route, its resource limits and the remaining production acceptance gates.
Media expansion and resource-controlled HD processing remain subsequent work.

### P2 · Download monitoring and recovery

See [ADR-0071](architecture/adr/0071-download-health.md). Validate a browser
receipt, manual confirmation and deduplication, separate probe counts, Admin
alerts and half-open recovery. Preserve operator denies and existing rollout
limits. Never manufacture outages on production routes to test a circuit.

### P2 · Lower release memory and preserve HTTP availability

Compare direct Node startup against the same image with pnpm wrappers.
Exercise the [NL HTTP handoff](production-deployment.md#10-release-and-rollback)
one service at a time, record sampled availability and verify all temporary
listeners are gone. Check X status share links with query parameters through
browser save and the transport ledger. Keep YouTube throttling separate from
download failures and do not replay private user submissions.

## Platform availability and delivery recovery

[#184 shipped on the existing NL host](release-184-nl.md). YouTube backup recovery
and OK.ru media delivery remain open. Repeat [acceptance](next-server-reliability.md)
on a new host if migration resumes.

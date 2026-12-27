# Work Item 154 — Streamable Beta release qualification

## Scope

WI153 proved two audio-bearing Streamable artifacts and added the closed Runner, Provider and
Delivery boundaries. WI154 makes the release tooling platform-aware, then performs the production
qualification and browser Delivery proof as separate gates. It does not enable Streamable by code
merge alone.

## Release-tool change

`scripts/production-release.sh ytdlp-qualification` is the generic closed-gate operation. It
requires `TIKDD_YTDLP_QUALIFICATION_PLATFORMS` from the release environment or command environment
and accepts only the reviewed `youtube` and `streamable` values, with no duplicates and at most two
platforms. The YouTube compatibility alias remains available. The private PO Token sidecar starts
only when the requested qualification set contains YouTube; Streamable qualification starts only
the isolated Runner.

Qualification input remains `/run/tikdd/ytdlp-qualification-input.json`, mode `0600`, owned by UID
1000, and is deleted after the one-shot run. The qualification process still determines the actual
platform from each URL. The release checks the exact set and traffic isolation before starting
dependencies, then checks again inside the one-shot job. Streamable requires `artifact`, including
in a mixed plan. The platform list never grants traffic. Reuse a healthy, unchanged Runner even
when a live YouTube fallback already has its own sidecar.

The Worker allows 180 seconds for the Streamable route. Web polls for up to 195 seconds and
the queue makes only one attempt. The Streamable probe requires audio and non-cover video,
without imposing new track checks on Dailymotion or YouTube. Start the 15-minute cleanup clock
at publication even when the upstream file carries a much older modification time.

The NL Web container reported repeated cgroup OOM restarts before this release. Run Next
directly from the Web directory under the existing secret loader and init process to remove
the resident package manager and shell within the unchanged 384 MiB limit. Verify startup
and monitor for recurrence.

## Production gates

1. Merge and deploy the exact GitHub-built Web, Service, Admin and yt-dlp Runner images while
   Streamable is absent from Worker approved platforms and rollout rules.
2. Run two approved audio-bearing Streamable samples with `capability=artifact`; require complete
   MP4-family artifacts, video and audio streams, the Streamable artifact policy and sanitized
   output.
3. After both samples pass, append `streamable` and `streamable:artifact` to the existing Worker
   configuration, run `worker-config-apply --worker-only`, and CAS-create the unique
   `ytdlp-isolated / streamable / nl` rule at 10000 bps.
4. Perform two browser downloads. Each task must have exactly one yt-dlp attempt, one-use artifact
   Delivery, a non-zero playable file and no public upstream URL. Observe core health, Delivery
   errors and Runner restarts for ten minutes. Verify cleanup after the last artifact's 15-minute
   expiry and the next minute's janitor sweep.

Any failure closes the Streamable rule first, removes only its Worker capability through
`worker-config-apply --worker-only`, and leaves Dailymotion, YouTube and all existing Provider traffic unchanged.
Streamable may become an experimental Beta only after this proof; it remains outside Stable SEO,
sitemap and indexing until a later productization decision.

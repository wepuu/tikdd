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
platform from each URL and rejects mismatches; the platform list only selects required runtime
dependencies and is never a traffic approval.

## Production gates

1. Merge and deploy the exact GitHub-built Web, Service, Admin and yt-dlp Runner images while
   Streamable is absent from Worker approved platforms and rollout rules.
2. Run two approved audio-bearing Streamable samples with `capability=artifact`; require complete
   MP4-family artifacts, video and audio streams, the Streamable artifact policy and sanitized
   output.
3. After both samples pass, append `streamable` and `streamable:artifact` to the existing Worker
   configuration, force-recreate only the Worker, and CAS-create the unique
   `ytdlp-isolated / streamable / nl` rule at 10000 bps.
4. Perform two browser downloads. Each task must have exactly one yt-dlp attempt, one-use artifact
   Delivery, a non-zero playable file and no public upstream URL. Observe core health, Delivery
   errors, Runner restarts and artifact cleanup for ten minutes.

Any failure closes the Streamable rule first, removes only its Worker capability through
`worker-config-apply`, and leaves Dailymotion, YouTube and all existing Provider traffic unchanged.
Streamable may become an experimental Beta only after this proof; it remains outside Stable SEO,
sitemap and indexing until a later productization decision.

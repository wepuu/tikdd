# ADR-0069 Browser saves for TikCD and MP4 track checks

## Decision

TikCD returned an inline MP4 with wildcard CORS in a production browser test.
Adopt the credential-free browser save from ADR-0034 for the existing TikCD
policy. Keep the host restrictions, one-use redirect, 200 MiB size cap,
120 second deadline and explicit navigation fallback on network failure.

A Facebook 1080p MP4 advertised as combined contained only a video track.
For combined browser saves, check the MP4 track handlers before creating a
download. On missing tracks ask for another quality and suppress the same-file
fallback. No extra provider calls or server-side media transfer are needed.
Track declarations alone cannot prove successful playback or audible sound.

## Rollback

Restore the TikCD navigation handoff independently of the Web validation.
Existing clients that navigate directly continue to receive the same 302.

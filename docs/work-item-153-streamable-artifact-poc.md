# Work Item 153 — Streamable yt-dlp artifact POC

## POC result

Date: 2026-10-07 (UTC)

The POC used the deployed yt-dlp Runner image and the existing `tikdd_provider-egress`
network. Each sample was attempted once in an ephemeral container with the existing artifact
limits: 720p maximum height, 300 MiB maximum size, 180 second deadline, no cookies, no account,
no browser state, and no retry. The output was checked locally with `ffprobe`; raw URLs, yt-dlp
JSON, stderr and media files were deleted when each container exited.

| Sample | Result | Sanitized evidence |
| --- | --- | --- |
| `streamable-1` | `qualified-artifact-candidate` | Non-zero MP4-family artifact, 1 video stream, 1 audio stream, 61.516 seconds, 19,286,494 bytes. |
| `streamable-2` | `source-silent` | Non-zero MP4-family artifact, 1 video stream, 0 audio streams, 281,351 bytes. |
| `streamable-3` | `deferred` | Extractor/artifact preparation failed; no retry was attempted. |

The first sample proves that the existing yt-dlp/FFmpeg artifact mechanism can produce a
complete audio-video file for Streamable. The second sample is a valid silent source and must not
be treated as an upstream audio failure. The third attempt does not provide qualification
evidence.

## Decision

Streamable does not yet meet the two-sample qualification gate. This POC therefore adds no
`streamable` contract enum, adapter capability, Delivery policy, rollout rule, gate, public page,
sitemap entry, or production configuration. Existing Dailymotion, YouTube, Cobalt and other
Provider routes remain unchanged.

The next bounded action is to obtain one additional current public Streamable sample that is
known to contain audio, then repeat exactly one artifact attempt. If it passes, implementation
can proceed in one PR with the `streamable` contract, extractor branch, artifact `ffprobe`
integrity check, thumbnail allowlist and tests. If it fails, close Streamable as conditional
evidence and do not create a route.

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
| `streamable-3` | `qualified-artifact-candidate` | Owner-supplied public sample; non-zero MP4-family artifact, 1 video stream, 1 audio stream, 33.880 seconds, 3,554,522 bytes. |

The first and third samples prove that the existing yt-dlp/FFmpeg artifact mechanism can produce
complete audio-video files for Streamable. The second sample is a valid silent source and must not
be treated as an upstream audio failure. Two audio-bearing samples now satisfy the artifact POC
gate; the third sample failure from the earlier probe remains historical evidence only.

## Decision

Streamable meets the two-sample artifact POC gate. The next implementation PR may add the
`streamable` contract enum, adapter capability, Delivery policy, rollout configuration and tests.
Production rollout, public pages and sitemap entries remain closed until the implementation PR
is deployed and separately browser-verified. Existing Dailymotion, YouTube, Cobalt and other
Provider routes remain unchanged.

Implementation can proceed in one PR with the `streamable` contract, extractor branch, artifact
`ffprobe` integrity check, thumbnail allowlist and tests. The two successful samples are not yet
production qualification: Delivery ticket, browser save, rollout and short observation remain
separate release gates.

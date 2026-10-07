# Work Item 152 — yt-dlp batch qualification evidence

## Phase 1 closeout

Date: 2026-10-07 (UTC)

The phase used the production yt-dlp Runner image already deployed on NL:

`ghcr.io/wepuu/tikdd-release-ytdlp-runner:git-28787b0f70b55afa5c9274af3af336f5290f8f5d@sha256:548a3dd5d59be70a2c08dc6862bb866d49e19767e9158d31651436dc2eeb54fa`

The probe ran inside the existing `tikdd_provider-egress` network. It was sequential,
anonymous, single-attempt per sample, bounded to a 40-second process deadline and a 1 KiB
media Range read. No cookie, account, browser state, CAPTCHA token, or manual token was used.
Raw input, yt-dlp JSON, stderr, and media URLs were held in a mode-700 temporary directory on
the VPS and removed at process exit. Nothing from that directory was committed.

## Sanitized matrix

| Platform | Samples | Result | Evidence | Decision |
| --- | ---: | --- | --- | --- |
| Streamable | 2 | `resolved-conditional` | Both samples exposed two video-only MP4 candidates; each returned `206 video/mp4` for a 1 KiB Range and a thumbnail. No audio stream was available in this pass. | Candidate for an isolated artifact POC; not production-qualified. |
| Rumble | 2 | `blocked` | Both anonymous NL requests were denied upstream before a media result. | Do not retry this batch or add a route. |
| Twitch public Clip | 2 | `no-media` | Extractor returned metadata but no accepted progressive MP4 or playable HLS candidate under the qualification boundary. | No adapter or route. |
| SoundCloud | 2 | `resolved-conditional` | Both samples returned audio-only candidates and HLS/mpegurl references with successful bounded reads. | Outside the current video path; requires a separate audio-delivery ADR. |
| Bilibili | 2 | `delivery-blocked` | One sample failed extraction; the other exposed video-only candidates but the selected media Range request was rejected. | No adapter or route from this batch. |
| OK.ru | 2 | `blocked` | Both anonymous NL extractor attempts failed before a safe media result. Existing Vidomon evidence is independent of this yt-dlp result. | Keep Vidomon/Cobalt evidence separate; do not add yt-dlp route. |

Reddit and VK remain deferred because the available samples require login or browser state.

## Qualification decision

No platform reached `qualified-direct` or `qualified-artifact`. No Provider manifest,
Delivery Host Policy, gate, rollout rule, public page, sitemap entry, or database change was
created by this phase. Existing production routes and flags are unchanged.

The only actionable follow-up is Work Item 153: an isolated Streamable artifact POC. It must
prove bounded video/audio acquisition, FFmpeg assembly, artifact ownership/expiry, Delivery
ticket use, and one browser save before any manifest or rollout is considered. If no audio
candidate can be obtained safely, close the POC as no-media. Third-party Provider and Cobalt
routes remain ahead of yt-dlp when they exist.


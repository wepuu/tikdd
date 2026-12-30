# Browser download checks on 2026-12-30 UTC

Production base commit `0d1595b46e3a27a95ca6951e73b848d254d805ce`.
Each attempt used the public form and a single resolution submission.
The checks recorded a browser download, MP4 extension, file size, video and
audio handlers and seek playback. The repeat request for each redeemed
ticket returned HTTP 410. Checksums below are truncated SHA-256.
Temporary downloads were discarded. No private links or access data are retained.

| Platform | Provider and format | Bytes | Dimensions | Seconds | Checksum | Result |
| --- | --- | ---: | --- | ---: | --- | --- |
| TikTok | TikCD HD HEVC | 1,160,206 | 1080×1920 | 7.78 | 08d61c72f710 | Chrome local handoff test only |
| YouTube | NoAdsDL | 12,956,686 | 1920×1080 | 164.93 | d2df864674f2 | Production save |
| Facebook | FDown Original VP9 | 57,468,148 | 1920×1080 | 108.16 | e4009e71fbba | Production save |

- TikTok SnapTik redirected to a failing CDN (HTTP 402). NL rule revision 11
  disabled it. TikCD opened a player. Manual save yielded the same bytes as
  changing only the browser handoff to cors-download in a Chrome test.
  Headless Chromium could not decode this HEVC picture. Chrome could.
- YouTube's first sample failed with NoAdsDL unavailable and the isolated
  Runner reporting format_unavailable. A different NASA recording passed.
- Facebook's separate 1080p choice produced a 29,238,718 byte video-only
  file. The Original choice included audio at the same resolution.
  Track presence and seeking alone do not establish audible volume.
- X's first clip failed resolution. Two other clips produced empty HTTP 204
  responses after successful SSSTwitter resolution and ticket redemption.
  SocialDownloader returned a redirect followed by an expired ticket. The
  original SSSTwitter allocation was restored at revision 21. The 480×270
  alternative also returned HTTP 204. X remains unverified.

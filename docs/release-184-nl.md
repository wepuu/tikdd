# Release 184 on the existing NL host

On 2027-01-01 UTC the existing NL host received
[8938c9aa6ad29270b37155fc8568a252bfab228e](https://github.com/wepuu/tikdd/pull/184)
from [image run 53071201214](https://github.com/wepuu/tikdd/actions/runs/53071201214).
The release manifest records the digests and previous release #183.
The pre-release encrypted dump and configuration checksums passed.
Migration 0025 applied. The host gate passed 18 core checks and three Admin
checks. Admin was retried after lock contention. Both restored TikDD vhosts
matched their backups. The handoff used a release-local copy without the
GreatPPT request. The host gate also dropped its two GreatPPT requests after
that site moved away. The OOM start of 2026-12-30 00:00 UTC applied only to #184.

The Worker uses revision `availability-184-8938c9aa6ad29270b37155fc8568a252bfab228e-probe`
after the Worker-only update. Its approved artifact list is Dailymotion, YouTube,
Streamable, Instagram and X. The configuration checksum matches the manifest.

## Chrome results

Each reviewed sample produced one saved MP4 with a valid filename and video and
audio tracks. Reuse of each redeemed ticket returned 410. The attempt ledger
and five save confirmations were checked. These controlled checks were made
through the public form and contribute to public statistics.

| Platform | Provider | Resolution ms | Bytes |
| --- | --- | ---: | ---: |
| YouTube | noadsdl | 12165 | 8403249 |
| TikTok | tikcd | 2780 | 1160206 |
| Facebook | fdown-isuru | 2346 | 15149212 |
| Instagram | ytdlp-isolated | 3213 | 26547077 |
| X | ytdlp-isolated | 1333 | 2310818 |

Both Instagram and X artifacts were present before expiry. A read-only watch
matched their sizes and creation window. Both were gone by 13:42:34 UTC.
No committed MP4 older than 16 minutes was observed during the watch.

OK.ru showed the planned notice with five suggestions. The browser created
zero tasks and one demand observation. Extra fields, a foreign origin and
a direct resolve request returned 400, 403 and 422 respectively. The count
remained one. Keep OK.ru closed pending independent delivery qualification.

## Observation window

From 13:18:24 through 13:40:48 UTC the loopback monitor recorded 2,588
expected responses across Web, API, Delivery and Admin. The final gate reported
11 healthy containers with zero restarts. A curl write warning occurred in the
gate. Its metrics reader exits on the first match. A complete read with pipe
failure propagation confirmed four tunnel connections. The noindex header
also passed a separate check.

From 13:24 through 13:40:48 UTC, X recorded seven successful resolutions
and four invalid results. Runner logs showed four corresponding no-media
errors. Seven transfers were marked sent and one had a save confirmation.
The cause for individual submissions is unknown. No private links were replayed.

## Unresolved YouTube fallback

At 13:32:47 UTC the opt-in backup probe failed after 6204 ms. Runner 2026.08.19
reported `format_unavailable`, mapped to `invalid_result`. The circuit reopened,
the public status was degraded and the probe was excluded from public attempts.
The primary succeeded. Live fallback and successful automatic recovery remain
unverified. Respect the cooldown and the separate qualification requirements
in [WI148](work-item-148-ytdlp-youtube-stability.md).

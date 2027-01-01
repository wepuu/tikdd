# Release 186 on NL

On 2027-01-01 UTC the existing NL host received
[d796ba24](https://github.com/wepuu/tikdd/pull/186), including
[the Runner upgrade](https://github.com/wepuu/tikdd/pull/185).
All seven application containers matched the four pinned images from
[the release build](https://github.com/wepuu/tikdd/actions/runs/53152161060).
Backup verification passed. An API drain timeout required restoring the bridge
before retrying. Admin needed a separate retry after lock contention. Both
vhosts matched the originals. All 3,448 origin checks succeeded during the
30-minute observation. The OOM window beginning 2026-12-30 UTC was scoped
to this release.

## Browser evidence

Chrome saved MP4 files with valid names and both media tracks. Ticket reuse
returned HTTP 410. The ledger confirmed the isolated provider and at least
one saved confirmation on each platform. Controlled tests contribute to
public metrics.

| Route | Resolve time | Bytes |
| --- | ---: | ---: |
| X | 1,479 ms and 1,267 ms | 2,310,818 each |
| YouTube backup | 7,166 ms | 4,637,630 |

The temporary primary deferral had an 85-second limit. NoAdsDL resumed
early at revision 7. The backup circuit closed. This did not simulate
an organic primary failure. Initial form interaction sometimes preceded
hydration and submitted no task.

## OK.ru rollback

Both closed samples resolved in 2,785 and 2,455 ms. Two browser runs on
the first sample failed with Runner HTTP 422 and no_media before ticket
issuance. The canonical URLs matched. The rule was disabled before
withdrawing the Worker capability each time. Revision 4 is disabled.
Do not count isolated downloads as browser passes. The exception handling
in this version collapsed extraction, HTTP and file errors into no_media.
The actual cause remains unknown.

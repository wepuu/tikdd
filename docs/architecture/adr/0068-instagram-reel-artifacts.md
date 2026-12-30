# ADR-0068 · Isolated MP4 delivery for Instagram Reels

Status — Accepted for implementation. Public traffic requires separate qualification.

## Evidence

The primary adapter returned an HTTP 200 failure envelope before offering media. A candidate
public API timed out. Neither result establishes that a Reel is private or unavailable.
The isolated extractor found MP4 candidates, but a bounded progressive-only attempt failed.
The separate split-track proof ran on the pinned NL Runner with two owner-provided Reels.
Each temporary file contained real video and audio per ffprobe. The files were 26,547,077
and 10,114,877 bytes with a 1920 pixel video height. The test containers discarded them.
This proof covers extraction and merging only.

## Decision

Accept only HTTPS Reel paths on instagram.com and www.instagram.com. Strip sharing parameters
and validate the canonical form again at the signed Runner endpoint. Reject stories, profiles,
other hosts and generic extraction. Use Instagram alone with no plugins, accounts or retries.
Select separate HTTPS MP4 video up to 1080 by 1920 and M4A audio, merge without transcoding,
and require both tracks. The process deadline is 35 seconds within the existing Instagram
route budget. The output limit is 96,000,000 bytes. Existing platform height limits remain
unchanged. Suppress thumbnails, keep temporary objects for 15 minutes and use the existing
single-flight artifact store and capacity checks. No CDN domain is added to Delivery.

Only ytdlp-instagram-artifact-v1 can serve the one-use server download. The provider stays
behind explicit Worker capability and rollout gates at priority 250. Preserve the existing
external adapter's higher priority when qualified. Keep one queue attempt. Do not infer
success from metadata, issuance, or a downloaded file without the required tracks.

## Release

Keep the new route closed during deployment. Qualify two distinct Reels independently of the
YouTube sidecar, stopping on the first failure. Check the provider ledger, browser filename,
saved bytes, both tracks, replay refusal and cleanup. Keep the platform experimental and
outside the sitemap. On failure close the new rule before removing its Worker capability.
Never publish sample identifiers, raw output, media URLs or tokens.

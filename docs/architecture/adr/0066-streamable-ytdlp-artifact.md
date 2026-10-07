# ADR-0066: Streamable through the isolated yt-dlp artifact boundary

## Status

Accepted for implementation; production activation remains closed pending a separate browser
Delivery proof.

## Context

Work Item 153 verified Streamable through the isolated yt-dlp Runner. Two reviewed public samples
produced complete audio/video MP4-family artifacts; one sample was a valid silent source. Direct
Streamable media URLs are not a reviewed Delivery boundary, and the Runner must not expose an
unbounded upstream URL or silently publish a silent file as a complete download.

## Decision

- Streamable uses the exact `Streamable,-generic` extractor branch and the existing isolated
  Runner HMAC boundary.
- Streamable is artifact-only. The Runner prepares an MP4-family file and validates it with
  `ffprobe`; both a video and an audio stream are required before the artifact is committed.
- Delivery uses `ytdlp-streamable-artifact-v1` with the existing bounded temporary-object store.
  No redirect, direct CDN policy, or general-purpose proxy is added.
- Optional thumbnails are accepted only from the exact reviewed hosts
  `cdn-cf-east.streamable.com` and `cdn-cf-west.streamable.com`, over HTTPS, with a JPG/JPEG/PNG/
  WebP path. Invalid or missing thumbnails fall back to the platform icon.
- Streamable remains disabled in production until a separately authorized two-sample browser
  Delivery check succeeds. It does not enter stable SEO, sitemap, or public support claims.
- Qualification output remains sanitized: no source URL, media URL, response body, token, cookie,
  or filesystem path is persisted.

## Consequences

The shared Runner contract and qualification tool can handle reviewed Streamable samples while the
Worker still requires explicit platform and capability gates. Silent sources fail closed as
`no_media`; this avoids offering a file that cannot satisfy TikDD's complete-video artifact
contract. A future browser proof may authorize the unique Streamable rollout without changing the
Runner's isolation or Delivery topology.

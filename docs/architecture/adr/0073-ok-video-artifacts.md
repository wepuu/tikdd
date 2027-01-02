# ADR-0073 OK.ru temporary MP4s

Only canonical HTTPS ok.ru/video pages with numeric IDs qualify. Require the
Odnoklassniki extractor with plugins, playlists and generic extraction disabled.
A credential-free NL test found a 400 response for bare ranges. Supplying
the normal player User-Agent, public page Referer and Accept header produced
two complete MP4s with video and audio. Do not store or publish signed URLs.

Use HTTPS okcdn.ru subdomains with pinned public DNS addresses, TLS hostname
validation and no redirects. Bound the single progressive download to 48 MB
and 35 seconds. Require a full response, MP4 signature and ffprobe audio,
video and actual height up to 720. For missing height information prefer the
lowest rendition during beta. Use the existing one-use ticket and 15 minute
cleanup. No direct or relay mode, thumbnail, indexing or new landing page.

Require two closed samples before enabling the NL Worker and rule. Disable
the rule first on browser failure, then withdraw the capability.

If the initial TLS connection times out, resets or is refused before the
HTTP request, allow one other distinct address from the same validated DNS
answer within the original deadline. Never retry a certificate failure,
HTTP response or partial file. Log only a fixed failure stage.

Before requesting any media, allow one second metadata extraction after a
one-second delay only for a missing player on the dedicated extractor.
Both attempts share 20 seconds within the existing 35-second Runner limit.
Do not repeat a challenge, rate limit, access error or media download.
Keep the Worker job attempt count at one.

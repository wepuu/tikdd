# ADR-0070 Isolated X video artifacts

Two public NASA video posts produced HTTP 204 from SSSTwitter. A secondary
redirect failed to save and Cobalt returned 400 twice. In an isolated,
anonymous experiment both posts yielded progressive 1280×720 H.264/AAC
MP4s (2,310,818 and 17,546,886 bytes). This is feasibility evidence only.

Use the existing isolated runner for canonical X status URLs. Permit only
the Twitter extractor with plugins and generic extraction disabled, HTTPS
progressive MP4 up to 720p, 96,000,000 bytes and a 35 second deadline.
Allow 45 seconds for the Worker route. Require video and audio with ffprobe.
Expose no thumbnail or direct CDN link. Delivery serves the temporary
object through the existing one-use download and cleanup rules.

Keep the route closed until separate X qualification. Use a dedicated
rollout and pause broken higher-priority rules during browser verification.
On failure disable the artifact rollout first, restore prior provider rules
and remove the X capability from the Worker.

"""Offline by default. Run inside a credential-free, resource-limited container only."""
import argparse
import http.client
import ipaddress
import json
import re
import socket
import ssl
import subprocess
import sys
import time
from urllib.parse import urlsplit

VERSION = "2026.12.12"


class MediaStatusError(Exception):
    def __init__(self, status):
        self.status = status


def failure_stage(error):
    # Never propagate upstream text, signed targets or exception messages.
    if isinstance(error, MediaStatusError):
        if error.status in (400, 403, 404, 429):
            return f"http_{error.status}"
        return "http_other"
    if isinstance(error, (TimeoutError, subprocess.TimeoutExpired)):
        return "timeout"
    if isinstance(error, ssl.SSLError):
        return "tls"
    if isinstance(error, socket.gaierror):
        return "dns"
    if isinstance(error, (ConnectionError, http.client.HTTPException)):
        return "transport"
    if isinstance(error, ValueError):
        return {"Invalid media response": "size", "Incomplete media response": "range",
                "Invalid media type": "mime", "Incomplete MP4": "body",
                "Unapproved media host": "host", "Unapproved DNS result": "dns",
                "Invalid player header": "header"}.get(str(error), "invalid")
    return "internal"


def samples(values):
    if len(values) != 2 or len(set(values)) != 2 or not all(
        re.fullmatch(r"https://ok\.ru/video/[1-9][0-9]{0,19}", v) for v in values
    ):
        raise ValueError("Two distinct public OK.ru video pages required")
    return values


def media_target(value):
    u = urlsplit(value)
    if u.scheme != "https" or not re.fullmatch(
        r"(?:[A-Za-z0-9-]+\.)+okcdn\.ru", u.netloc, re.ASCII
    ) or u.fragment or not u.path.startswith("/"):
        raise ValueError("Unapproved media host")
    return u


def download(value, page, agent, output=None):
    u = media_target(value)
    if not re.fullmatch(r"https://ok\.ru/video/[1-9][0-9]{0,19}", page):
        raise ValueError("Invalid video page")
    if not re.fullmatch(r"[ -~]{1,512}", agent):
        raise ValueError("Invalid player header")
    hosts = socket.getaddrinfo(u.hostname, 443, type=socket.SOCK_STREAM)
    if not hosts or any(not ipaddress.ip_address(h[4][0]).is_global for h in hosts):
        raise ValueError("Unapproved DNS result")
    # Use the validated address with original TLS SNI and Host. No redirects.
    addresses = list(dict.fromkeys(h[4][0] for h in hosts))
    return fetch_pinned(u, page, agent, output, addresses[:2])


def fetch_pinned(u, page, agent, output, addresses):
    # One alternate validated IP on a failed connection, before any body is read.
    for index, address in enumerate(addresses):
        try:
            return fetch_one(u, page, agent, output, address)
        except ConnectionUnavailable:
            if index + 1 == len(addresses):
                raise


class ConnectionUnavailable(ConnectionError):
    pass


def fetch_one(u, page, agent, output, address):
    conn = http.client.HTTPSConnection(u.hostname, timeout=8, context=ssl.create_default_context())
    conn._create_connection = lambda *args: socket.create_connection((address, 443), timeout=8)
    try:
        try:
            conn.connect()
        except (ConnectionRefusedError, ConnectionResetError, TimeoutError) as error:
            raise ConnectionUnavailable() from error
        conn.request("GET", u.path + ("?" + u.query if u.query else ""),
                     headers={"Range": "bytes=0-" if output else "bytes=0-1023",
                              "Accept-Encoding": "identity", "User-Agent": agent,
                              "Referer": page, "Accept": "*/*"})
        response = conn.getresponse()
        if output and response.status not in (200, 206):
            raise MediaStatusError(response.status)
        size = int(response.getheader("Content-Length", "0"))
        if output:
            if not 1024 <= size <= 48_000_000:
                raise ValueError("Invalid media response")
            if response.status == 206 and response.getheader("Content-Range") != f"bytes 0-{size-1}/{size}":
                raise ValueError("Incomplete media response")
            if response.getheader("Content-Type", "").split(";")[0].lower() != "video/mp4":
                raise ValueError("Invalid media type")
            with open(output, "xb") as target:
                left = size
                while left:
                    block = response.read(min(left, 65536))
                    if not block or (left == size and block[4:8] != b"ftyp"):
                        raise ValueError("Incomplete MP4")
                    target.write(block)
                    left -= len(block)
            return
        body = response.read(1024)
        valid = (response.status == 206 and len(body) == 1024 and body[4:8] == b"ftyp"
                 and bool(re.fullmatch(r"bytes 0-1023/[0-9]+", response.getheader("Content-Range", ""))))
        return {"http": response.status, "mp4Prefix": valid}
    finally:
        conn.close()


def extract_metadata(url):
    if not re.fullmatch(r"https://ok\.ru/video/[1-9][0-9]{0,19}", url):
        raise ValueError("Invalid input")
    command = [
        sys.executable, "-m", "yt_dlp", "--ignore-config", "--no-plugin-dirs",
        "--no-cache-dir", "--no-playlist", "--skip-download", "--dump-single-json",
        "--use-extractors", "Odnoklassniki,-generic", "--socket-timeout", "10",
        "--retries", "0", "--extractor-retries", "0", "--", url
    ]
    # Leave time under the Runner's 35 s deadline for the single media GET and probe.
    deadline = time.monotonic() + 20
    for attempt in range(2):
        remaining = deadline - time.monotonic()
        if remaining <= 0:
            raise TimeoutError()
        result = subprocess.run(command, capture_output=True, timeout=remaining)
        if not result.returncode or attempt:
            break
        # Only the dedicated extractor's missing player error is transient.
        message = result.stderr.lower()
        if (not re.search(rb"error: \[odnoklassniki\] [0-9]+: unable to extract player\b", message)
                or message.count(b"error:") != 1
                or re.search(rb"http error|429|403|captcha|sign in|login|private|restricted|blocked|rate.limit|denied", message)
                or deadline - time.monotonic() < 4):
            break
        time.sleep(1)
    return result


def inspect(url, output=None):
    result = extract_metadata(url)
    if result.returncode:
        if b"HTTP Error 429" in result.stderr:
            return {"status": "http_429"}
        if b"Unable to extract player" in result.stderr:
            return {"status": "missing-player"}
        return {"status": "extraction-failed"}
    metadata = json.loads(result.stdout)
    if metadata.get("extractor_key") != "Odnoklassniki":
        return {"status": "wrong-extractor"}
    formats = [f for f in metadata.get("formats", []) if f.get("protocol") == "https"
               and f.get("ext") == "mp4" and f.get("vcodec") != "none" and f.get("acodec") != "none"]
    if not formats:
        return {"status": "no-progressive-candidate"}
    # OK.ru can omit dimensions. Start with the lowest progressive rendition
    # when no height is advertised. ffprobe enforces the final cap.
    known = [f for f in formats if isinstance(f.get("height"), int) and 0 < f["height"] <= 720]
    selected = max(known, key=lambda f: f["height"]) if known else formats[0]
    probe = download(selected["url"], url, selected["http_headers"]["User-Agent"], output)
    if output:
        return {"sourceId": url.rsplit("/", 1)[1], "extractor": "Odnoklassniki", "title": "OK.ru video"}
    return {"status": "needs-browser-verification" if probe["mp4Prefix"] else "delivery-blocked",
            "candidates": len(formats), **probe}


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--reviewed-samples-stdin", action="store_true")
    parser.add_argument("--artifact", nargs=2)
    args = parser.parse_args()
    if args.artifact:
        try:
            result = inspect(*args.artifact)
            if result.get("extractor") != "Odnoklassniki":
                sys.exit("okru:" + result["status"])
            print(json.dumps(result))
        except Exception as error:
            sys.exit("okru:" + failure_stage(error))
        sys.exit(0)
    if not args.reviewed_samples_stdin:
        parser.error("No network requests without explicit sample review")
    try:
        raw = sys.stdin.read(513)
        if len(raw) > 512:
            raise ValueError()
        urls = samples(raw.splitlines())
        from yt_dlp.version import __version__
        if __version__ != VERSION:
            raise ValueError()
    except Exception:
        sys.exit("Invalid inputs or unexpected extractor version")
    for i, url in enumerate(urls, 1):
        try:
            report = inspect(url)
        except Exception as error:
            report = {"status": "blocked", "errorClass": type(error).__name__}
        print(json.dumps({"sample": i, **report}), flush=True)
        if not report.get("mp4Prefix"):
            sys.exit(1)

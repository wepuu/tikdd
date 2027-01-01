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
from urllib.parse import urlsplit

VERSION = "2026.12.12"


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


def read_prefix(value):
    u = media_target(value)
    hosts = socket.getaddrinfo(u.hostname, 443, type=socket.SOCK_STREAM)
    if not hosts or any(not ipaddress.ip_address(h[4][0]).is_global for h in hosts):
        raise ValueError("Unapproved DNS result")
    # Use the validated address with original TLS SNI and Host. No redirects.
    address = hosts[0][4][0]
    conn = http.client.HTTPSConnection(u.hostname, timeout=8, context=ssl.create_default_context())
    conn._create_connection = lambda *args: socket.create_connection((address, 443), timeout=8)
    try:
        conn.request("GET", u.path + ("?" + u.query if u.query else ""),
                     headers={"Range": "bytes=0-1023", "Accept-Encoding": "identity"})
        response = conn.getresponse()
        body = response.read(1024)
        valid = (response.status == 206 and len(body) == 1024 and body[4:8] == b"ftyp"
                 and bool(re.fullmatch(r"bytes 0-1023/[0-9]+", response.getheader("Content-Range", ""))))
        return {"http": response.status, "mp4Prefix": valid}
    finally:
        conn.close()


def inspect(url):
    result = subprocess.run([
        sys.executable, "-m", "yt_dlp", "--ignore-config", "--no-plugin-dirs",
        "--no-cache-dir", "--no-playlist", "--skip-download", "--dump-single-json",
        "--use-extractors", "Odnoklassniki,-generic", "--socket-timeout", "10",
        "--retries", "0", "--extractor-retries", "0", "--", url
    ], capture_output=True, timeout=40)
    if result.returncode:
        return {"status": "extraction-failed"}
    metadata = json.loads(result.stdout)
    if metadata.get("extractor_key") != "Odnoklassniki":
        return {"status": "wrong-extractor"}
    formats = [f for f in metadata.get("formats", []) if f.get("protocol") == "https"
               and f.get("ext") == "mp4" and f.get("vcodec") != "none" and f.get("acodec") != "none"]
    if not formats:
        return {"status": "no-progressive-candidate"}
    probe = read_prefix(formats[-1]["url"])
    return {"status": "needs-browser-verification" if probe["mp4Prefix"] else "delivery-blocked",
            "candidates": len(formats), **probe}


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--reviewed-samples-stdin", action="store_true")
    if not parser.parse_args().reviewed_samples_stdin:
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

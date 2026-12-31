"""NL loopback handoff. Called under production-release.sh's deployment lock."""
import os
import pathlib
import shutil
import subprocess
import sys
import tempfile
import time

PORTS = {
    "api": (3400, 4000, "/health/ready", 1),
    "delivery": (3402, 4002, "/health/ready", 2),
    "web": (3300, 3000, "/api/internal/content/health", 2),
    "admin": (3301, 3001, "/api/admin/health", 1),
}


def run(*args, **kwargs):
    return subprocess.check_output(args, text=True, timeout=60, **kwargs).strip()


def require(ok, message):
    if not ok:
        raise SystemExit(message)


def wait_for(check, reason, seconds=90):
    for _ in range(seconds):
        if check():
            return
        time.sleep(1)
    raise SystemExit(reason)


def healthy(port, path):
    try:
        return run("curl", "-s", "--max-time", "3", "-o", "/dev/null", "-w", "%{http_code}",
                   f"http://127.0.0.1:{port}{path}") == "200"
    except subprocess.CalledProcessError:
        return False


def switch(data, old, new, expected):
    src = f"proxy_pass http://127.0.0.1:{old};".encode()
    dst = f"proxy_pass http://127.0.0.1:{new};".encode()
    require(data.count(src) == expected and dst not in data, "Unexpected TikDD upstream layout")
    return data.replace(src, dst)


def replace(path, data):
    with tempfile.NamedTemporaryFile(dir=path.parent, delete=False) as f:
        f.write(data)
    shutil.copymode(path, f.name)
    os.chown(f.name, path.stat().st_uid, path.stat().st_gid)
    os.replace(f.name, path)


def workers():
    return set(run("pgrep", "-f", "^nginx: worker process$").split())


def handoff(path, old, new, count):
    require(path.is_file() and not path.is_symlink(), "Expected regular vhost")
    before = path.read_bytes()
    after = switch(before, old, new, count)
    previous = workers()
    require(previous, "No Nginx workers")
    run("nginx", "-t")
    require(path.read_bytes() == before, "Concurrent vhost edit")
    replace(path, after)
    try:
        run("nginx", "-t")
        run("nginx", "-s", "reload")
        wait_for(lambda: workers() - previous, "Reload not observed", 15)
    except BaseException:
        if path.read_bytes() == after:
            replace(path, before)
            run("nginx", "-t")
            run("nginx", "-s", "reload")
        raise
    # Never stop the serving process while a previous worker can still use it.
    wait_for(lambda: not previous.intersection(run("pgrep", "-f", "^nginx: worker process").split()),
             "Old workers still draining", 120)
    require(not run("ss", "-Htn", "state", "established", "sport", "=", f":{old}"),
            "Previous upstream still busy")
    require(run("curl", "-fsSL", "--max-time", "10", "-o", "/dev/null", "-w", "%{http_code}",
                "https://www.greatppt.com/") == "200", "Shared site check failed")


def main(action, service, compose):
    port, internal, path, count = PORTS[service]
    temp = port + 10000
    admin = service == "admin"
    vhost = pathlib.Path("/www/server/panel/vhost/nginx") / ("tikdd-admin.conf" if admin else "tikdd-origin.conf")
    name = "tikdd-bridge-" + service
    base = ["docker", "compose", "--env-file", os.environ["TIKDD_PRODUCTION_ENV_FILE"], "-f", compose,
            "--profile", "admin"]
    if action == "start":
        switch(vhost.read_bytes(), port, temp, count)
        require(healthy(port, path), "Existing upstream unavailable")
        args = ["run", "--no-deps", "--pull", "never", "-d"]
        run(*base, *args, "--name", name + ("-api" if admin else ""),
            "-p", f"127.0.0.1:{temp}:{internal}", "admin-api" if admin else service)
        if admin:
            mode = run("docker", "inspect", "-f", "{{range .Config.Env}}{{println .}}{{end}}", name + "-api")
            require("ADMIN_WRITE_MODE=full" in mode.splitlines(), "Admin mode mismatch")
            run(*base, "-f", "-", *args, "--name", name, "admin",
                input="services:\n  admin:\n    network_mode: container:tikdd-bridge-admin-api\n")
        wait_for(lambda: healthy(temp, path), "Candidate not ready")
    elif action in ("activate", "restore"):
        restore = action == "restore"
        target = port if restore else temp
        wait_for(lambda: healthy(target, path), "Target not ready")
        handoff(vhost, temp if restore else port, target, count)
        require(healthy(target, path), "Upstream unavailable after reload")
        if restore:
            for container in ([name, name + "-api"] if admin else [name]):
                run("docker", "stop", "-t", "30", container)
                run("docker", "rm", container)
    else:
        raise SystemExit("Unknown bridge action")
    print(f"bridge={action} service={service} target_ready=true", flush=True)


if __name__ == "__main__":
    main(*sys.argv[1:])

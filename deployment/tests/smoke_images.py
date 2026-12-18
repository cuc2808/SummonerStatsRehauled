"""Local production-image smoke test. Disposable network/DB; never contacts the server or Riot."""
import gzip
import json
from pathlib import Path
import re
import socket
import subprocess
import sys
import tempfile
import time
import urllib.error
import urllib.request
import uuid

root = Path(__file__).resolve().parents[2]
suffix = uuid.uuid4().hex[:8]
network = "summonerstats-smoke-" + suffix
edge = network + "-edge"
names = {key: network + "-" + key for key in ("db", "backend", "frontend", "proxy")}
created = []
with socket.socket() as reservation:
    reservation.bind(("127.0.0.1", 0))
    test_port = reservation.getsockname()[1]
test_origin = "http://127.0.0.1:" + str(test_port)

def docker(*args, input=None, check=True):
    return subprocess.run(["docker", *args], input=input, text=True, capture_output=True, check=check, timeout=120)

def run(key, *args):
    docker("run", "-d", "--name", names[key], "--network", network, *args)
    created.append(names[key])

def endpoint(key, port):
    result = docker("port", names[key], str(port), check=False)
    if result.returncode:
        state = docker("inspect", names[key], "--format", "{{json .State}} {{json .NetworkSettings.Ports}}").stdout
        print("Test container diagnostics:", key, state, flush=True)
        print(docker("logs", "--tail", "20", names[key], check=False).stderr, flush=True)
        raise AssertionError("Disposable test port was not published")
    binding = result.stdout.strip()
    return "http://" + binding

def request(base, path, *, body=None, method=None, token=None, headers=None, status=200):
    data = None if body is None else json.dumps(body).encode()
    sent = {"Content-Type": "application/json"} if data is not None else {}
    if path.startswith("/api/"):
        sent["Origin"] = "https://summonerstats.com"
    if token:
        sent["Authorization"] = "Bearer " + token
    sent.update(headers or {})
    req = urllib.request.Request(base + path, data=data, method=method, headers=sent)
    try:
        response = urllib.request.urlopen(req, timeout=10)
    except urllib.error.HTTPError as error:
        response = error
    with response:
        payload = response.read()
        assert response.status == status, "Unexpected HTTP status for " + path + ": " + str(response.status)
        return payload, response.headers

docker("network", "create", "--internal", network)
docker("network", "create", edge)
try:
    with tempfile.TemporaryDirectory(prefix="summonerstats-smoke-") as directory:
        run("db", "-e", "POSTGRES_USER=phase9", "-e", "POSTGRES_PASSWORD=temporary-smoke-password",
            "-e", "POSTGRES_DB=summonerstats", "postgres:16.2")
        for _ in range(60):
            if docker("exec", names["db"], "pg_isready", "-h", "127.0.0.1", "-U", "phase9", "-d", "summonerstats", check=False).returncode == 0:
                break
            time.sleep(.5)
        else:
            raise AssertionError("Disposable database did not start")
        for file in ("migrate-match-archive.sql", "migrate-match-collection.sql", "migrate-match-timeline.sql", "migrate-archive-performance.sql"):
            docker("exec", "-i", names["db"], "psql", "-U", "phase9", "-d", "summonerstats", "-v", "ON_ERROR_STOP=1",
                   input=(root / "deployment" / file).read_text())

        run("backend", "--platform", "linux/amd64", "--memory=512m",
            "-e", "JAVA_TOOL_OPTIONS=-Xmx256m", "-e", "DEPLOYED=true", "-e", "DB_NAME=summonerstats",
            "-e", "CONNECTION_STR=jdbc:postgresql://" + names["db"] + ":5432/",
            "-e", "DB_USERNAME=phase9", "-e", "DB_PASSWORD=temporary-smoke-password",
            "-e", "ISSUER=SummonerStats", "-e", "TOKEN_EXPIRE_TIME=3600000",
            "-e", "SECRET_KEY=phase9-test-only-signing-key-at-least-32-bytes",
            "-e", "API_KEY=RGAPI-test-only-no-real-key", "-e", "COLLECTOR_ENABLED=false",
            "-e", "CORS_EXTRA_ORIGINS=" + test_origin,
            "summonerstats-backend:phase9-local")
        for _ in range(120):
            try:
                result = docker("exec", names["backend"], "curl", "--max-time", "2", "-fsS", "http://127.0.0.1:7070/auth/test", check=False)
                assert result.returncode == 0 and json.loads(result.stdout)["msg"] == "Hello from Open"
                break
            except (OSError, AssertionError):
                time.sleep(.5)
        else:
            raise AssertionError("Production backend image did not become ready")
        print("PASS: amd64 production backend started with environment-only configuration and 256 MiB heap", flush=True)

        run("frontend", "--platform", "linux/amd64", "summonerstats-frontend:phase9-local")
        docker("exec", names["frontend"], "nginx", "-t")
        # Use the repository's real location blocks, omitting host-only TLS and optional headers module.
        config = (root / "deployment/nginx-summonerstats.conf").read_text().split("    listen 443 ssl")[0]
        config = "\n".join(line for line in config.splitlines() if "more_clear_headers" not in line)
        config = config.replace("http://127.0.0.1:7070", "http://" + names["backend"] + ":7070")
        config = config.replace("http://127.0.0.1:8081", "http://" + names["frontend"] + ":80") + "\n    listen 80;\n}\n"
        proxy_config = Path(directory) / "proxy.conf"
        proxy_config.write_text(config)
        binding = "127.0.0.1:" + str(test_port) + ":80"
        run("proxy", "--network", edge, "-p", binding, "-v", str(proxy_config) + ":/etc/nginx/conf.d/default.conf:ro", "nginx:stable-alpine")
        docker("exec", names["proxy"], "nginx", "-t")
        proxy = endpoint("proxy",80)
        for _ in range(20):
            try:
                request(proxy,"/api/auth/test")
                break
            except OSError:
                time.sleep(.25)
        else:
            raise AssertionError("Reverse proxy did not become ready")
        for path in ("/", "/profile", "/champions/Ahri"):
            body, headers = request(proxy,path)
            assert "text/html" in headers["Content-Type"] and b'type="module"' in body
            assert "no-cache" in headers["Cache-Control"]
        request(proxy,"/api/route-that-does-not-exist",status=404)
        rejected = docker("exec", names["frontend"], "wget", "-S", "-O", "-", "http://127.0.0.1/api/auth/test", check=False)
        assert rejected.returncode != 0 and "404" in rejected.stderr
        index = request(proxy,"/")[0].decode()
        asset = re.search(r'src="(/assets/[^"]+\.js)"',index).group(1)
        plain, _ = request(proxy,asset)
        compressed, headers = request(proxy,asset,headers={"Accept-Encoding":"gzip"})
        assert headers.get("Content-Encoding") == "gzip" and gzip.decompress(compressed) == plain
        assert "immutable" in headers["Cache-Control"]
        request(proxy,"/assets/missing-file.js",status=404)
        print("PASS: Nginx /api routing, SPA deep links, missing assets and gzip (" + str(len(plain)) + " -> " + str(len(compressed)) + " bytes)", flush=True)

        request(proxy,"/api/user/me",status=401)
        token = json.loads(request(proxy,"/api/auth/register",body={"username":"phase9-smoke-user","password":"phase9-synthetic-password"})[0])["token"]
        assert json.loads(request(proxy,"/api/auth/login",body={"username":"phase9-smoke-user","password":"phase9-synthetic-password"})[0])["token"]
        profile = json.loads(request(proxy,"/api/user/me",method="PUT",token=token,body={"displayName":"Phase 9","profilePicId":"29"})[0])
        assert profile["displayName"] == "Phase 9"
        request(proxy,"/api/user/me",token=token,headers={"Origin":"https://untrusted.invalid"},status=400)
        assert json.loads(request(proxy,"/api/user/me",token=token)[0])["displayName"] == "Phase 9"
        accounts = json.loads(request(proxy,"/api/user/me/tracked-accounts",token=token,method="POST",
                        body={"gameName":"SyntheticPlayer","tagLine":"TEST","region":"eun1"})[0])
        assert len(accounts) == 1
        assert len(json.loads(request(proxy,"/api/user/me/tracked-accounts",token=token)[0])) == 1
        statistics = json.loads(request(proxy,"/api/account/player-1/statistics")[0])
        assert statistics["sample"]["scope"] == "LOCAL_ARCHIVE" and statistics["statistics"]["gamesPlayed"] == 0
        request(proxy,"/api/account/player-1/statistics?rank=GOLD",status=400)
        request(proxy,"/api/match/EUN1_1/timeline?region=asia",status=400)
        print("PASS: registration/login, authorization, persisted profile/tracked-account updates, empty statistics and invalid filters", flush=True)
        print("PASS: complete production-image smoke test (isolated network; no server or Riot access)", flush=True)
        if "--browser" in sys.argv:
            request(proxy,"/api/user/me/tracked-accounts?gameName=SyntheticPlayer&tagLine=TEST&region=eun1",method="DELETE",token=token)
            print("BROWSER_SMOKE_URL=" + proxy, flush=True)
            # Optional five-minute window for checking the real built client. Ctrl-C cleans up immediately.
            for _ in range(300):
                time.sleep(1)
finally:
    for name in reversed(created):
        docker("rm", "-f", "-v", name, check=False)
    docker("network", "rm", network, check=False)
    docker("network", "rm", edge, check=False)

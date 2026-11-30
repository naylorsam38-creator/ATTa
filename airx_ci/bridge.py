#!/usr/bin/env python3
"""Rendezvous between the model-host runner and the app runner (test infrastructure only).
  bridge.py publish <url>   host: record the model endpoint on branch airx-bridge for this workflow run
  bridge.py wait <outfile>  app:  wait for this run's endpoint, write models.local.env
  bridge.py hold            host: stay alive until the app runner writes done.json (or 340 min)
  bridge.py done            app:  tell the host to shut down"""
import json, os, pathlib, subprocess, sys, tempfile, time
repo = os.environ.get("GITHUB_REPOSITORY", "naylorsam38-creator/ATTa"); run = os.environ.get("GITHUB_RUN_ID", "0"); tok = os.environ.get("GITHUB_TOKEN", "")
pub = "https://x-access-token:%s@github.com/%s.git" % (tok, repo); ro = "https://github.com/%s.git" % repo
def g(d, *a): return subprocess.run(["git", "-C", str(d)] + list(a), capture_output=True, text=True)
def fetch():
    d = pathlib.Path(tempfile.mkdtemp()); subprocess.run(["git", "clone", "-q", "--depth", "1", "--branch", "airx-bridge", ro, str(d)], capture_output=True)
    return d
def read(name):
    d = fetch(); f = d / name
    try: return json.loads(f.read_text()) if f.exists() else None
    except Exception: return None
def write(name, obj):
    d = pathlib.Path(tempfile.mkdtemp()); subprocess.run(["git", "clone", "-q", "--depth", "1", "--branch", "airx-bridge", pub, str(d)], capture_output=True)
    if not (d / ".git").exists():
        subprocess.run(["git", "init", "-q", str(d)]); g(d, "checkout", "-q", "-b", "airx-bridge"); g(d, "remote", "add", "origin", pub)
    (d / name).write_text(json.dumps(obj)); g(d, "config", "user.name", "airx-ci"); g(d, "config", "user.email", "airx-ci@users.noreply.github.com")
    g(d, "add", "-A"); g(d, "commit", "-qm", name + " " + run)
    for i in range(4):
        if g(d, "push", "-q", "-f", "origin", "HEAD:airx-bridge").returncode == 0: return True
        time.sleep(3)
    return False
cmd = sys.argv[1]
if cmd == "publish":
    print("published", write("bridge.json", {"run": run, "url": sys.argv[2], "at": time.time()}))
elif cmd == "wait":
    t0 = time.time()
    while time.time() - t0 < 1500:
        b = read("bridge.json")
        if b and b.get("run") == run:
            url = b["url"].rstrip("/")
            pathlib.Path(sys.argv[2]).write_text("MODEL_SERVICE_URL=%s\nMODEL_API_KEY=airx-ci\nMODEL_NORMAL=llama3.2:3b\nMODEL_CODER=qwen2.5-coder:14b\nMODEL_CONTEXT=8192\n" % url)
            print("model host:", url); sys.exit(0)
        time.sleep(10)
    print("model host never appeared"); sys.exit(2)
elif cmd == "hold":
    t0 = time.time()
    while time.time() - t0 < 340 * 60:
        d = read("done.json")
        if d and d.get("run") == run: print("done signal received"); break
        time.sleep(30)
elif cmd == "done":
    print("done", write("done.json", {"run": run, "at": time.time()}))

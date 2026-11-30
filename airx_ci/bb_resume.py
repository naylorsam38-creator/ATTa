#!/usr/bin/env python3
"""Resume a Big Builds run from the checkpoint DB against the REAL Hub + REAL Ollama models. Evidence only; nothing simulated.
Usage: bb_resume.py <run_id> <form_id> <out_dir> <budget_minutes>"""
import base64, json, os, pathlib, subprocess, sys, time, urllib.request, urllib.error
rid, fid, out, budget = sys.argv[1], sys.argv[2], pathlib.Path(sys.argv[3]), int(sys.argv[4])
out.mkdir(parents=True, exist_ok=True)
home = pathlib.Path(os.environ["LOCALAPPDATA"]) / "airexploit-local"
cfg = dict(l.split("=", 1) for l in (home / "owner.txt").read_text().splitlines() if "=" in l and not l.startswith("#"))
H = {"Authorization": "Basic " + base64.b64encode(("owner:" + cfg["PASSWORD"]).encode()).decode(), "X-Panel-Key": cfg["PANEL_KEY"], "Origin": "http://localhost:5100", "Content-Type": "application/json"}
BASE = "http://localhost:5100"
log = open(out / "timeline.txt", "a", encoding="utf-8")
def say(m):
    line = time.strftime("%H:%M:%S ") + m; print(line, flush=True); log.write(line + "\n"); log.flush()
def api(method, path, body=None, timeout=120):
    req = urllib.request.Request(BASE + path, method=method, headers=H, data=json.dumps(body).encode() if body is not None else None)
    try:
        with urllib.request.urlopen(req, timeout=timeout) as r: return r.status, json.loads(r.read() or b"null")
    except urllib.error.HTTPError as e:
        try: return e.code, json.loads(e.read())
        except Exception: return e.code, None
    except Exception as e: return 0, {"error": str(e)}
def publish(tag):
    subprocess.run([sys.executable, str(pathlib.Path(__file__).parent / "publish.py"), str(out), sys.argv[5] if len(sys.argv) > 5 else "bigbuilds", tag], check=False)
t0 = time.time()
for _ in range(60):
    st, _b = api("GET", "/auth/state", timeout=5)
    if st: break
    time.sleep(2)
say("hub reachable status=%s" % st)
st0, rv0 = api("GET", "/panel/bbplan/runs/" + rid)
if st0 != 200:
    say("ABORT: run %s not found in the restored database (status %s %s)" % (rid, st0, json.dumps(rv0)[:200])); publish("bigbuilds abort"); sys.exit(2)
st, slots = api("GET", "/panel/bbplan/slots"); say("slots before: %s %s" % (st, json.dumps(slots)[:600]))
models = sorted((slots or {}).get("loaded_models", []), key=lambda m: (0 if "14b" in m else (1 if "7b" in m else 2), m))  # strongest first
pick = {"planner": next((m for m in models if "qwen" in m), None), "coder": next((m for m in models if "qwen" in m), None), "tester": next((m for m in models if "llama" in m), None)}
for role, m in pick.items():
    if m: st, b = api("PUT", "/panel/bbplan/slots/" + role, {"model": m}); say("slot %s -> %s : %s %s" % (role, m, st, json.dumps(b)[:160]))
st, slots = api("GET", "/panel/bbplan/slots"); say("slots after: %s" % json.dumps(slots)[:800])
last = None; n = 0; lastpub = time.time()
while time.time() - t0 < budget * 60:
    st, rv = api("GET", "/panel/bbplan/runs/" + rid)
    n += 1
    snap = json.dumps(rv, sort_keys=True)
    if snap != last:
        say("run %s state=%s slices=%s stuck=%s" % (rid, (rv or {}).get("state"), [(s["id"], s["state"]) for s in (rv or {}).get("slices", [])], bool((rv or {}).get("stuck"))))
        (out / ("run-%03d.json" % n)).write_text(json.dumps(rv, indent=1)); last = snap
    sl = [s["state"] for s in (rv or {}).get("slices", [])]
    if sl and all(s == "PASSED" for s in sl): say("ALL SLICES PASSED"); break
    stk = (rv or {}).get("stuck")
    if stk:
        say("RUN STUCK: %s" % json.dumps(stk)[:600])
        recoveries = globals().get("recoveries", 0)
        if stk.get("kind") == "MODEL_NOT_CONNECTED" and recoveries < 5:
            # the Hub's own documented recovery (option A): load the models into the slots again and press Continue
            globals()["recoveries"] = recoveries + 1
            for role, m in pick.items():
                if m: say("re-connect %s -> %s : %s" % (role, m, api("PUT", "/panel/bbplan/slots/" + role, {"model": m})[0]))
            st, b = api("POST", "/panel/bbplan/runs/" + rid + "/stuck/choose", {"option": "A"}); say("stuck choose A: %s %s" % (st, json.dumps(b)[:200]))
            time.sleep(20); continue
        if stk.get("kind") == "SLICE_FAILED_REPEATEDLY" and globals().get("slice_cycles", 0) < 2:
            # bounded: at most two further owner-A cycles (a fresh set of tries, each given the tester's exact rejection reasons)
            globals()["slice_cycles"] = globals().get("slice_cycles", 0) + 1
            st, b = api("POST", "/panel/bbplan/runs/" + rid + "/stuck/choose", {"option": "A"}); say("slice cycle %d: stuck choose A: %s" % (globals()["slice_cycles"], st))
            time.sleep(20); continue
        break
    if time.time() - lastpub > 420: publish("bigbuilds progress"); lastpub = time.time()
    time.sleep(20)
# evidence: events and the generated workspace
import sqlite3
db = home / "data" / "bbplan.db"
try:
    c = sqlite3.connect("file:%s?mode=ro" % db.as_posix(), uri=True)
    with open(out / "events.txt", "w", encoding="utf-8") as f:
        for r in c.execute("select * from bp_events order by rowid"): f.write(str(r)[:600] + "\n")
    with open(out / "exec.txt", "w", encoding="utf-8") as f:
        for r in c.execute("select * from bp_exec"): f.write(str(r)[:400] + "\n")
except Exception as e: say("events dump failed: %s" % e)
ws = home / "data" / "bbplan" / rid / "workspace"
if ws.exists():
    import shutil; shutil.copytree(ws, out / "workspace", dirs_exist_ok=True); say("workspace copied: %s files" % sum(1 for _ in ws.rglob("*") if _.is_file()))
publish("bigbuilds final")

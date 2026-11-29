#!/usr/bin/env python3
"""Publish a results folder to branch airx-results (never touches the code checkout). Usage: publish.py <srcdir> <name> [message]"""
import os, shutil, subprocess, sys, pathlib, time
src, name = pathlib.Path(sys.argv[1]), sys.argv[2]; msg = sys.argv[3] if len(sys.argv) > 3 else "results " + name
work = pathlib.Path(os.environ.get("RUNNER_TEMP", ".")) / "airx-results-clone"
repo = os.environ.get("GITHUB_REPOSITORY", "naylorsam38-creator/ATTa"); tok = os.environ.get("GITHUB_TOKEN", "")
url = "https://x-access-token:%s@github.com/%s.git" % (tok, repo)
def g(*a, check=True):
    return subprocess.run(["git", "-C", str(work)] + list(a), capture_output=True, text=True, check=check)
if not (work / ".git").exists():
    r = subprocess.run(["git", "clone", "--depth", "1", "--branch", "airx-results", url, str(work)], capture_output=True, text=True)
    if r.returncode:
        work.mkdir(parents=True, exist_ok=True); subprocess.run(["git", "-C", str(work), "init", "-q"]); g("checkout", "-q", "-b", "airx-results"); g("remote", "add", "origin", url)
g("config", "user.name", "airx-ci"); g("config", "user.email", "airx-ci@users.noreply.github.com")
dest = work / "results" / name
if dest.exists(): shutil.rmtree(dest)
shutil.copytree(src, dest, ignore=shutil.ignore_patterns("owner.txt*", "*.key"))
g("add", "-A"); g("commit", "-qm", msg, check=False)
for i in range(4):
    g("pull", "-q", "--rebase", "origin", "airx-results", check=False)
    p = g("push", "-q", "origin", "HEAD:airx-results", check=False)
    if p.returncode == 0: print("published", name); break
    time.sleep(5 * (i + 1))
else: print("publish failed:", p.stderr[-300:])

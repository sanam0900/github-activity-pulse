import sys
import os
sys.path.insert(0, os.path.dirname(__file__))

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from pipeline import fetch_last_n_hours
from anomaly import compute_zscore
from github_api import enrich_trending, get_github_trending
from llm import add_summaries
from datetime import datetime, timezone
from collections import defaultdict, Counter
import threading
import time
import json

app = FastAPI(title="GitHub Activity Pulse")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

_cache = {}
CACHE_TTL = 600
_build_lock = threading.Lock()
_building = False
_first_seen: dict[str, str] = {}

VELOCITY_FILE = os.path.join(os.path.dirname(__file__), "..", "data", "velocity.json")


def is_stale(key: str) -> bool:
    if key not in _cache:
        return True
    return (datetime.now(timezone.utc) - _cache[key]["ts"]).total_seconds() > CACHE_TTL


def cached(key: str, value):
    _cache[key] = {"data": value, "ts": datetime.now(timezone.utc)}
    return value


def _wait_for(key: str, max_secs: int):
    for _ in range(max_secs):
        if not is_stale(key):
            return _cache[key]["data"]
        time.sleep(1)
    return None


def _trending_since(repo_name: str) -> str:
    now = datetime.now(timezone.utc)
    if repo_name not in _first_seen:
        _first_seen[repo_name] = now.isoformat()
        return "just now"
    first = datetime.fromisoformat(_first_seen[repo_name])
    hours = int((now - first).total_seconds() / 3600)
    return "< 1h" if hours < 1 else f"{hours}h"


def _update_velocity(enriched: list[dict]):
    try:
        os.makedirs(os.path.dirname(VELOCITY_FILE), exist_ok=True)
        history = {}
        if os.path.exists(VELOCITY_FILE):
            with open(VELOCITY_FILE) as f:
                history = json.load(f)
        ts = datetime.now(timezone.utc).isoformat()
        for repo in enriched[:5]:
            name = repo["repo_name"]
            if name not in history:
                history[name] = []
            history[name].append({"ts": ts, "z": round(repo["z_score"], 3)})
            history[name] = history[name][-48:]
        with open(VELOCITY_FILE, "w") as f:
            json.dump(history, f)
    except Exception as e:
        print(f"  Velocity write failed: {e}")


def build_base_cache():
    global _building
    with _build_lock:
        if _building:
            return
        _building = True
    try:
        _do_build()
    finally:
        _building = False


def _do_build():
    print("Pre-warming cache...")
    rows = fetch_last_n_hours(n=24)  # list of (repo_name, hour_dt, count)
    scored = compute_zscore(rows)

    all_repos = set(repo_name for repo_name, _, _ in rows)
    total_events = sum(count for _, _, count in rows)

    cached("stats", {
        "total_repos": len(all_repos),
        "trending_count": sum(1 for r in scored if r["is_trending"]),
        "total_events": total_events,
        "hours_analyzed": 24,
    })

    # Hourly activity chart
    hour_totals = defaultdict(int)
    for _, hour, count in rows:
        hour_totals[hour.isoformat()] += count
    activity = [{"hour": h, "count": c} for h, c in sorted(hour_totals.items())]
    cached("activity", {
        "activity": activity,
        "total_repos": len(all_repos),
        "total_events": total_events,
    })

    # Per-repo sparkline
    repo_hourly = defaultdict(list)
    for repo_name, hour, count in rows:
        repo_hourly[repo_name].append({"hour": hour.isoformat(), "count": count})
    for v in repo_hourly.values():
        v.sort(key=lambda x: x["hour"])

    # Live feed: top repos from latest hour
    if rows:
        latest_hour = max(hour for _, hour, _ in rows)
        feed_counts = defaultdict(int)
        for repo_name, hour, count in rows:
            if hour == latest_hour:
                feed_counts[repo_name] += count
        feed = [{"repo": r, "count": c, "hour": latest_hour.isoformat()}
                for r, c in sorted(feed_counts.items(), key=lambda x: -x[1])[:50]]
        cached("feed", {"events": feed, "hour": latest_hour.isoformat()})

    # Enrich top repos
    enriched = enrich_trending(scored[:8], min_stars=5)
    enriched = add_summaries(enriched)

    for repo in enriched:
        repo["hourly"] = repo_hourly.get(repo["repo_name"], [])
        repo["trending_since"] = _trending_since(repo["repo_name"])

    cached("trending", {"repos": enriched})

    # Languages
    lang_counts = Counter(r["language"] for r in enriched if r.get("language"))
    cached("languages", {
        "languages": [{"language": l, "count": c} for l, c in lang_counts.most_common()]
    })

    _update_velocity(enriched)
    if os.path.exists(VELOCITY_FILE):
        with open(VELOCITY_FILE) as f:
            cached("velocity", json.load(f))

    def _fetch_gh_trending():
        try:
            gh_trending = get_github_trending()
            our_names = {r["repo_name"].lower() for r in enriched}
            gh_names = {r.lower() for r in gh_trending}
            only_ours = [r["full_name"] for r in enriched if r["repo_name"].lower() not in gh_names]
            overlap = [r["full_name"] for r in enriched if r["repo_name"].lower() in gh_names]
            cached("comparison", {
                "github_trending": gh_trending[:25],
                "our_trending": [r["full_name"] for r in enriched],
                "overlap": overlap,
                "only_ours": only_ours,
                "only_github": [r for r in gh_trending if r.lower() not in our_names],
            })
        except Exception as e:
            print(f"  GitHub trending fetch failed: {e}")

    threading.Thread(target=_fetch_gh_trending, daemon=True).start()
    print("Cache ready.")


@app.on_event("startup")
async def startup():
    thread = threading.Thread(target=build_base_cache, daemon=True)
    thread.start()


@app.get("/api/stats")
def get_stats():
    if not is_stale("stats"):
        return _cache["stats"]["data"]
    if _building:
        result = _wait_for("stats", 60)
        if result: return result
    else:
        build_base_cache()
    return _cache.get("stats", {}).get("data", {"error": "Cache not ready yet"})


@app.get("/api/activity")
def get_activity():
    if not is_stale("activity"):
        return _cache["activity"]["data"]
    if _building:
        result = _wait_for("activity", 60)
        if result: return result
    else:
        build_base_cache()
    return _cache.get("activity", {}).get("data", {"activity": [], "total_repos": 0, "total_events": 0})


@app.get("/api/trending")
def get_trending():
    if not is_stale("trending"):
        return _cache["trending"]["data"]
    if _building:
        result = _wait_for("trending", 300)
        if result: return result
    else:
        build_base_cache()
    return _cache.get("trending", {}).get("data", {"repos": []})


@app.get("/api/languages")
def get_languages():
    if not is_stale("languages"):
        return _cache["languages"]["data"]
    if _building:
        result = _wait_for("languages", 300)
        if result: return result
    else:
        build_base_cache()
    return _cache.get("languages", {}).get("data", {"languages": []})


@app.get("/api/feed")
def get_feed():
    if not is_stale("feed"):
        return _cache["feed"]["data"]
    return {"events": [], "hour": ""}


@app.get("/api/velocity")
def get_velocity():
    if "velocity" in _cache:
        return _cache["velocity"]["data"]
    return {}


@app.get("/api/comparison")
def get_comparison():
    if "comparison" in _cache:
        return _cache["comparison"]["data"]
    return {"github_trending": [], "our_trending": [], "overlap": [], "only_ours": [], "only_github": []}


if __name__ == "__main__":
    import uvicorn
    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=False)

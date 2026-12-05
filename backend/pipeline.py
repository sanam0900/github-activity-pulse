import gzip
import json
import requests
import pandas as pd
from datetime import datetime, timedelta, timezone
from pathlib import Path

GH_ARCHIVE_URL = "https://data.gharchive.org/{year}-{month:02d}-{day:02d}-{hour}.json.gz"
DATA_DIR = Path(__file__).parent.parent / "data"
DATA_DIR.mkdir(exist_ok=True)


def fetch_hour(dt: datetime) -> list[dict]:
    url = GH_ARCHIVE_URL.format(
        year=dt.year, month=dt.month, day=dt.day, hour=dt.hour
    )
    local_path = DATA_DIR / f"{dt.year}-{dt.month:02d}-{dt.day:02d}-{dt.hour}.json.gz"

    if not local_path.exists():
        print(f"Downloading {url} ...")
        r = requests.get(url, timeout=60)
        r.raise_for_status()
        local_path.write_bytes(r.content)
        print(f"Saved to {local_path}")
    else:
        print(f"Using cached {local_path.name}")

    events = []
    with gzip.open(local_path, "rt", encoding="utf-8") as f:
        for line in f:
            try:
                events.append(json.loads(line))
            except json.JSONDecodeError:
                continue
    return events


def parse_events(events: list[dict]) -> pd.DataFrame:
    rows = []
    for e in events:
        if e.get("type") not in ("WatchEvent", "ForkEvent"):
            continue
        repo = e.get("repo", {})
        rows.append({
            "event_type": e["type"],
            "repo_name": repo.get("name", ""),
            "repo_id": repo.get("id"),
            "created_at": e.get("created_at"),
        })
    df = pd.DataFrame(rows)
    if not df.empty:
        df["created_at"] = pd.to_datetime(df["created_at"], utc=True)
    return df


def fetch_last_n_hours(n: int = 24) -> pd.DataFrame:
    now = datetime.now(timezone.utc).replace(minute=0, second=0, microsecond=0)
    frames = []
    for i in range(1, n + 1):
        dt = now - timedelta(hours=i)
        try:
            events = fetch_hour(dt)
            df = parse_events(events)
            if not df.empty:
                frames.append(df)
        except Exception as ex:
            print(f"Skipping {dt}: {ex}")
    if not frames:
        return pd.DataFrame()
    return pd.concat(frames, ignore_index=True)


def aggregate_hourly(df: pd.DataFrame) -> pd.DataFrame:
    if df.empty:
        return df
    df["hour"] = df["created_at"].dt.floor("h")
    agg = (
        df.groupby(["repo_name", "hour", "event_type"])
        .size()
        .reset_index(name="count")
    )
    return agg


if __name__ == "__main__":
    print("Fetching last 3 hours from GH Archive...")
    raw = fetch_last_n_hours(n=3)
    print(f"Total events fetched: {len(raw)}")
    agg = aggregate_hourly(raw)
    print(f"Unique repos: {agg['repo_name'].nunique()}")
    print(agg.sort_values("count", ascending=False).head(10).to_string(index=False))

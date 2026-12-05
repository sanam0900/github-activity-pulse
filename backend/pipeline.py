import gzip
import json
import requests
import pandas as pd
from collections import defaultdict
from datetime import datetime, timedelta, timezone
from pathlib import Path

GH_ARCHIVE_URL = "https://data.gharchive.org/{year}-{month:02d}-{day:02d}-{hour}.json.gz"
DATA_DIR = Path(__file__).parent.parent / "data"
DATA_DIR.mkdir(exist_ok=True)


def _aggregate_hour_streaming(dt: datetime) -> dict:
    """Stream a GH Archive file and return counts per repo without holding all events in memory."""
    url = GH_ARCHIVE_URL.format(year=dt.year, month=dt.month, day=dt.day, hour=dt.hour)
    local_path = DATA_DIR / f"{dt.year}-{dt.month:02d}-{dt.day:02d}-{dt.hour}.json.gz"

    if not local_path.exists():
        print(f"Downloading {url} ...")
        r = requests.get(url, timeout=60)
        r.raise_for_status()
        local_path.write_bytes(r.content)

    counts = defaultdict(int)
    with gzip.open(local_path, "rt", encoding="utf-8") as f:
        for line in f:
            try:
                e = json.loads(line)
            except json.JSONDecodeError:
                continue
            if e.get("type") not in ("WatchEvent", "ForkEvent"):
                continue
            name = e.get("repo", {}).get("name", "")
            if name:
                counts[name] += 1
    return counts


def fetch_last_n_hours(n: int = 6) -> pd.DataFrame:
    now = datetime.now(timezone.utc).replace(minute=0, second=0, microsecond=0)
    rows = []
    for i in range(1, n + 1):
        dt = now - timedelta(hours=i)
        try:
            counts = _aggregate_hour_streaming(dt)
            for repo_name, count in counts.items():
                rows.append({"repo_name": repo_name, "hour": dt, "count": count})
        except Exception as ex:
            print(f"Skipping {dt}: {ex}")
    if not rows:
        return pd.DataFrame(columns=["repo_name", "hour", "count"])
    return pd.DataFrame(rows)


def aggregate_hourly(df: pd.DataFrame) -> pd.DataFrame:
    """df is already aggregated by hour from fetch_last_n_hours."""
    return df


if __name__ == "__main__":
    print("Fetching last 3 hours from GH Archive...")
    agg = fetch_last_n_hours(n=3)
    print(f"Unique repos: {agg['repo_name'].nunique()}")
    print(agg.sort_values("count", ascending=False).head(10).to_string(index=False))

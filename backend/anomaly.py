import math
from collections import defaultdict
from pipeline import fetch_last_n_hours


def compute_zscore(rows):
    """
    rows: list of (repo_name, hour_dt, count)
    Returns list of dicts sorted by z_score desc.
    """
    # group by repo -> sorted list of (hour, count)
    repo_hours = defaultdict(list)
    for repo_name, hour, count in rows:
        repo_hours[repo_name].append((hour, count))

    results = []
    for repo, hour_counts in repo_hours.items():
        hour_counts.sort(key=lambda x: x[0])
        counts = [c for _, c in hour_counts]
        if len(counts) < 2:
            continue
        hist = counts[:-1]
        latest = counts[-1]
        latest_hour = hour_counts[-1][0]
        mean = sum(hist) / len(hist)
        variance = sum((x - mean) ** 2 for x in hist) / len(hist)
        std = math.sqrt(variance)
        z = 0.0 if std == 0 else (latest - mean) / std
        results.append({
            "repo_name": repo,
            "latest_hour": latest_hour.isoformat(),
            "latest_count": int(latest),
            "mean_count": round(mean, 2),
            "std_count": round(std, 2),
            "z_score": round(z, 2),
            "is_trending": z > 2.0,
        })

    results.sort(key=lambda x: x["z_score"], reverse=True)
    return results


def get_trending_repos(n_hours: int = 6, top_n: int = 20):
    rows = fetch_last_n_hours(n=n_hours)
    scored = compute_zscore(rows)
    for r in scored:
        r["is_trending"] = r["z_score"] > 1.0
    return scored[:top_n]

import pandas as pd
import numpy as np
from pipeline import fetch_last_n_hours, aggregate_hourly


def compute_zscore(agg: pd.DataFrame, window_hours: int = 48) -> pd.DataFrame:
    """
    For each repo, compute z-score of its most recent hour's event count
    against its own rolling window (mean + std).
    Flags repos where z-score > 2.0 as trending.
    """
    if agg.empty:
        return pd.DataFrame()

    # Combine WatchEvent + ForkEvent counts per repo per hour
    hourly = (
        agg.groupby(["repo_name", "hour"])["count"]
        .sum()
        .reset_index()
        .sort_values(["repo_name", "hour"])
    )

    results = []
    for repo, group in hourly.groupby("repo_name"):
        group = group.set_index("hour").sort_index()
        counts = group["count"]

        if len(counts) < 2:
            continue

        # Rolling stats over all available hours (up to window_hours)
        mean = counts[:-1].mean()
        std = counts[:-1].std()
        latest = counts.iloc[-1]
        latest_hour = counts.index[-1]

        if std == 0 or pd.isna(std):
            z = 0.0
        else:
            z = (latest - mean) / std

        results.append({
            "repo_name": repo,
            "latest_hour": latest_hour,
            "latest_count": int(latest),
            "mean_count": round(mean, 2),
            "std_count": round(std, 2),
            "z_score": round(z, 2),
            "is_trending": z > 2.0,
        })

    df = pd.DataFrame(results)
    if df.empty:
        return df
    return df.sort_values("z_score", ascending=False).reset_index(drop=True)


def get_trending_repos(n_hours: int = 24, top_n: int = 20) -> pd.DataFrame:
    raw = fetch_last_n_hours(n=n_hours)
    agg = aggregate_hourly(raw)
    scored = compute_zscore(agg)

    # Include repos with z>1.0 as trending, plus always show top 15 by z-score
    scored["is_trending"] = scored["z_score"] > 1.0
    return scored.head(top_n)


if __name__ == "__main__":
    print("Running anomaly detection on last 24 hours...")
    raw = fetch_last_n_hours(n=24)
    agg = aggregate_hourly(raw)
    scored = compute_zscore(agg)

    print(f"\nTotal repos analyzed: {len(scored)}")
    print(f"Trending repos (z > 2.0): {scored['is_trending'].sum()}")
    print("\nTop 10 by z-score:")
    print(scored.head(10)[["repo_name", "latest_count", "mean_count", "z_score", "is_trending"]].to_string(index=False))

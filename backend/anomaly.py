import pandas as pd
from pipeline import fetch_last_n_hours, aggregate_hourly


def compute_zscore(agg: pd.DataFrame) -> pd.DataFrame:
    if agg.empty:
        return pd.DataFrame()

    hourly = agg.sort_values(["repo_name", "hour"])

    results = []
    for repo, group in hourly.groupby("repo_name"):
        counts = group.set_index("hour")["count"].sort_index()
        if len(counts) < 2:
            continue
        mean = counts[:-1].mean()
        std = counts[:-1].std()
        latest = counts.iloc[-1]
        latest_hour = counts.index[-1]
        z = 0.0 if (std == 0 or pd.isna(std)) else (latest - mean) / std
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


def get_trending_repos(n_hours: int = 6, top_n: int = 20) -> pd.DataFrame:
    raw = fetch_last_n_hours(n=n_hours)
    agg = aggregate_hourly(raw)
    scored = compute_zscore(agg)
    scored["is_trending"] = scored["z_score"] > 1.0
    return scored.head(top_n)


if __name__ == "__main__":
    print("Running anomaly detection on last 6 hours...")
    agg = fetch_last_n_hours(n=6)
    scored = compute_zscore(agg)
    print(f"Total repos analyzed: {len(scored)}")
    print(f"Trending repos (z > 2.0): {scored['is_trending'].sum()}")
    print(scored.head(10)[["repo_name", "latest_count", "mean_count", "z_score", "is_trending"]].to_string(index=False))

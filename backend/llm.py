import os
import requests
from dotenv import load_dotenv

load_dotenv()

GOOGLE_API_KEY = os.getenv("GOOGLE_API_KEY")
MODEL = "models/gemini-flash-lite-latest"
API_URL = f"https://generativelanguage.googleapis.com/v1beta/{MODEL}:generateContent?key={GOOGLE_API_KEY}"


def _call_gemini(prompt: str) -> str:
    payload = {"contents": [{"parts": [{"text": prompt}]}]}
    try:
        r = requests.post(API_URL, json=payload, timeout=20)
        r.raise_for_status()
        return r.json()["candidates"][0]["content"]["parts"][0]["text"].strip()
    except Exception:
        return ""


def summarize_repo(repo: dict) -> str:
    description = repo.get("description", "")
    excerpt = repo.get("readme_excerpt", "")
    topics = ", ".join(repo.get("topics", [])[:8]) or "none"
    language = repo.get("language", "Unknown")
    stars = repo.get("stars", 0)

    prompt = f"""You are writing a summary for a developer dashboard showing trending GitHub repos.

Repo: {repo.get('full_name')}
Language: {language}
Stars: {stars:,}
Topics: {topics}
Description: {description}
README excerpt: {excerpt[:400]}

Write EXACTLY 2 sentences (max 60 words total):
1. What this project does (be specific, name the technology/problem it solves)
2. Why developers are interested in it right now

Rules: No hype words. No "this is a great project". Be concrete and technical. Write for a developer audience."""

    return _call_gemini(prompt)


def why_trending(repo: dict) -> str:
    description = repo.get("description", "")
    topics = ", ".join(repo.get("topics", [])[:8]) or "none"
    language = repo.get("language", "Unknown")
    stars = repo.get("stars", 0)
    z = repo.get("z_score", 0)
    spike = repo.get("latest_count", 0)
    avg = repo.get("mean_count", 0)

    prompt = f"""A GitHub repo is suddenly trending with an anomaly score of z={z:.2f} (current activity: {spike} events/hr vs avg {avg}/hr).

Repo: {repo.get('full_name')}
Language: {language}
Stars: {stars:,}
Topics: {topics}
Description: {description}

In 1-2 sentences, speculate WHY this repo might be trending right now. Consider: new release, viral social media post, Hacker News / Reddit feature, related news event, or new tool adoption. Be specific but honest that it's a likely reason, not confirmed."""

    return _call_gemini(prompt)


def add_summaries(enriched: list[dict]) -> list[dict]:
    for repo in enriched:
        print(f"  Summarizing {repo['full_name']}...")
        repo["summary"] = summarize_repo(repo)
        repo["why_trending"] = why_trending(repo)
    return enriched


if __name__ == "__main__":
    from anomaly import get_trending_repos
    from github_api import enrich_trending

    print("Getting trending repos...")
    trending = get_trending_repos(n_hours=24, top_n=20)
    enriched = enrich_trending(trending, min_stars=10)

    print(f"\nGenerating summaries for {len(enriched)} repos...")
    enriched = add_summaries(enriched)

    for r in enriched[:3]:
        print(f"\n{'='*60}")
        print(f"{r['full_name']} ({r['stars']} stars, z={r['z_score']})")
        print(f"Summary: {r['summary']}")

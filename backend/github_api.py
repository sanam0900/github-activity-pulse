import re
import os
import requests
import base64
from dotenv import load_dotenv

load_dotenv()

GITHUB_TOKEN = os.getenv("GITHUB_TOKEN")
HEADERS = {"Authorization": f"token {GITHUB_TOKEN}", "Accept": "application/vnd.github.v3+json"}
BASE_URL = "https://api.github.com"


def extract_readme_summary(raw: str, max_chars: int = 600) -> str:
    """
    Extract the first meaningful paragraph from a README.
    Skips HTML tags, badge lines, image lines, and short lines.
    """
    # Remove HTML tags
    text = re.sub(r'<[^>]+>', '', raw)
    # Remove markdown images
    text = re.sub(r'!\[.*?\]\(.*?\)', '', text)
    # Remove ALL markdown links — replace with just the link text
    text = re.sub(r'\[([^\]]*)\]\([^)]*\)', r'\1', text)
    # Remove bare URLs
    text = re.sub(r'https?://\S+', '', text)
    # Remove code blocks
    text = re.sub(r'```[\s\S]*?```', '', text)
    text = re.sub(r'`[^`]+`', '', text)
    # Remove markdown table rows
    text = re.sub(r'\|.*?\|', '', text)
    # Decode HTML entities
    text = text.replace('&gt;', '').replace('&lt;', '').replace('&amp;', '&').replace('&quot;', '"').replace('&nbsp;', ' ')
    # Remove ANY line containing a · separator (language switchers)
    text = re.sub(r'^[^\n]*·[^\n]*$', '', text, flags=re.MULTILINE)
    # Remove lines with mostly non-ASCII (Chinese, Japanese, Korean, etc.)
    lines_filtered = []
    for line in text.splitlines():
        ascii_ratio = sum(1 for c in line if ord(c) < 128) / max(len(line), 1)
        if ascii_ratio > 0.7:
            lines_filtered.append(line)
    text = '\n'.join(lines_filtered)

    lines = text.splitlines()
    paragraphs = []
    current = []

    for line in lines:
        line = line.strip()
        line = re.sub(r'^#+\s*', '', line)
        line = re.sub(r'\*{1,2}([^*]+)\*{1,2}', r'\1', line)
        line = re.sub(r'\s+', ' ', line).strip()

        if not line:
            if current:
                paragraphs.append(' '.join(current))
                current = []
        else:
            real_chars = re.sub(r'[^a-zA-Z0-9 ]', '', line)
            if len(real_chars) > 20:
                current.append(line)

    if current:
        paragraphs.append(' '.join(current))

    for p in paragraphs:
        if len(p) > 80:
            return p[:max_chars].rsplit(' ', 1)[0] + ('...' if len(p) > max_chars else '')

    combined = ' '.join(paragraphs)
    return combined[:max_chars].rsplit(' ', 1)[0] + ('...' if len(combined) > max_chars else '')


def get_repo_metadata(repo_name: str) -> dict:
    """Fetch repo metadata: stars, language, description, topics."""
    url = f"{BASE_URL}/repos/{repo_name}"
    r = requests.get(url, headers=HEADERS, timeout=10)
    if r.status_code != 200:
        return {}
    data = r.json()
    return {
        "repo_name": repo_name,
        "full_name": data.get("full_name", ""),
        "description": data.get("description", ""),
        "language": data.get("language", "Unknown"),
        "stars": data.get("stargazers_count", 0),
        "forks": data.get("forks_count", 0),
        "topics": data.get("topics", []),
        "html_url": data.get("html_url", ""),
        "created_at": data.get("created_at", ""),
        "pushed_at": data.get("pushed_at", ""),
        "open_issues": data.get("open_issues_count", 0),
    }


def get_readme(repo_name: str) -> tuple[str, str]:
    """Fetch README, return (raw[:3000], clean_excerpt)."""
    url = f"{BASE_URL}/repos/{repo_name}/readme"
    r = requests.get(url, headers=HEADERS, timeout=10)
    if r.status_code != 200:
        return "", ""
    content = r.json().get("content", "")
    try:
        raw = base64.b64decode(content).decode("utf-8", errors="ignore")
        return raw[:3000], extract_readme_summary(raw)
    except Exception:
        return "", ""


def get_contributors(repo_name: str, top_n: int = 5) -> list[dict]:
    """Fetch top N contributors."""
    url = f"{BASE_URL}/repos/{repo_name}/contributors?per_page={top_n}"
    r = requests.get(url, headers=HEADERS, timeout=10)
    if r.status_code != 200:
        return []
    return [
        {"login": c["login"], "avatar_url": c["avatar_url"], "contributions": c["contributions"]}
        for c in r.json()[:top_n]
    ]


def get_github_trending(language: str = "", since: str = "daily") -> list[str]:
    """Scrape GitHub trending page, return list of 'owner/repo' strings."""
    url = f"https://github.com/trending/{language}?since={since}"
    try:
        r = requests.get(url, headers={"User-Agent": "Mozilla/5.0"}, timeout=15)
        if r.status_code != 200:
            return []
        # Extract repo names from href="/owner/repo" patterns in trending page
        matches = re.findall(r'href="/([a-zA-Z0-9_.-]+/[a-zA-Z0-9_.-]+)"', r.text)
        seen = []
        for m in matches:
            if m not in seen and '/' in m and not m.startswith('topics/'):
                seen.append(m)
            if len(seen) >= 25:
                break
        return seen
    except Exception:
        return []


def enrich_trending(trending_repos, min_stars: int = 5) -> list[dict]:
    """Fetch metadata + README + contributors for each trending repo.
    trending_repos: list of dicts with repo_name, z_score, latest_count, mean_count
    """
    enriched = []
    for row in trending_repos:
        meta = get_repo_metadata(row["repo_name"])
        if not meta:
            continue
        if meta.get("stars", 0) < min_stars:
            continue
        meta["z_score"] = row["z_score"]
        meta["latest_count"] = row["latest_count"]
        meta["mean_count"] = row["mean_count"]
        raw_readme, clean_excerpt = get_readme(row["repo_name"])
        meta["readme"] = raw_readme
        meta["readme_excerpt"] = clean_excerpt
        meta["contributors"] = get_contributors(row["repo_name"])
        enriched.append(meta)
        print(f"  Enriched: {row['repo_name']} ({meta['stars']} stars, z={row['z_score']})")
    return enriched


if __name__ == "__main__":
    from anomaly import get_trending_repos

    print("Fetching trending repos...")
    trending = get_trending_repos(n_hours=24, top_n=20)
    print(f"Found {len(trending)} trending repos, enriching with GitHub API...")
    enriched = enrich_trending(trending, min_stars=10)
    print(f"\nAfter filtering (min 10 stars): {len(enriched)} repos")
    for r in enriched[:5]:
        print(f"\n  {r['full_name']} — {r['stars']} stars — {r['language']}")
        print(f"  {r['description']}")
        print(f"  z_score: {r['z_score']}")

# GitHub Activity Pulse

**Live app:** https://github-activity-pulse.vercel.app

Near real-time dashboard that detects trending GitHub repositories using z-score anomaly detection on GH Archive event data, enriched with GitHub API metadata and Gemini AI summaries.

---

## What it does

- Downloads hourly event dumps from [GH Archive](https://gharchive.org) (WatchEvent + ForkEvent) covering the last 24 hours
- Computes a z-score per repository comparing its latest hour's activity against its own rolling mean and standard deviation — repos with z > 2.0 are flagged as trending
- Fetches metadata (stars, language, topics, README excerpt) from the GitHub API for the top trending repos
- Calls Google Gemini Flash to generate a 2-sentence technical summary and a "why trending" speculation for each repo
- Displays everything in a React dashboard with live charts, language breakdown, search/filter, repo comparison panel, and auto-refresh every 10 minutes

## Tech stack

| Layer | Technology |
|---|---|
| Backend | Python, FastAPI, deployed on Render |
| Frontend | React, Vite, Recharts, deployed on Vercel |
| AI | Google Gemini Flash (REST API) |
| Data | GH Archive (gharchive.org), GitHub REST API |

## Running locally

**Backend:**
```bash
cd backend
python -m venv venv && source venv/bin/activate
pip install -r requirements.txt
cp ../.env.example ../.env   # fill in GITHUB_TOKEN and GOOGLE_API_KEY
python main.py
```

**Frontend:**
```bash
cd frontend
npm install
npm run dev
```

Frontend expects the backend at `http://localhost:8000` by default. Set `VITE_API_URL` to override.

## ML / statistics component

The core detection method is **per-repo z-score anomaly detection**:

```
z = (latest_hour_count - mean(previous_hours)) / std(previous_hours)
```

Each repository is scored against its own historical baseline (up to 24 hours), not a global threshold. This means a repo that normally gets 2 stars/hour spiking to 20 scores higher than a popular repo that always gets 50. Repos with z > 2.0 are marked trending; the top 8 by z-score are enriched and summarised.

---

## Experiences and lessons learned

**Tools used:** Claude Code (Anthropic) as the primary coding agent, with Google Gemini Flash for the in-app AI summaries.

**Key prompts:**
- "Build a FastAPI backend that downloads GH Archive data, computes z-score anomaly detection per repo, and enriches trending repos with GitHub API metadata and Gemini summaries"
- "Build a React dashboard with an hourly activity chart, language breakdown, trending repo list with search/filter/sort, and a repo comparison panel"
- Iterative deployment prompts to fix OOM crashes on the 512MB free tier

**What the agent generated well:**
- The full project structure, all backend logic, and the React frontend were generated almost entirely by Claude Code
- The streaming GH Archive parser, z-score implementation, and FastAPI caching layer required minimal manual intervention
- Deployment config (Render, Vercel) was generated and iterated automatically

**What had to be fixed manually / by iteration:**
- **Dependency bloat:** The initial `requirements.txt` included `scipy` (unused) and `pandas`+`numpy`, which together consumed ~400MB on startup — crashing the 512MB Render free tier. Removed pandas/numpy entirely and rewrote the pipeline in pure Python
- **Schema mismatch:** After removing pandas, the pipeline returned tuples `(repo_name, hour, count)` but `main.py` still accessed them as dicts — caught from the error logs and fixed
- **Free tier limits:** Both Render Blueprint and HuggingFace Spaces Docker required paid plans; had to fall back to manually creating a Render web service and selecting the free instance type

**Lessons learned:**
- Free hosting tiers have become significantly more restrictive in 2026 — always verify pricing before designing the deployment architecture
- Removing heavy scientific Python libraries (pandas/numpy) in favour of pure Python `collections.defaultdict` + `math` reduced startup memory from ~450MB to ~50MB with no loss of functionality for this use case
- AI coding agents are excellent at generating boilerplate and full project scaffolding but require human oversight at deployment boundaries where environment constraints are not in the prompt context

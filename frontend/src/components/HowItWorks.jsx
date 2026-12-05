import { useState } from 'react'

export default function HowItWorks() {
  const [open, setOpen] = useState(false)
  return (
    <section className="card how-it-works">
      <button className="how-toggle" onClick={() => setOpen(o => !o)}>
        <span>⚙️ How does this work?</span>
        <span className="how-chevron">{open ? '▲' : '▼'}</span>
      </button>

      {open && (
        <div className="how-body">
          <div className="how-grid">
            <div className="how-step">
              <div className="how-step-num">1</div>
              <div>
                <strong>GH Archive</strong>
                <p>Every hour, GitHub publishes a public event log via <a href="https://gharchive.org" target="_blank" rel="noreferrer">gharchive.org</a>. We download the last 24 hours of <code>WatchEvent</code> (stars) and <code>ForkEvent</code> data — no prior logging needed.</p>
              </div>
            </div>
            <div className="how-step">
              <div className="how-step-num">2</div>
              <div>
                <strong>Z-Score Anomaly Detection</strong>
                <p>For each repo, we compute a rolling 24-hour mean and standard deviation of hourly event counts. The anomaly score is:</p>
                <div className="how-formula">z = (current_hour − mean) / std</div>
                <p>A high z-score means the repo is getting unusually more activity than its own baseline — not just popular, but <em>suddenly</em> popular.</p>
              </div>
            </div>
            <div className="how-step">
              <div className="how-step-num">3</div>
              <div>
                <strong>GitHub API Enrichment</strong>
                <p>Top repos by z-score are enriched with metadata from the GitHub REST API: stars, forks, language, topics, last push date, and README content.</p>
              </div>
            </div>
            <div className="how-step">
              <div className="how-step-num">4</div>
              <div>
                <strong>Gemini AI Summaries</strong>
                <p>Google Gemini reads the repo description and README and writes a plain 2-sentence summary: what it does and why developers care about it right now.</p>
              </div>
            </div>
          </div>

          <div className="how-badges-legend">
            <h4>Badge guide</h4>
            <div className="how-badges-row">
              <span className="badge-hot">🔥 Hot</span>
              <span>Anomaly score z ≥ 2.0 — activity is 2+ standard deviations above baseline</span>
            </div>
            <div className="how-badges-row">
              <span className="badge-spike">z=2.27σ</span>
              <span>Exact anomaly score (standard deviations above 24-hour average)</span>
            </div>
            <div className="how-badges-row">
              <span className="badge-pct">↑275%</span>
              <span>Percentage increase vs. 24-hour hourly average</span>
            </div>
            <div className="how-badges-row">
              <span style={{ color: '#f0883e', fontWeight: 700 }}>⚡ 45 events/hr</span>
              <span>Latest hour event count — the number driving the anomaly detection</span>
            </div>
          </div>
        </div>
      )}
    </section>
  )
}

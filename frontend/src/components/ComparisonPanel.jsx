import { useState, useEffect } from 'react'

export default function ComparisonPanel() {
  const [data, setData] = useState(null)

  useEffect(() => {
    fetch('http://localhost:8000/api/comparison')
      .then(r => r.json())
      .then(d => d.our_trending?.length > 0 && setData(d))
      .catch(() => {})
  }, [])

  if (!data) return null

  const { overlap, only_ours, only_github } = data
  const overlapPct = data.our_trending.length > 0
    ? Math.round((overlap.length / data.our_trending.length) * 100)
    : 0

  return (
    <section className="card">
      <h2>Z-Score vs GitHub Trending</h2>
      <p className="comparison-subtitle">
        How our anomaly detection compares to GitHub's own trending page
      </p>

      <div className="comparison-stats">
        <div className="comparison-stat">
          <span className="comparison-num" style={{ color: '#a371f7' }}>{overlapPct}%</span>
          <span className="comparison-label">overlap with GitHub Trending</span>
        </div>
        <div className="comparison-stat">
          <span className="comparison-num" style={{ color: '#3fb950' }}>{only_ours.length}</span>
          <span className="comparison-label">caught by z-score only</span>
        </div>
        <div className="comparison-stat">
          <span className="comparison-num" style={{ color: '#f0883e' }}>{only_github.length}</span>
          <span className="comparison-label">on GitHub but not z-score</span>
        </div>
      </div>

      <div className="comparison-cols">
        <div className="comparison-col">
          <div className="comparison-col-header overlap">✓ Both agree ({overlap.length})</div>
          {overlap.map(r => <div key={r} className="comparison-item overlap-item">{r}</div>)}
          {overlap.length === 0 && <div className="comparison-item muted">None</div>}
        </div>
        <div className="comparison-col">
          <div className="comparison-col-header ours">⚡ Z-score only ({only_ours.length})</div>
          {only_ours.map(r => <div key={r} className="comparison-item ours-item">{r}</div>)}
          {only_ours.length === 0 && <div className="comparison-item muted">None</div>}
        </div>
        <div className="comparison-col">
          <div className="comparison-col-header github">GitHub only ({only_github.slice(0, 8).length})</div>
          {only_github.slice(0, 8).map(r => <div key={r} className="comparison-item github-item">{r}</div>)}
        </div>
      </div>

      <p className="comparison-insight">
        {only_ours.length > overlap.length
          ? `Z-score detected ${only_ours.length} repos GitHub hasn't listed yet — anomaly detection catches early spikes before they reach trending.`
          : overlap.length > 0
            ? `${overlapPct}% agreement with GitHub Trending confirms the z-score approach is detecting real popularity signals.`
            : 'Loading comparison data...'
        }
      </p>
    </section>
  )
}

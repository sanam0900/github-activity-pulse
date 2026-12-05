import { useState, useEffect } from 'react'
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell } from 'recharts'

function timeAgo(dateStr) {
  if (!dateStr) return ''
  const days = Math.floor((Date.now() - new Date(dateStr)) / 86400000)
  if (days === 0) return 'today'
  if (days === 1) return '1d ago'
  if (days < 30) return `${days}d ago`
  if (days < 365) return `${Math.floor(days / 30)}mo ago`
  return `${Math.floor(days / 365)}y ago`
}

const LANG_COLORS = {
  JavaScript: '#f1e05a', TypeScript: '#3178c6', Python: '#3572A5',
  Go: '#00ADD8', Rust: '#dea584', C: '#555555', 'C++': '#f34b7d',
  Java: '#b07219', Shell: '#89e051', Ruby: '#701516', Swift: '#F05138',
  Kotlin: '#A97BFF', Dart: '#00B4AB', HTML: '#e34c26', CSS: '#563d7c',
}

function Sparkline({ data, latestCount }) {
  if (!data || data.length < 2) return null
  const maxCount = Math.max(...data.map(d => d.count), 1)
  return (
    <div className="sparkline-wrap">
      <p className="sparkline-label">24-hour activity — orange bar = latest hour</p>
      <ResponsiveContainer width="100%" height={60}>
        <BarChart data={data} margin={{ top: 2, right: 0, left: 0, bottom: 0 }} barCategoryGap="10%">
          <XAxis dataKey="hour" hide />
          <YAxis hide domain={[0, maxCount]} />
          <Tooltip
            content={({ active, payload }) => {
              if (!active || !payload?.length) return null
              return (
                <div className="chart-tooltip" style={{ padding: '6px 10px' }}>
                  <p style={{ color: '#8b949e', fontSize: '0.72rem' }}>
                    {new Date(payload[0].payload.hour).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </p>
                  <p style={{ color: '#e6edf3', fontSize: '0.8rem' }}>{payload[0].value} events</p>
                </div>
              )
            }}
            cursor={false}
          />
          <Bar dataKey="count" radius={[2, 2, 0, 0]}>
            {data.map((entry, i) => (
              <Cell key={i} fill={entry.count === latestCount ? '#f0883e' : '#1f6feb55'} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}

function copyShareLink(repoName) {
  const url = `${window.location.origin}${window.location.pathname}?repo=${encodeURIComponent(repoName)}`
  navigator.clipboard.writeText(url).catch(() => {})
  return url
}

export default function TrendingList({ repos, initialExpanded, compared = [], onToggleCompare }) {
  const [expanded, setExpanded] = useState(initialExpanded)
  const [copied, setCopied] = useState(null)

  useEffect(() => {
    if (initialExpanded) setExpanded(initialExpanded)
  }, [initialExpanded])

  if (!repos.length) return (
    <div className="empty-state">
      <div className="empty-icon">📡</div>
      <p>No repositories match your filter.</p>
      <span>Try a different language or clear the search.</span>
    </div>
  )

  return (
    <div className="trending-list">
      {repos.map((repo, i) => {
        const isHot = repo.z_score >= 2
        const isExpanded = expanded === repo.repo_name
        const isCompared = compared.includes(repo.repo_name)
        const langColor = LANG_COLORS[repo.language] || '#8b949e'
        const spikePct = repo.mean_count > 0
          ? Math.round(((repo.latest_count - repo.mean_count) / repo.mean_count) * 100)
          : 0

        return (
          <div
            key={repo.repo_name}
            className={`repo-card ${isHot ? 'repo-card-hot' : ''} ${isExpanded ? 'repo-card-expanded' : ''} ${isCompared ? 'repo-card-compared' : ''}`}
            onClick={() => setExpanded(isExpanded ? null : repo.repo_name)}
          >
            <div className="repo-accent" style={{ background: isHot ? '#f0883e' : '#30363d' }} />

            <div className="repo-body">
              <div className="repo-top">
                <div className="repo-title-row">
                  <span className="repo-rank">#{i + 1}</span>
                  <a
                    href={repo.html_url} target="_blank" rel="noreferrer"
                    className="repo-name" onClick={e => e.stopPropagation()}
                  >
                    <span className="repo-owner">{repo.full_name.split('/')[0]}</span>
                    <span className="repo-sep">/</span>
                    <span className="repo-repo">{repo.full_name.split('/')[1]}</span>
                  </a>
                  {repo.language && (
                    <span className="repo-lang">
                      <span className="lang-dot" style={{ background: langColor }} />
                      {repo.language}
                    </span>
                  )}
                </div>

                <div className="repo-badges">
                  {isHot && <span className="badge-hot">🔥 Hot</span>}
                  <span className="badge-spike" title="Standard deviations above 24h average">
                    z={repo.z_score.toFixed(2)}σ
                  </span>
                  {spikePct > 0 && (
                    <span className="badge-pct" title="Activity increase vs 24h average">↑{spikePct}%</span>
                  )}
                  {repo.trending_since && (
                    <span className="badge-since" title="How long this repo has been trending">
                      🕐 {repo.trending_since}
                    </span>
                  )}
                  <span className="expand-icon">{isExpanded ? '▲' : '▼'}</span>
                </div>
              </div>

              {repo.summary
                ? <p className="repo-summary-text">{repo.summary}</p>
                : repo.description
                  ? <p className="repo-summary-text muted">{repo.description}</p>
                  : null
              }

              {repo.topics?.length > 0 && (
                <div className="topics-row">
                  {repo.topics.slice(0, 5).map(t => (
                    <span key={t} className="topic-tag">{t}</span>
                  ))}
                </div>
              )}

              <div className="repo-stats">
                <span className="stat-item" title="GitHub stars">
                  <span className="stat-icon">⭐</span>
                  <strong>{repo.stars?.toLocaleString()}</strong>
                  <span className="stat-label-text">stars</span>
                </span>
                <span className="stat-item" title="Forks">
                  <span className="stat-icon">🍴</span>
                  <strong>{repo.forks?.toLocaleString()}</strong>
                  <span className="stat-label-text">forks</span>
                </span>
                <span className="stat-item stat-spike" title="Events this hour vs 24h average">
                  <span className="stat-icon">⚡</span>
                  <strong>{repo.latest_count}</strong>
                  <span className="stat-sub">events/hr <span className="stat-avg">(avg {repo.mean_count})</span></span>
                </span>
                {repo.pushed_at && (
                  <span className="stat-item stat-muted" title="Last commit">
                    🕐 <span className="stat-label-text">updated</span> {timeAgo(repo.pushed_at)}
                  </span>
                )}

                <div className="repo-actions" onClick={e => e.stopPropagation()}>
                  {/* Share button */}
                  <button
                    className="action-btn"
                    title="Copy shareable link"
                    onClick={() => {
                      copyShareLink(repo.repo_name)
                      setCopied(repo.repo_name)
                      setTimeout(() => setCopied(null), 2000)
                    }}
                  >
                    {copied === repo.repo_name ? '✓ Copied' : '🔗 Share'}
                  </button>
                  {/* Compare checkbox */}
                  <button
                    className={`action-btn ${isCompared ? 'active' : ''}`}
                    title="Compare this repo"
                    onClick={() => onToggleCompare(repo.repo_name)}
                  >
                    {isCompared ? '☑ Comparing' : '⊞ Compare'}
                  </button>
                  <a
                    href={repo.html_url} target="_blank" rel="noreferrer"
                    className="repo-link-btn"
                  >
                    View on GitHub →
                  </a>
                </div>
              </div>

              {isExpanded && (
                <div className="repo-detail">
                  <div className="repo-detail-row">
                    {repo.open_issues > 0 && (
                      <span className="repo-detail-item">
                        🐛 <strong>{repo.open_issues.toLocaleString()}</strong> open issues
                      </span>
                    )}
                    {repo.created_at && (
                      <span className="repo-detail-item">
                        📅 Created <strong>{new Date(repo.created_at).toLocaleDateString()}</strong>
                      </span>
                    )}
                    <span className="repo-detail-item">
                      📊 Anomaly score: <strong style={{ color: '#3fb950' }}>z = {repo.z_score.toFixed(3)}σ</strong>
                    </span>
                    {spikePct > 0 && (
                      <span className="repo-detail-item">
                        📈 <strong style={{ color: '#f0883e' }}>+{spikePct}%</strong> above 24h average
                      </span>
                    )}
                  </div>

                  {/* Why trending panel */}
                  {repo.why_trending && (
                    <div className="why-trending">
                      <span className="why-label">🤖 Why trending</span>
                      <p>{repo.why_trending}</p>
                    </div>
                  )}

                  {/* Contributors */}
                  {repo.contributors?.length > 0 && (
                    <div className="contributors-row">
                      <span className="contributors-label">Top contributors</span>
                      <div className="contributors-list">
                        {repo.contributors.map(c => (
                          <a key={c.login} href={`https://github.com/${c.login}`} target="_blank" rel="noreferrer" className="contributor" title={`${c.login} — ${c.contributions} commits`}>
                            <img src={c.avatar_url} alt={c.login} className="contributor-avatar" />
                            <span className="contributor-name">{c.login}</span>
                            <span className="contributor-commits">{c.contributions}</span>
                          </a>
                        ))}
                      </div>
                    </div>
                  )}

                  <Sparkline data={repo.hourly} latestCount={repo.latest_count} />
                </div>
              )}
            </div>
          </div>
        )
      })}
    </div>
  )
}

export default function StatsBar({ stats }) {
  if (!stats) return null
  return (
    <div className="stats-bar">
      <div className="stat">
        <span className="stat-value">{stats.total_events.toLocaleString()}</span>
        <span className="stat-label">Events (24h)</span>
      </div>
      <div className="stat">
        <span className="stat-value">{stats.total_repos.toLocaleString()}</span>
        <span className="stat-label">Repos Tracked</span>
      </div>
      <div className="stat highlight">
        <span className="stat-value">{stats.trending_count}</span>
        <span className="stat-label">Trending Now</span>
      </div>
      <div className="stat">
        <span className="stat-value">{stats.hours_analyzed}h</span>
        <span className="stat-label">Window</span>
      </div>
    </div>
  )
}

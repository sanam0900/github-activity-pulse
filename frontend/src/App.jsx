import { useState, useEffect, useCallback } from 'react'
import axios from 'axios'
import StatsBar from './components/StatsBar'
import TrendingList from './components/TrendingList'
import ActivityChart from './components/ActivityChart'
import LanguagesChart from './components/LanguagesChart'
import HowItWorks from './components/HowItWorks'
import EventFeed from './components/EventFeed'
import VelocityGraph from './components/VelocityGraph'
import ComparisonPanel from './components/ComparisonPanel'
import './App.css'

const API = (import.meta.env.VITE_API_URL || 'http://localhost:8000') + '/api'
const REFRESH_INTERVAL = 600

export default function App() {
  const [stats, setStats] = useState(null)
  const [trending, setTrending] = useState([])
  const [activity, setActivity] = useState([])
  const [languages, setLanguages] = useState([])
  const [loading, setLoading] = useState(true)
  const [trendingLoading, setTrendingLoading] = useState(true)
  const [error, setError] = useState(null)
  const [countdown, setCountdown] = useState(REFRESH_INTERVAL)
  const [lastUpdated, setLastUpdated] = useState(null)
  const [darkMode, setDarkMode] = useState(true)

  // Filter + sort + search state
  const [activeLang, setActiveLang] = useState('All')
  const [sortBy, setSortBy] = useState('anomaly')
  const [search, setSearch] = useState('')
  const [compared, setCompared] = useState([]) // repo_names selected for comparison

  const loadAll = useCallback(async (isRefresh = false) => {
    if (!isRefresh) setLoading(true)
    setTrendingLoading(true)
    let loaded = false
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        const [statsRes, activityRes] = await Promise.all([
          axios.get(`${API}/stats`, { timeout: 30000 }),
          axios.get(`${API}/activity`, { timeout: 30000 }),
        ])
        setStats(statsRes.data)
        setActivity(activityRes.data.activity || [])
        setError(null)
        loaded = true
        break
      } catch (e) {
        if (attempt < 2) {
          setError(`Backend is waking up… retrying (${attempt + 1}/3)`)
          await new Promise(r => setTimeout(r, 5000))
        } else if (!isRefresh) {
          setError('Backend is starting up, please wait a moment and refresh.')
        }
      }
    }
    if (!isRefresh) setLoading(!loaded)

    try {
      const res = await axios.get(`${API}/trending`, { timeout: 120000 })
      setTrending(res.data.repos || [])
      setLastUpdated(new Date())
      const langRes = await axios.get(`${API}/languages`, { timeout: 10000 })
      setLanguages(langRes.data.languages || [])
    } catch (e) {
      console.error('Trending load failed:', e)
    } finally {
      setTrendingLoading(false)
    }
  }, [])

  useEffect(() => { loadAll(false) }, [loadAll])

  // Apply dark/light class to body
  useEffect(() => {
    document.body.className = darkMode ? 'dark' : 'light'
  }, [darkMode])

  // Deep link: ?repo=owner/name pre-expands that card
  const [initialExpanded, setInitialExpanded] = useState(() => {
    const p = new URLSearchParams(window.location.search)
    return p.get('repo') || null
  })

  // Auto-refresh countdown
  useEffect(() => {
    setCountdown(REFRESH_INTERVAL)
    const tick = setInterval(() => {
      setCountdown(c => {
        if (c <= 1) { loadAll(true); return REFRESH_INTERVAL }
        return c - 1
      })
    }, 1000)
    return () => clearInterval(tick)
  }, [loadAll])

  const langPills = ['All', ...Array.from(new Set(trending.map(r => r.language).filter(Boolean))).sort()]

  const displayed = trending
    .filter(r => activeLang === 'All' || r.language === activeLang)
    .filter(r => {
      if (!search.trim()) return true
      const q = search.toLowerCase()
      return (
        r.full_name?.toLowerCase().includes(q) ||
        r.description?.toLowerCase().includes(q) ||
        r.summary?.toLowerCase().includes(q) ||
        r.topics?.some(t => t.toLowerCase().includes(q))
      )
    })
    .sort((a, b) => {
      if (sortBy === 'anomaly') return b.z_score - a.z_score
      if (sortBy === 'stars') return b.stars - a.stars
      if (sortBy === 'spike') {
        const pct = r => r.mean_count > 0 ? (r.latest_count - r.mean_count) / r.mean_count : 0
        return pct(b) - pct(a)
      }
      return 0
    })

  const mins = Math.floor(countdown / 60)
  const secs = String(countdown % 60).padStart(2, '0')

  const toggleCompare = (repoName) => {
    setCompared(prev =>
      prev.includes(repoName)
        ? prev.filter(r => r !== repoName)
        : prev.length < 3 ? [...prev, repoName] : prev
    )
  }

  const comparedRepos = trending.filter(r => compared.includes(r.repo_name))

  return (
    <div className={`app ${darkMode ? 'dark' : 'light'}`}>
      <header className="header">
        <div className="header-top">
          <div>
            <h1>GitHub Activity Pulse</h1>
            <p>Near real-time trending repository detector — powered by GH Archive + Gemini AI</p>
          </div>
          <button className="theme-toggle" onClick={() => setDarkMode(d => !d)} title="Toggle theme">
            {darkMode ? '☀️' : '🌙'}
          </button>
        </div>
        {lastUpdated && (
          <div className="refresh-bar">
            <span className="last-updated">Updated {lastUpdated.toLocaleTimeString()}</span>
            <span className="refresh-countdown">
              <span className="countdown-dot" /> Next refresh in {mins}:{secs}
            </span>
          </div>
        )}
      </header>

      {loading && <div className="loading">Loading GitHub data...</div>}
      {error && <div className="error">{error}</div>}

      {!loading && !error && (
        <>
          <StatsBar stats={stats} />

          <div className="grid">
            <div className="grid-two-col">
              <section className="card">
                <h2>Hourly Activity — last 24h</h2>
                <ActivityChart data={activity} />
              </section>
              <section className="card">
                <h2>Language Breakdown</h2>
                <LanguagesChart data={languages} />
              </section>
            </div>

            {/* Comparison panel */}
            {comparedRepos.length >= 2 && (
              <ComparePanel repos={comparedRepos} onClear={() => setCompared([])} />
            )}

            <section className="card full">
              <div className="trending-header">
                <h2>Trending Repositories</h2>
                <div className="trending-controls">
                  <div className="sort-group">
                    {[
                      { key: 'anomaly', label: 'Anomaly Score' },
                      { key: 'stars', label: 'Stars' },
                      { key: 'spike', label: 'Spike %' },
                    ].map(s => (
                      <button
                        key={s.key}
                        className={`sort-btn ${sortBy === s.key ? 'active' : ''}`}
                        onClick={() => setSortBy(s.key)}
                      >
                        {s.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Search */}
              <div className="search-wrap">
                <span className="search-icon">🔍</span>
                <input
                  className="search-input"
                  placeholder="Search repos, descriptions, topics..."
                  value={search}
                  onChange={e => setSearch(e.target.value)}
                />
                {search && (
                  <button className="search-clear" onClick={() => setSearch('')}>✕</button>
                )}
              </div>

              {/* Language filter */}
              <div className="lang-filter">
                {langPills.map(lang => (
                  <button
                    key={lang}
                    className={`lang-pill ${activeLang === lang ? 'active' : ''}`}
                    onClick={() => setActiveLang(lang)}
                  >
                    {lang}
                  </button>
                ))}
              </div>

              {compared.length > 0 && compared.length < 2 && (
                <div className="compare-hint">Select one more repo to compare ({compared.length}/2)</div>
              )}

              {trendingLoading
                ? <div className="loading">Detecting trending repos...</div>
                : <TrendingList
                    repos={displayed}
                    initialExpanded={initialExpanded}
                    compared={compared}
                    onToggleCompare={toggleCompare}
                  />
              }
            </section>

            <HowItWorks />

            <EventFeed />
            <VelocityGraph />
            <ComparisonPanel />
          </div>
        </>
      )}
    </div>
  )
}

// ── Comparison panel ──
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Legend, Cell } from 'recharts'

const COMPARE_COLORS = ['#58a6ff', '#3fb950', '#f0883e']

function ComparePanel({ repos, onClear }) {
  const metrics = [
    { key: 'z_score', label: 'Anomaly Score (z)', fmt: v => v.toFixed(2) },
    { key: 'stars', label: 'Stars', fmt: v => (v / 1000).toFixed(1) + 'k' },
    { key: 'latest_count', label: 'Events/hr (latest)', fmt: v => v },
  ]

  return (
    <section className="card compare-panel">
      <div className="compare-header">
        <h2>Repo Comparison</h2>
        <button className="compare-clear" onClick={onClear}>✕ Clear</button>
      </div>
      <div className="compare-charts">
        {metrics.map(m => {
          const data = repos.map(r => ({
            name: r.full_name.split('/')[1],
            value: r[m.key] || 0,
            full: r.full_name,
          }))
          return (
            <div key={m.key} className="compare-chart-item">
              <p className="compare-metric-label">{m.label}</p>
              <ResponsiveContainer width="100%" height={120}>
                <BarChart data={data} margin={{ top: 5, right: 10, left: 0, bottom: 5 }}>
                  <XAxis dataKey="name" tick={{ fontSize: 10, fill: '#8b949e' }} axisLine={false} tickLine={false} />
                  <YAxis hide />
                  <Tooltip
                    cursor={{ fill: '#ffffff06' }}
                    content={({ active, payload }) => {
                      if (!active || !payload?.length) return null
                      return (
                        <div className="chart-tooltip">
                          <p style={{ color: '#8b949e', fontSize: '0.75rem' }}>{payload[0].payload.full}</p>
                          <p style={{ color: '#e6edf3' }}>{m.fmt(payload[0].value)}</p>
                        </div>
                      )
                    }}
                  />
                  <Bar dataKey="value" radius={[4, 4, 0, 0]}>
                    {data.map((_, i) => <Cell key={i} fill={COMPARE_COLORS[i % COMPARE_COLORS.length]} />)}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          )
        })}
      </div>
    </section>
  )
}

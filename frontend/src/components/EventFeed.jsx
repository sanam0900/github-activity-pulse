import { useState, useEffect } from 'react'

export default function EventFeed() {
  const [events, setEvents] = useState([])
  const [hour, setHour] = useState('')
  const [paused, setPaused] = useState(false)

  useEffect(() => {
    async function load() {
      try {
        const res = await fetch('http://localhost:8000/api/feed')
        const data = await res.json()
        setEvents(data.events || [])
        setHour(data.hour || '')
      } catch {}
    }
    load()
    const interval = setInterval(load, 60000)
    return () => clearInterval(interval)
  }, [])

  if (!events.length) return null

  const hourLabel = hour
    ? new Date(hour).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    : ''

  return (
    <section className="card feed-card">
      <div className="feed-header">
        <h2>Live Event Feed — {hourLabel}</h2>
        <button className="feed-pause" onClick={() => setPaused(p => !p)}>
          {paused ? '▶ Resume' : '⏸ Pause'}
        </button>
      </div>
      <div className={`feed-ticker ${paused ? 'paused' : ''}`}>
        <div className="feed-track">
          {[...events, ...events].map((e, i) => (
            <a
              key={i}
              className="feed-item"
              href={`https://github.com/${e.repo}`}
              target="_blank"
              rel="noreferrer"
            >
              ⭐ <strong>{e.repo.split('/')[1]}</strong>
              <span className="feed-owner"> by {e.repo.split('/')[0]}</span>
              <span className="feed-count"> · {e.count} events</span>
            </a>
          ))}
        </div>
      </div>
    </section>
  )
}

import { useState, useEffect } from 'react'
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, Legend } from 'recharts'

const COLORS = ['#58a6ff', '#3fb950', '#f0883e', '#a371f7', '#ff7b72']

export default function VelocityGraph() {
  const [data, setData] = useState(null)

  useEffect(() => {
    fetch('http://localhost:8000/api/velocity')
      .then(r => r.json())
      .then(d => Object.keys(d).length > 0 && setData(d))
      .catch(() => {})
  }, [])

  if (!data) return null

  // Build combined time series: [{ts, repo1_z, repo2_z, ...}]
  const repos = Object.keys(data).slice(0, 5)
  const allTs = [...new Set(repos.flatMap(r => data[r].map(p => p.ts)))].sort()

  const chartData = allTs.map(ts => {
    const point = { ts: new Date(ts).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) }
    repos.forEach(r => {
      const match = data[r].find(p => p.ts === ts)
      point[r.split('/')[1]] = match ? match.z : null
    })
    return point
  })

  return (
    <section className="card">
      <h2>Trending Velocity — z-score over time (top 5 repos)</h2>
      <ResponsiveContainer width="100%" height={200}>
        <LineChart data={chartData} margin={{ top: 5, right: 20, left: -10, bottom: 5 }}>
          <XAxis dataKey="ts" tick={{ fontSize: 10, fill: '#484f58' }} interval={Math.floor(chartData.length / 6)} axisLine={false} tickLine={false} />
          <YAxis tick={{ fontSize: 10, fill: '#484f58' }} axisLine={false} tickLine={false} />
          <Tooltip
            contentStyle={{ background: '#161b22', border: '1px solid #30363d', borderRadius: 8 }}
            labelStyle={{ color: '#8b949e', fontSize: '0.75rem' }}
            itemStyle={{ fontSize: '0.8rem' }}
          />
          <Legend wrapperStyle={{ fontSize: '0.75rem', color: '#6e7681', paddingTop: 8 }} />
          {repos.map((r, i) => (
            <Line
              key={r}
              type="monotone"
              dataKey={r.split('/')[1]}
              stroke={COLORS[i % COLORS.length]}
              dot={false}
              strokeWidth={2}
              connectNulls
            />
          ))}
        </LineChart>
      </ResponsiveContainer>
      <p style={{ fontSize: '0.72rem', color: '#484f58', marginTop: 8 }}>
        Each point = one cache build (~10 min apart). Orange highlight = latest spike.
      </p>
    </section>
  )
}

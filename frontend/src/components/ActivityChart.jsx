import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, Legend } from 'recharts'

const CustomTooltip = ({ active, payload, label }) => {
  if (!active || !payload?.length) return null
  const total = payload.reduce((s, p) => s + (p.value || 0), 0)
  return (
    <div className="chart-tooltip">
      <p className="chart-tooltip-label">{label}</p>
      {payload.map(p => (
        <p key={p.dataKey} style={{ color: p.fill, margin: '2px 0', fontSize: '0.82rem' }}>
          {p.dataKey === 'watch' ? '⭐ Stars' : '🍴 Forks'}: <strong>{p.value?.toLocaleString()}</strong>
        </p>
      ))}
      <p style={{ color: '#8b949e', fontSize: '0.78rem', marginTop: 4, borderTop: '1px solid #30363d', paddingTop: 4 }}>
        Total: <strong style={{ color: '#e6edf3' }}>{total.toLocaleString()}</strong> events
      </p>
    </div>
  )
}

export default function ActivityChart({ data }) {
  if (!data.length) return <p style={{ color: '#6e7681', padding: '20px 0' }}>No activity data available.</p>

  const formatted = data.map(d => ({
    ...d,
    hour: new Date(d.hour).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    watch: d.watch_count || d.count || 0,
    fork: d.fork_count || 0,
  }))

  const hasEventTypes = formatted.some(d => d.fork > 0)

  return (
    <ResponsiveContainer width="100%" height={260}>
      <BarChart data={formatted} margin={{ top: 5, right: 10, left: -10, bottom: 5 }} barCategoryGap="20%">
        <CartesianGrid strokeDasharray="3 3" stroke="#21262d" vertical={false} />
        <XAxis
          dataKey="hour"
          tick={{ fontSize: 10, fill: '#484f58' }}
          interval={3}
          axisLine={{ stroke: '#21262d' }}
          tickLine={false}
        />
        <YAxis
          tick={{ fontSize: 10, fill: '#484f58' }}
          axisLine={false}
          tickLine={false}
          width={40}
        />
        <Tooltip content={<CustomTooltip />} cursor={{ fill: '#ffffff08' }} />
        {hasEventTypes && (
          <Legend
            wrapperStyle={{ fontSize: '0.75rem', color: '#6e7681', paddingTop: 8 }}
            formatter={v => v === 'watch' ? '⭐ Stars (WatchEvent)' : '🍴 Forks (ForkEvent)'}
          />
        )}
        {hasEventTypes
          ? <>
              <Bar dataKey="watch" stackId="a" fill="#388bfd" radius={[0, 0, 0, 0]} name="watch" />
              <Bar dataKey="fork" stackId="a" fill="#a371f7" radius={[3, 3, 0, 0]} name="fork" />
            </>
          : <Bar dataKey="count" fill="#388bfd" radius={[3, 3, 0, 0]} />
        }
      </BarChart>
    </ResponsiveContainer>
  )
}

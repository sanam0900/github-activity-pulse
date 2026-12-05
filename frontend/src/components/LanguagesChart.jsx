import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell } from 'recharts'

const LANG_COLORS = {
  JavaScript: '#f1e05a', TypeScript: '#3178c6', Python: '#3572A5',
  Go: '#00ADD8', Rust: '#dea584', C: '#555555', 'C++': '#f34b7d',
  Java: '#b07219', Shell: '#89e051', Ruby: '#701516', Swift: '#F05138',
  Kotlin: '#A97BFF', Dart: '#00B4AB', HTML: '#e34c26', CSS: '#563d7c',
}

export default function LanguagesChart({ data }) {
  if (!data || !data.length) return null

  return (
    <div className="lang-chart-wrap">
      <ResponsiveContainer width="100%" height={Math.max(data.length * 36, 120)}>
        <BarChart
          data={data}
          layout="vertical"
          margin={{ top: 0, right: 40, left: 0, bottom: 0 }}
          barCategoryGap="25%"
        >
          <XAxis type="number" tick={{ fontSize: 10, fill: '#484f58' }} axisLine={false} tickLine={false} />
          <YAxis
            type="category"
            dataKey="language"
            tick={{ fontSize: 12, fill: '#8b949e' }}
            axisLine={false}
            tickLine={false}
            width={90}
          />
          <Tooltip
            cursor={{ fill: '#ffffff06' }}
            content={({ active, payload }) => {
              if (!active || !payload?.length) return null
              const { language, count } = payload[0].payload
              return (
                <div className="chart-tooltip">
                  <p style={{ color: LANG_COLORS[language] || '#8b949e', fontWeight: 600 }}>{language}</p>
                  <p style={{ color: '#8b949e', fontSize: '0.8rem' }}>{count} trending repo{count !== 1 ? 's' : ''}</p>
                </div>
              )
            }}
          />
          <Bar dataKey="count" radius={[0, 4, 4, 0]}>
            {data.map((entry, i) => (
              <Cell key={i} fill={LANG_COLORS[entry.language] || '#388bfd'} fillOpacity={0.85} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}

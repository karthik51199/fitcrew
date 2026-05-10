import { ComposedChart, Bar, Line, XAxis, YAxis, Tooltip, ResponsiveContainer } from 'recharts'
import { formatShortDate, toISTDateString } from '../../utils/dateUtils'

export default function XPChart({ data }) {
  const xp = data?.xp || []

  // Group XP by IST date
  const byDate = {}
  xp.forEach(tx => {
    const date = toISTDateString(tx.created_at)
    if (!byDate[date]) byDate[date] = { total: 0, sources: {} }
    byDate[date].total += tx.amount
    byDate[date].sources[tx.source] = (byDate[date].sources[tx.source] || 0) + tx.amount
  })

  let cumulative = 0
  const chartData = Object.entries(byDate)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, d]) => {
      cumulative += d.total
      return {
        date: formatShortDate(date),
        daily: d.total,
        cumulative,
        sources: d.sources,
      }
    })

  if (!chartData.length) return <EmptyState />

  return (
    <div>
      <ResponsiveContainer width="100%" height={220}>
        <ComposedChart data={chartData}>
          <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#9ca3af' }} axisLine={false} tickLine={false} />
          <YAxis
            yAxisId="left"
            tick={{ fontSize: 11, fill: '#9ca3af' }}
            axisLine={false}
            tickLine={false}
          />
          <YAxis
            yAxisId="right"
            orientation="right"
            tick={{ fontSize: 11, fill: '#9ca3af' }}
            axisLine={false}
            tickLine={false}
          />
          <Tooltip content={<CustomTooltip />} />
          <Bar yAxisId="left" dataKey="daily" fill="#3b82f6" radius={[4, 4, 0, 0]} barSize={16} opacity={0.7} />
          <Line yAxisId="right" type="monotone" dataKey="cumulative" stroke="#22c55e" strokeWidth={2} dot={false} />
        </ComposedChart>
      </ResponsiveContainer>
      <div className="flex items-center gap-4 mt-2 px-2">
        <div className="flex items-center gap-1">
          <div className="w-3 h-3 rounded bg-blue-500 opacity-70" />
          <span className="text-xs text-text-muted">Daily XP</span>
        </div>
        <div className="flex items-center gap-1">
          <div className="w-3 h-0.5 bg-green-500 rounded" />
          <span className="text-xs text-text-muted">Cumulative</span>
        </div>
      </div>
    </div>
  )
}

function CustomTooltip({ active, payload }) {
  if (!active || !payload?.length) return null
  const d = payload[0].payload
  const topSources = Object.entries(d.sources || {})
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)
  return (
    <div className="bg-surface border border-surface-light rounded-lg p-2 shadow-md">
      <p className="text-xs font-medium text-text">+{d.daily} XP</p>
      <p className="text-xs text-text-muted">Total: {d.cumulative.toLocaleString()}</p>
      {topSources.map(([src, amt]) => (
        <p key={src} className="text-xs text-text-muted capitalize">{src}: +{amt}</p>
      ))}
    </div>
  )
}

function EmptyState() {
  return <div className="flex items-center justify-center h-40 text-text-muted text-sm">No XP data</div>
}


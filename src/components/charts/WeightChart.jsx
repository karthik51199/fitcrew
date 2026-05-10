import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer } from 'recharts'
import { formatShortDate } from '../../utils/dateUtils'

export default function WeightChart({ data }) {
  const weight = data?.weight || []

  const chartData = weight.map(w => ({
    date: formatShortDate(w.logged_date),
    weight: Number(w.weight),
    unit: w.unit,
  }))

  if (!chartData.length) return <EmptyState />

  // Compute trend line (linear regression between first and last point)
  const first = chartData[0].weight
  const last = chartData[chartData.length - 1].weight
  const step = chartData.length > 1 ? (last - first) / (chartData.length - 1) : 0
  const withTrend = chartData.map((d, i) => ({
    ...d,
    trend: Math.round((first + step * i) * 10) / 10,
  }))

  const unit = chartData[0]?.unit || 'kg'
  const minW = Math.min(...chartData.map(d => d.weight))
  const maxW = Math.max(...chartData.map(d => d.weight))
  const padding = Math.max((maxW - minW) * 0.2, 2)

  return (
    <div>
      <ResponsiveContainer width="100%" height={220}>
        <LineChart data={withTrend}>
          <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#9ca3af' }} axisLine={false} tickLine={false} />
          <YAxis
            domain={[Math.floor(minW - padding), Math.ceil(maxW + padding)]}
            tick={{ fontSize: 11, fill: '#9ca3af' }}
            axisLine={false}
            tickLine={false}
          />
          <Tooltip content={<CustomTooltip unit={unit} />} />
          <Line type="monotone" dataKey="weight" stroke="#3b82f6" strokeWidth={2} dot={{ fill: '#3b82f6', r: 4 }} />
          <Line type="monotone" dataKey="trend" stroke="#9ca3af" strokeWidth={1} strokeDasharray="4 4" dot={false} />
        </LineChart>
      </ResponsiveContainer>
      <div className="flex items-center gap-4 mt-2 px-2">
        <div className="flex items-center gap-1">
          <div className="w-3 h-0.5 bg-blue-500 rounded" />
          <span className="text-xs text-text-muted">Weight</span>
        </div>
        <div className="flex items-center gap-1">
          <div className="w-3 h-0.5 bg-gray-400 rounded border-dashed" />
          <span className="text-xs text-text-muted">Trend</span>
        </div>
      </div>
    </div>
  )
}

function CustomTooltip({ active, payload, unit }) {
  if (!active || !payload?.length) return null
  const d = payload[0].payload
  return (
    <div className="bg-surface border border-surface-light rounded-lg p-2 shadow-md">
      <p className="text-xs font-medium text-text">{d.weight} {unit}</p>
    </div>
  )
}

function EmptyState() {
  return <div className="flex items-center justify-center h-40 text-text-muted text-sm">No weight logs</div>
}


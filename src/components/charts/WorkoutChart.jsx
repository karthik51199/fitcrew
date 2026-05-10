import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell } from 'recharts'
import { formatShortDate } from '../../utils/dateUtils'

const TYPE_COLORS = {
  yoga: '#a855f7',
  walk: '#22c55e',
  run: '#3b82f6',
  meditation: '#f59e0b',
  gym: '#ef4444',
  cycling: '#06b6d4',
  swimming: '#0ea5e9',
  sports: '#f97316',
  other: '#6b7280',
}

export default function WorkoutChart({ data }) {
  const workouts = data?.workouts || []

  // Group by date
  const byDate = {}
  workouts.forEach(w => {
    if (!byDate[w.logged_date]) byDate[w.logged_date] = []
    byDate[w.logged_date].push(w)
  })

  const chartData = Object.entries(byDate).map(([date, items]) => ({
    date: formatShortDate(date),
    count: items.length,
    totalMinutes: items.reduce((s, w) => s + w.duration_minutes, 0),
    types: items.map(w => w.type),
    primaryType: items[0].type,
  }))

  if (!chartData.length) return <EmptyState text="No workouts logged" />

  return (
    <div>
      <ResponsiveContainer width="100%" height={220}>
        <BarChart data={chartData} barSize={20}>
          <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#9ca3af' }} axisLine={false} tickLine={false} />
          <YAxis tick={{ fontSize: 11, fill: '#9ca3af' }} axisLine={false} tickLine={false} allowDecimals={false} />
          <Tooltip content={<CustomTooltip />} />
          <Bar dataKey="count" radius={[4, 4, 0, 0]}>
            {chartData.map((entry, i) => (
              <Cell key={i} fill={TYPE_COLORS[entry.primaryType] || '#6b7280'} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
      <div className="flex flex-wrap gap-2 mt-3">
        {Object.entries(TYPE_COLORS).filter(([type]) => workouts.some(w => w.type === type)).map(([type, color]) => (
          <div key={type} className="flex items-center gap-1">
            <div className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: color }} />
            <span className="text-xs text-text-muted capitalize">{type}</span>
          </div>
        ))}
      </div>
    </div>
  )
}

function CustomTooltip({ active, payload }) {
  if (!active || !payload?.length) return null
  const d = payload[0].payload
  return (
    <div className="bg-surface border border-surface-light rounded-lg p-2 shadow-md">
      <p className="text-xs font-medium text-text">{d.count} workout{d.count !== 1 ? 's' : ''}</p>
      <p className="text-xs text-text-muted">{d.totalMinutes} min total</p>
    </div>
  )
}

function EmptyState({ text }) {
  return <div className="flex items-center justify-center h-40 text-text-muted text-sm">{text}</div>
}


import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, ReferenceLine, Cell } from 'recharts'
import { formatShortDate } from '../../utils/dateUtils'

export default function WaterChart({ data }) {
  const water = data?.water || []

  const chartData = water.map(w => ({
    date: formatShortDate(w.logged_date),
    bottles: w.bottles,
    goal: w.goal,
    goalReached: w.goal_reached,
  }))

  if (!chartData.length) return <EmptyState />

  const goal = chartData[0]?.goal || 4

  return (
    <ResponsiveContainer width="100%" height={220}>
      <BarChart data={chartData} barSize={20}>
        <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#9ca3af' }} axisLine={false} tickLine={false} />
        <YAxis tick={{ fontSize: 11, fill: '#9ca3af' }} axisLine={false} tickLine={false} allowDecimals={false} />
        <Tooltip content={<CustomTooltip />} />
        <ReferenceLine y={goal} stroke="#3b82f6" strokeDasharray="4 4" label={{ value: 'Goal', fontSize: 10, fill: '#3b82f6' }} />
        <Bar dataKey="bottles" radius={[4, 4, 0, 0]}>
          {chartData.map((entry, i) => (
            <Cell key={i} fill={entry.goalReached ? '#22c55e' : '#94a3b8'} />
          ))}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  )
}

function CustomTooltip({ active, payload }) {
  if (!active || !payload?.length) return null
  const d = payload[0].payload
  return (
    <div className="bg-surface border border-surface-light rounded-lg p-2 shadow-md">
      <p className="text-xs font-medium text-text">{d.bottles} bottles</p>
      <p className="text-xs text-text-muted">{d.goalReached ? 'Goal met!' : `Goal: ${d.goal}`}</p>
    </div>
  )
}

function EmptyState() {
  return <div className="flex items-center justify-center h-40 text-text-muted text-sm">No water logs</div>
}


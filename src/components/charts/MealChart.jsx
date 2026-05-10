import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Legend } from 'recharts'
import { formatShortDate } from '../../utils/dateUtils'

export default function MealChart({ data }) {
  const meals = data?.meals || []

  // Group by date: count clean and junk per day
  const byDate = {}
  meals.forEach(m => {
    if (!byDate[m.logged_date]) byDate[m.logged_date] = { clean: 0, junk: 0 }
    if (m.is_clean) byDate[m.logged_date].clean++
    else byDate[m.logged_date].junk++
  })

  const chartData = Object.entries(byDate).map(([date, counts]) => ({
    date: formatShortDate(date),
    clean: counts.clean,
    junk: counts.junk,
  }))

  if (!chartData.length) return <EmptyState />

  return (
    <ResponsiveContainer width="100%" height={220}>
      <BarChart data={chartData} barSize={16}>
        <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#9ca3af' }} axisLine={false} tickLine={false} />
        <YAxis tick={{ fontSize: 11, fill: '#9ca3af' }} axisLine={false} tickLine={false} allowDecimals={false} />
        <Tooltip content={<CustomTooltip />} />
        <Legend iconSize={8} wrapperStyle={{ fontSize: 11 }} />
        <Bar dataKey="clean" stackId="a" fill="#22c55e" radius={[0, 0, 0, 0]} name="Clean" />
        <Bar dataKey="junk" stackId="a" fill="#f59e0b" radius={[4, 4, 0, 0]} name="Junk" />
      </BarChart>
    </ResponsiveContainer>
  )
}

function CustomTooltip({ active, payload }) {
  if (!active || !payload?.length) return null
  const clean = payload.find(p => p.dataKey === 'clean')?.value || 0
  const junk = payload.find(p => p.dataKey === 'junk')?.value || 0
  return (
    <div className="bg-surface border border-surface-light rounded-lg p-2 shadow-md">
      <p className="text-xs text-success">{clean} clean</p>
      <p className="text-xs text-accent">{junk} junk</p>
    </div>
  )
}

function EmptyState() {
  return <div className="flex items-center justify-center h-40 text-text-muted text-sm">No meals logged</div>
}


import { ComposedChart, Bar, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, ReferenceLine } from 'recharts'
import { useProfile } from '../../contexts/ProfileContext'
import { formatShortDate } from '../../utils/dateUtils'

export default function SleepChart({ data }) {
  const { profile } = useProfile()
  const sleep = data?.sleep || []
  const sleepGoal = profile?.sleep_goal || 7

  const chartData = sleep.map(s => ({
    date: formatShortDate(s.logged_date),
    duration: Number(s.duration_hours),
    quality: s.quality,
    metGoal: s.met_goal,
  }))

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
            label={{ value: 'Hours', angle: -90, position: 'insideLeft', fontSize: 10, fill: '#9ca3af' }}
          />
          <YAxis
            yAxisId="right"
            orientation="right"
            domain={[0, 5]}
            ticks={[1, 2, 3, 4, 5]}
            tick={{ fontSize: 11, fill: '#9ca3af' }}
            axisLine={false}
            tickLine={false}
            label={{ value: 'Quality', angle: 90, position: 'insideRight', fontSize: 10, fill: '#9ca3af' }}
          />
          <Tooltip content={<CustomTooltip />} />
          <ReferenceLine
            yAxisId="left"
            y={sleepGoal}
            stroke="#3b82f6"
            strokeDasharray="4 4"
            label={{ value: `${sleepGoal}h goal`, fontSize: 10, fill: '#3b82f6' }}
          />
          <Bar yAxisId="left" dataKey="duration" fill="#6366f1" radius={[4, 4, 0, 0]} barSize={16} opacity={0.7} />
          <Line yAxisId="right" type="monotone" dataKey="quality" stroke="#f59e0b" strokeWidth={2} dot={{ fill: '#f59e0b', r: 3 }} />
        </ComposedChart>
      </ResponsiveContainer>
      <div className="flex items-center gap-4 mt-2 px-2">
        <div className="flex items-center gap-1">
          <div className="w-3 h-3 rounded bg-indigo-500 opacity-70" />
          <span className="text-xs text-text-muted">Duration</span>
        </div>
        <div className="flex items-center gap-1">
          <div className="w-3 h-0.5 bg-amber-500 rounded" />
          <span className="text-xs text-text-muted">Quality</span>
        </div>
      </div>
    </div>
  )
}

function CustomTooltip({ active, payload }) {
  if (!active || !payload?.length) return null
  const d = payload[0].payload
  return (
    <div className="bg-surface border border-surface-light rounded-lg p-2 shadow-md">
      <p className="text-xs font-medium text-text">{d.duration}h sleep</p>
      <p className="text-xs text-text-muted">Quality: {'★'.repeat(d.quality)}{'☆'.repeat(5 - d.quality)}</p>
      {d.metGoal && <p className="text-xs text-success">Goal met</p>}
    </div>
  )
}

function EmptyState() {
  return <div className="flex items-center justify-center h-40 text-text-muted text-sm">No sleep logs</div>
}


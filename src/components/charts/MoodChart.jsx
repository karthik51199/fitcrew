import { ScatterChart, Scatter, XAxis, YAxis, ZAxis, Tooltip, ResponsiveContainer, Cell } from 'recharts'
import { formatShortDate } from '../../utils/dateUtils'

const MOOD_COLORS = {
  1: '#ef4444', // Terrible — red
  2: '#f97316', // Bad — orange
  3: '#eab308', // Okay — yellow
  4: '#84cc16', // Good — lime
  5: '#22c55e', // Amazing — green
}

const MOOD_LABELS = { 1: 'Terrible', 2: 'Bad', 3: 'Okay', 4: 'Good', 5: 'Amazing' }

export default function MoodChart({ data }) {
  const mood = data?.mood || []
  const workouts = data?.workouts || []

  // Build set of workout dates for markers
  const workoutDates = new Set(workouts.map(w => w.logged_date))

  const chartData = mood.map((m, i) => ({
    index: i,
    date: formatShortDate(m.logged_date),
    fullDate: m.logged_date,
    mood: m.mood,
    hasWorkout: workoutDates.has(m.logged_date),
    hasJournal: !!m.journal,
    size: workoutDates.has(m.logged_date) ? 120 : 60,
  }))

  if (!chartData.length) return <EmptyState />

  return (
    <div>
      <ResponsiveContainer width="100%" height={220}>
        <ScatterChart>
          <XAxis
            dataKey="date"
            type="category"
            allowDuplicatedCategory={false}
            tick={{ fontSize: 11, fill: '#9ca3af' }}
            axisLine={false}
            tickLine={false}
          />
          <YAxis
            dataKey="mood"
            domain={[0.5, 5.5]}
            ticks={[1, 2, 3, 4, 5]}
            tick={{ fontSize: 11, fill: '#9ca3af' }}
            axisLine={false}
            tickLine={false}
          />
          <ZAxis dataKey="size" range={[60, 120]} />
          <Tooltip content={<CustomTooltip />} />
          <Scatter data={chartData} shape="circle">
            {chartData.map((entry, i) => (
              <Cell key={i} fill={MOOD_COLORS[entry.mood]} />
            ))}
          </Scatter>
        </ScatterChart>
      </ResponsiveContainer>
      <div className="flex items-center gap-3 mt-2 px-2">
        <div className="flex items-center gap-1">
          <div className="w-3 h-3 rounded-full bg-green-500" />
          <span className="text-xs text-text-muted">Good/Amazing</span>
        </div>
        <div className="flex items-center gap-1">
          <div className="w-3 h-3 rounded-full bg-yellow-500" />
          <span className="text-xs text-text-muted">Okay</span>
        </div>
        <div className="flex items-center gap-1">
          <div className="w-3 h-3 rounded-full bg-red-500" />
          <span className="text-xs text-text-muted">Bad</span>
        </div>
        <span className="text-xs text-text-muted ml-auto">● = workout day</span>
      </div>
    </div>
  )
}

function CustomTooltip({ active, payload }) {
  if (!active || !payload?.length) return null
  const d = payload[0].payload
  return (
    <div className="bg-surface border border-surface-light rounded-lg p-2 shadow-md">
      <p className="text-xs font-medium text-text">{MOOD_LABELS[d.mood]} ({d.mood}/5)</p>
      {d.hasWorkout && <p className="text-xs text-primary">Workout day</p>}
      {d.hasJournal && <p className="text-xs text-text-muted">Has journal entry</p>}
    </div>
  )
}

function EmptyState() {
  return <div className="flex items-center justify-center h-40 text-text-muted text-sm">No mood logs</div>
}


import { Dumbbell, UtensilsCrossed, Droplets, Scale, SmilePlus, Moon, Zap, Star } from 'lucide-react'

const WORKOUT_ICONS = {
  yoga: '🧘', walk: '🚶', run: '🏃', meditation: '🧘', gym: '🏋️',
  cycling: '🚴', swimming: '🏊', sports: '⚽', other: '💪',
}

const MOOD_EMOJI = { 1: '😫', 2: '😔', 3: '😐', 4: '😊', 5: '🤩' }

function getMoodEmoji(avg) {
  if (avg == null) return ''
  return MOOD_EMOJI[Math.round(Math.min(Math.max(avg, 1), 5))] || ''
}

function renderStars(quality) {
  if (quality == null) return null
  const full = Math.round(quality)
  return '★'.repeat(full) + '☆'.repeat(5 - full)
}

function MiniSparkline({ values }) {
  if (!values || values.length < 2) return null
  const min = Math.min(...values)
  const max = Math.max(...values)
  const range = max - min || 1
  const h = 20
  const w = 48
  const step = w / (values.length - 1)
  const points = values.map((v, i) => `${i * step},${h - ((v - min) / range) * h}`).join(' ')
  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="w-12 h-5 inline-block ml-1" preserveAspectRatio="none">
      <polyline points={points} fill="none" stroke="var(--color-primary)" strokeWidth="1.5" />
    </svg>
  )
}

function getDelta(current, previous) {
  if (current == null || previous == null) return null
  const diff = current - previous
  if (diff > 0) return { text: `+${typeof diff === 'number' && diff % 1 !== 0 ? diff.toFixed(1) : diff}`, color: 'text-success' }
  if (diff < 0) return { text: `${typeof diff === 'number' && diff % 1 !== 0 ? diff.toFixed(1) : diff}`, color: 'text-danger' }
  return { text: '→', color: 'text-text-muted' }
}

export default function WeeklySummary({ summary, onDrillDown }) {
  if (!summary) return null

  return (
    <div className="space-y-2">
      <p className="text-xs text-text-muted px-1 mb-1">
        Tap any card to see the full chart
      </p>

      {/* Workouts */}
      <SummaryCard
        icon={Dumbbell}
        label="Workouts"
        onClick={() => onDrillDown('workouts')}
        primary={summary.workouts?.current}
        delta={getDelta(summary.workouts?.current, summary.workouts?.previous)}
        secondary={summary.workouts?.types?.length > 0
          ? summary.workouts.types.map(t => WORKOUT_ICONS[t] || '💪').join(' ')
          : null}
      />

      {/* Meals */}
      <SummaryCard
        icon={UtensilsCrossed}
        label="Meals"
        onClick={() => onDrillDown('meals')}
        primary={`${summary.meals?.current || 0}%`}
        primarySuffix="clean"
        delta={getDelta(summary.meals?.current, summary.meals?.previous)}
      />

      {/* Water */}
      <SummaryCard
        icon={Droplets}
        label="Water"
        onClick={() => onDrillDown('water')}
        primary={summary.water?.current}
        primarySuffix="days goal met"
        delta={getDelta(summary.water?.current, summary.water?.previous)}
      />

      {/* Weight */}
      <SummaryCard
        icon={Scale}
        label="Weight"
        onClick={() => onDrillDown('weight')}
        primary={summary.weight?.current != null ? summary.weight.current : '—'}
        delta={summary.weight?.delta != null
          ? { text: `${summary.weight.delta > 0 ? '+' : ''}${summary.weight.delta}`, color: summary.weight.delta < 0 ? 'text-success' : summary.weight.delta > 0 ? 'text-danger' : 'text-text-muted' }
          : null}
        secondary={<MiniSparkline values={summary.weight?.values} />}
      />

      {/* Mood */}
      <SummaryCard
        icon={SmilePlus}
        label="Mood"
        onClick={() => onDrillDown('mood')}
        primary={summary.mood?.current != null ? `${summary.mood.current}` : '—'}
        primarySuffix="/5"
        delta={getDelta(summary.mood?.current, summary.mood?.previous)}
        secondary={getMoodEmoji(summary.mood?.current)}
      />

      {/* Sleep */}
      <SummaryCard
        icon={Moon}
        label="Sleep"
        onClick={() => onDrillDown('sleep')}
        primary={summary.sleep?.current != null ? `${summary.sleep.current}h` : '—'}
        primarySuffix="avg"
        delta={getDelta(summary.sleep?.current, summary.sleep?.previous)}
        secondary={summary.sleep?.quality != null
          ? <span className="text-accent text-[10px]">{renderStars(summary.sleep.quality)}</span>
          : null}
      />

      {/* XP */}
      <SummaryCard
        icon={Zap}
        label="XP"
        onClick={() => onDrillDown('xp')}
        primary={(summary.xp?.current ?? 0).toLocaleString()}
        delta={getDelta(summary.xp?.current, summary.xp?.previous)}
      />
    </div>
  )
}

function SummaryCard({ icon: Icon, label, onClick, primary, primarySuffix, delta, secondary }) {
  return (
    <button
      onClick={onClick}
      className="w-full flex items-center gap-3 bg-surface rounded-xl p-3 text-left"
    >
      <div className="w-9 h-9 rounded-lg bg-primary/10 flex items-center justify-center">
        <Icon className="w-[18px] h-[18px] text-primary" />
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-xs text-text-muted">{label}</p>
        <div className="flex items-center gap-1">
          <p className="text-lg font-bold text-text">
            {primary}
            {primarySuffix && <span className="text-xs font-normal text-text-muted ml-1">{primarySuffix}</span>}
          </p>
          {secondary && <span className="text-sm ml-1">{secondary}</span>}
        </div>
      </div>
      {delta && (
        <span className={`text-sm font-medium ${delta.color}`}>
          {delta.text}
        </span>
      )}
    </button>
  )
}

import { useRef } from 'react'
import { Zap, Dumbbell, Flame, UtensilsCrossed, Crown, Share2 } from 'lucide-react'
import { getFlameTier } from '../../constants/streaks'

export default function WeeklyRecapCard({ recap }) {
  const cardRef = useRef(null)

  if (!recap) return null

  const { total_xp, workouts_count, streak, clean_meal_pct, rank, week_start, week_end } = recap
  const flame = getFlameTier(streak)

  async function handleShare() {
    try {
      // Dynamic import to avoid bundling html2canvas if not used
      const { default: html2canvas } = await import('html2canvas')
      const canvas = await html2canvas(cardRef.current, {
        backgroundColor: null,
        scale: 2,
      })
      const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'))
      if (navigator.share && blob) {
        const file = new File([blob], 'weekly-recap.png', { type: 'image/png' })
        await navigator.share({ files: [file], title: 'FitCrew Weekly Recap' })
      } else if (blob) {
        // Fallback: download
        const url = URL.createObjectURL(blob)
        const a = document.createElement('a')
        a.href = url
        a.download = 'weekly-recap.png'
        a.click()
        URL.revokeObjectURL(url)
      }
    } catch (err) {
      console.error('Share failed:', err)
    }
  }

  const formatWeek = () => {
    if (!week_start || !week_end) return ''
    const s = new Date(week_start + 'T00:00:00')
    const e = new Date(week_end + 'T00:00:00')
    const fmt = d => d.toLocaleDateString('en-IN', { month: 'short', day: 'numeric' })
    return `${fmt(s)} — ${fmt(e)}`
  }

  return (
    <div className="space-y-2">
      <div
        ref={cardRef}
        className="bg-gradient-to-br from-primary/20 to-accent/10 rounded-2xl p-5 space-y-4"
      >
        <div className="text-center">
          <p className="text-xs text-text-muted uppercase tracking-wider">Weekly Recap</p>
          <p className="text-xs text-text-muted">{formatWeek()}</p>
        </div>

        <div className="grid grid-cols-3 gap-3">
          <StatBox icon={Zap} label="XP Earned" value={total_xp?.toLocaleString() || '0'} color="text-primary" />
          <StatBox icon={Dumbbell} label="Workouts" value={workouts_count || 0} color="text-success" />
          <StatBox
            icon={Flame}
            label="Streak"
            value={`${streak || 0} days`}
            color={flame.color ? '' : 'text-text-muted'}
            iconStyle={flame.color ? { color: flame.color } : undefined}
          />
          {rank != null && (
            <StatBox icon={Crown} label="Rank" value={`#${rank}`} color="text-accent" />
          )}
          <StatBox icon={UtensilsCrossed} label="Clean Meals" value={`${clean_meal_pct || 0}%`} color="text-accent" />
        </div>
      </div>

      <button
        onClick={handleShare}
        className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl bg-surface text-text-muted text-sm font-medium"
      >
        <Share2 className="w-4 h-4" />
        Share Recap
      </button>
    </div>
  )
}

function StatBox({ icon: Icon, label, value, color, iconStyle }) {
  return (
    <div className="bg-surface/60 rounded-xl p-3 text-center">
      <Icon className={`w-5 h-5 mx-auto mb-1 ${color}`} style={iconStyle} />
      <p className="text-lg font-bold text-text">{value}</p>
      <p className="text-xs text-text-muted">{label}</p>
    </div>
  )
}

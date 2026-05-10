import { useState, useEffect } from 'react'
import { useSleep } from '../../hooks/useSleep'
import { useProfile } from '../../contexts/ProfileContext'
import { formatHours, formatXP } from '../../utils/formatters'
import { calcSleepXP } from '../../utils/xpCalculator'
import { toZonedTime } from 'date-fns-tz'
import { Loader2, Star } from 'lucide-react'

export default function SleepLogger({ onClose, onLogged }) {
  const { logSleep, getTodaysSleep, loading } = useSleep()
  const { profile } = useProfile()
  const [bedtimeHour, setBedtimeHour] = useState(23)
  const [bedtimeMin, setBedtimeMin] = useState(0)
  const [wakeHour, setWakeHour] = useState(7)
  const [wakeMin, setWakeMin] = useState(0)
  const [quality, setQuality] = useState(3)
  const [todayLogged, setTodayLogged] = useState(false)

  useEffect(() => {
    getTodaysSleep().then(data => {
      if (data) {
        const bedIST = toZonedTime(new Date(data.bedtime), 'Asia/Kolkata')
        const wakeIST = toZonedTime(new Date(data.wake_time), 'Asia/Kolkata')
        setBedtimeHour(bedIST.getHours())
        setBedtimeMin(bedIST.getMinutes())
        setWakeHour(wakeIST.getHours())
        setWakeMin(wakeIST.getMinutes())
        setQuality(data.quality)
        setTodayLogged(true)
      }
    }).catch(() => {})
  }, [getTodaysSleep])

  // Calculate duration preview
  function calcDuration() {
    let bedMins = bedtimeHour * 60 + bedtimeMin
    let wakeMins = wakeHour * 60 + wakeMin
    if (bedMins > wakeMins) wakeMins += 24 * 60 // overnight
    return Math.round(((wakeMins - bedMins) / 60) * 10) / 10
  }

  const duration = calcDuration()
  const metGoal = duration >= (profile?.sleep_goal || 7)

  async function handleSubmit() {
    try {
      await logSleep({ bedtimeHour, bedtimeMin, wakeHour, wakeMin, quality })
      setTodayLogged(true)
      onLogged?.()
      onClose()
    } catch (err) {
      console.error('Failed to log sleep:', err)
    }
  }

  return (
    <div className="space-y-4">
      {/* Bedtime */}
      <div>
        <label className="text-xs font-medium text-text-muted mb-2 block">Bedtime</label>
        <div className="flex items-center gap-2">
          <select
            value={bedtimeHour}
            onChange={e => setBedtimeHour(parseInt(e.target.value))}
            className="flex-1 px-3 py-2.5 rounded-lg bg-bg text-text border border-surface-light focus:border-primary focus:outline-none text-sm"
          >
            {Array.from({ length: 24 }).map((_, h) => (
              <option key={h} value={h}>{String(h).padStart(2, '0')}</option>
            ))}
          </select>
          <span className="text-text-muted">:</span>
          <select
            value={bedtimeMin}
            onChange={e => setBedtimeMin(parseInt(e.target.value))}
            className="flex-1 px-3 py-2.5 rounded-lg bg-bg text-text border border-surface-light focus:border-primary focus:outline-none text-sm"
          >
            {Array.from({ length: 12 }, (_, i) => i * 5).map(m => (
              <option key={m} value={m}>{String(m).padStart(2, '0')}</option>
            ))}
          </select>
        </div>
      </div>

      {/* Wake time */}
      <div>
        <label className="text-xs font-medium text-text-muted mb-2 block">Wake time</label>
        <div className="flex items-center gap-2">
          <select
            value={wakeHour}
            onChange={e => setWakeHour(parseInt(e.target.value))}
            className="flex-1 px-3 py-2.5 rounded-lg bg-bg text-text border border-surface-light focus:border-primary focus:outline-none text-sm"
          >
            {Array.from({ length: 24 }).map((_, h) => (
              <option key={h} value={h}>{String(h).padStart(2, '0')}</option>
            ))}
          </select>
          <span className="text-text-muted">:</span>
          <select
            value={wakeMin}
            onChange={e => setWakeMin(parseInt(e.target.value))}
            className="flex-1 px-3 py-2.5 rounded-lg bg-bg text-text border border-surface-light focus:border-primary focus:outline-none text-sm"
          >
            {Array.from({ length: 12 }, (_, i) => i * 5).map(m => (
              <option key={m} value={m}>{String(m).padStart(2, '0')}</option>
            ))}
          </select>
        </div>
      </div>

      {/* Duration preview */}
      <div className="bg-bg rounded-xl p-3 flex items-center justify-between">
        <span className="text-sm text-text-muted">Duration</span>
        <span className={`text-sm font-semibold ${duration > 16 ? 'text-danger' : metGoal ? 'text-success' : 'text-accent'}`}>
          {formatHours(duration)} {duration > 16 ? '(max 16h)' : metGoal ? '(goal met)' : `(goal: ${profile?.sleep_goal || 7}h)`}
        </span>
      </div>

      {/* Quality */}
      <div>
        <label className="text-xs font-medium text-text-muted mb-2 block">Sleep quality</label>
        <div className="flex justify-around">
          {[1, 2, 3, 4, 5].map(q => (
            <button
              key={q}
              onClick={() => setQuality(q)}
              className="flex flex-col items-center gap-1"
            >
              <Star
                className={`w-7 h-7 transition-colors ${
                  q <= quality ? 'text-accent fill-accent' : 'text-surface-light'
                }`}
              />
              <span className="text-xs text-text-muted">{q}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="flex items-center justify-between pt-2">
        <span className="text-sm font-semibold text-primary">
          {duration > 0 && duration <= 16 ? formatXP(calcSleepXP(metGoal)) : ''}
        </span>
        <button
          onClick={handleSubmit}
          disabled={duration <= 0 || duration > 16 || loading}
          className="px-6 py-2.5 rounded-xl bg-primary text-white font-semibold disabled:opacity-40 flex items-center gap-2"
        >
          {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : todayLogged ? 'Update Sleep' : 'Log Sleep'}
        </button>
      </div>
    </div>
  )
}

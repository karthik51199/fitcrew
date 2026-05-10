import { useState, useEffect } from 'react'
import { useMood } from '../../hooks/useMood'
import { formatXP } from '../../utils/formatters'
import { calcMoodXP } from '../../utils/xpCalculator'
import { Loader2 } from 'lucide-react'

const MOODS = [
  { value: 1, emoji: '\u{1F629}', label: 'Terrible' },
  { value: 2, emoji: '\u{1F61E}', label: 'Bad' },
  { value: 3, emoji: '\u{1F610}', label: 'Okay' },
  { value: 4, emoji: '\u{1F60A}', label: 'Good' },
  { value: 5, emoji: '\u{1F929}', label: 'Amazing' },
]

export default function MoodTracker({ onClose, onLogged }) {
  const { logMood, getTodaysMood, loading } = useMood()
  const [selected, setSelected] = useState(null)
  const [journal, setJournal] = useState('')
  const [todayLogged, setTodayLogged] = useState(false)

  useEffect(() => {
    getTodaysMood().then(data => {
      if (data) {
        setSelected(data.mood)
        setJournal(data.journal || '')
        setTodayLogged(true)
      }
    }).catch(() => {})
  }, [getTodaysMood])

  async function handleSubmit() {
    if (!selected) return
    try {
      await logMood(selected, journal || null)
      setTodayLogged(true)
      onLogged?.()
      onClose()
    } catch (err) {
      console.error('Failed to log mood:', err)
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex justify-around py-2">
        {MOODS.map(m => (
          <button
            key={m.value}
            onClick={() => setSelected(m.value)}
            className={`flex flex-col items-center gap-1 transition-transform ${
              selected === m.value ? 'scale-125' : 'opacity-50'
            }`}
          >
            <span className="text-3xl">{m.emoji}</span>
            <span className="text-xs text-text-muted">{m.label}</span>
          </button>
        ))}
      </div>

      <div>
        <label className="text-xs font-medium text-text-muted mb-2 block">
          Journal (optional, {280 - journal.length} chars left)
        </label>
        <textarea
          value={journal}
          onChange={e => setJournal(e.target.value)}
          placeholder="How are you feeling?"
          maxLength={280}
          rows={3}
          className="w-full px-3 py-2 rounded-lg bg-bg text-text border border-surface-light focus:border-primary focus:outline-none text-sm resize-none"
        />
      </div>

      <div className="flex items-center justify-between pt-2">
        <span className="text-sm font-semibold text-primary">
          {selected ? formatXP(calcMoodXP(!!journal.trim())) : ''}
        </span>
        <button
          onClick={handleSubmit}
          disabled={!selected || loading}
          className="px-6 py-2.5 rounded-xl bg-primary text-white font-semibold disabled:opacity-40 flex items-center gap-2"
        >
          {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : todayLogged ? 'Update Mood' : 'Log Mood'}
        </button>
      </div>
    </div>
  )
}

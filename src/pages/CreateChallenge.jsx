import { useState, useRef } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import { ChevronLeft, Loader2 } from 'lucide-react'
import { useChallenges } from '../hooks/useChallenges'
import { getTodayIST } from '../utils/dateUtils'

const TEMPLATES = [
  { id: 'workout_warrior', name: 'Workout Warrior', metric: 'workouts', defaultTarget: 5, desc: 'Most workouts wins' },
  { id: 'clean_eating', name: 'Clean Eating', metric: 'clean_meals', defaultTarget: 5, desc: 'Days of all-clean meals' },
  { id: 'hydration', name: 'Hydration', metric: 'water_goals', defaultTarget: 5, desc: 'Days hitting water goal' },
  { id: 'sleep', name: 'Sleep Champion', metric: 'sleep_hours', defaultTarget: 5, desc: 'Days meeting sleep goal' },
  { id: 'xp_race', name: 'XP Race', metric: 'xp', defaultTarget: 500, desc: 'First to earn target XP' },
  { id: 'custom', name: 'Custom', metric: 'custom', defaultTarget: 1, desc: 'Define your own challenge' },
]

const DURATIONS = [
  { label: '3 days', days: 3 },
  { label: '5 days', days: 5 },
  { label: '7 days', days: 7 },
  { label: '14 days', days: 14 },
]

export default function CreateChallenge() {
  const navigate = useNavigate()
  const location = useLocation()
  const opponentId = location.state?.opponentId || null
  const { createChallenge, loading } = useChallenges()
  const [template, setTemplate] = useState(null)
  const [mode, setMode] = useState(opponentId ? 'head_to_head' : 'competitive')
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [target, setTarget] = useState('')
  const [duration, setDuration] = useState(7)
  const [xpReward, setXpReward] = useState(200)
  const [error, setError] = useState(null)
  const submittingRef = useRef(false)

  const selectedTemplate = TEMPLATES.find(t => t.id === template)

  async function handleCreate() {
    if (!template || !title) return
    if (submittingRef.current) return
    submittingRef.current = true
    const today = getTodayIST()
    // Use IST-safe date arithmetic (parse YYYY-MM-DD, add days, reformat)
    const [y, m, d] = today.split('-').map(Number)
    const endDateObj = new Date(y, m - 1, d + duration - 1)
    const endStr = `${endDateObj.getFullYear()}-${String(endDateObj.getMonth() + 1).padStart(2, '0')}-${String(endDateObj.getDate()).padStart(2, '0')}`

    try {
      setError(null)
      await createChallenge({
        title,
        mode,
        template,
        description: description || null,
        target_value: parseInt(target) || selectedTemplate?.defaultTarget || 5,
        metric: selectedTemplate?.metric || 'custom',
        xp_reward: xpReward,
        start_date: today,
        end_date: endStr,
        opponent_id: opponentId,
      })
      navigate('/challenges')
    } catch (err) {
      setError(err.message || 'Failed to create challenge')
    } finally {
      submittingRef.current = false
    }
  }

  return (
    <div className="min-h-screen bg-bg pb-20">
      <header className="sticky top-0 z-40 bg-bg/80 backdrop-blur-sm border-b border-surface-light safe-top">
        <div className="max-w-lg mx-auto px-4 h-14 flex items-center gap-3">
          <button onClick={() => navigate(-1)} className="text-text-muted">
            <ChevronLeft className="w-6 h-6" />
          </button>
          <h1 className="text-lg font-bold text-text">Create Challenge</h1>
        </div>
      </header>

      <div className="max-w-lg mx-auto px-4 py-4 space-y-4">
        {/* Template */}
        <div>
          <label className="text-xs font-medium text-text-muted mb-2 block">Template</label>
          <div className="grid grid-cols-2 gap-2">
            {TEMPLATES.map(t => (
              <button
                key={t.id}
                onClick={() => { setTemplate(t.id); if (!title) setTitle(t.name); setTarget(String(t.defaultTarget)) }}
                className={`p-3 rounded-xl text-left text-sm ${
                  template === t.id ? 'bg-primary text-white' : 'bg-surface text-text-muted'
                }`}
              >
                <p className="font-medium">{t.name}</p>
                <p className="text-xs opacity-70 mt-0.5">{t.desc}</p>
              </button>
            ))}
          </div>
        </div>

        {/* Mode */}
        <div>
          <label className="text-xs font-medium text-text-muted mb-2 block">Mode</label>
          <div className="flex gap-2">
            {['competitive', 'team', 'head_to_head'].map(m => (
              <button
                key={m}
                onClick={() => setMode(m)}
                className={`flex-1 py-2 rounded-lg text-xs font-medium capitalize ${
                  mode === m ? 'bg-primary text-white' : 'bg-surface text-text-muted'
                }`}
              >
                {m.replace(/_/g, ' ')}
              </button>
            ))}
          </div>
        </div>

        {/* Title */}
        <div>
          <label className="text-xs font-medium text-text-muted mb-2 block">Title</label>
          <input
            type="text"
            value={title}
            onChange={e => setTitle(e.target.value)}
            maxLength={50}
            className="w-full px-3 py-2.5 rounded-xl bg-surface text-text border border-surface-light focus:border-primary focus:outline-none text-sm"
          />
        </div>

        {/* Target + Duration */}
        <div className="flex gap-3">
          <div className="flex-1">
            <label className="text-xs font-medium text-text-muted mb-2 block">Target</label>
            <input
              type="number"
              value={target}
              onChange={e => setTarget(e.target.value)}
              min="1"
              className="w-full px-3 py-2.5 rounded-xl bg-surface text-text border border-surface-light focus:border-primary focus:outline-none text-sm"
            />
          </div>
          <div className="flex-1">
            <label className="text-xs font-medium text-text-muted mb-2 block">Duration</label>
            <div className="flex flex-wrap gap-1">
              {DURATIONS.map(d => (
                <button
                  key={d.days}
                  onClick={() => setDuration(d.days)}
                  className={`px-2 py-1.5 rounded-lg text-xs ${
                    duration === d.days ? 'bg-primary text-white' : 'bg-surface text-text-muted'
                  }`}
                >
                  {d.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* XP Reward */}
        <div>
          <label className="text-xs font-medium text-text-muted mb-2 block">XP Reward ({xpReward})</label>
          <input
            type="range"
            min="100"
            max="500"
            step="50"
            value={xpReward}
            onChange={e => setXpReward(parseInt(e.target.value))}
            className="w-full"
          />
        </div>

        {error && <p className="text-sm text-danger text-center">{error}</p>}

        <button
          onClick={handleCreate}
          disabled={!template || !title || loading}
          className="w-full py-3 rounded-xl bg-primary text-white font-semibold disabled:opacity-40 flex items-center justify-center gap-2"
        >
          {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Create Challenge'}
        </button>
      </div>
    </div>
  )
}

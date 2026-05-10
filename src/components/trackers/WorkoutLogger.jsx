import { useState, useEffect } from 'react'
import { useWorkouts } from '../../hooks/useWorkouts'
import { useProfile } from '../../contexts/ProfileContext'
import { calcWorkoutXP } from '../../utils/xpCalculator'
import { formatXP, formatDuration } from '../../utils/formatters'
import { Loader2, Trash2 } from 'lucide-react'
import ConfirmDialog from '../shared/ConfirmDialog'

const TYPES = [
  { value: 'yoga', label: 'Yoga' },
  { value: 'walk', label: 'Walk' },
  { value: 'run', label: 'Run' },
  { value: 'meditation', label: 'Meditation' },
  { value: 'gym', label: 'Gym' },
  { value: 'cycling', label: 'Cycling' },
  { value: 'swimming', label: 'Swimming' },
  { value: 'sports', label: 'Sports' },
  { value: 'other', label: 'Other' },
]

const DURATION_PRESETS = [15, 30, 45, 60, 90, 120]

export default function WorkoutLogger({ onClose, onLogged }) {
  const { logWorkout, getTodaysWorkouts, deleteWorkout, loading } = useWorkouts()
  const { profile } = useProfile()
  const [type, setType] = useState('')
  const [customLabel, setCustomLabel] = useState('')
  const [duration, setDuration] = useState(30)
  const [customDuration, setCustomDuration] = useState('')
  const [intensity, setIntensity] = useState('moderate')
  const [distance, setDistance] = useState('')
  const [notes, setNotes] = useState('')
  const [useCustomDuration, setUseCustomDuration] = useState(false)
  const [todaysWorkouts, setTodaysWorkouts] = useState([])
  const [deleteTarget, setDeleteTarget] = useState(null)

  useEffect(() => {
    getTodaysWorkouts().then(setTodaysWorkouts).catch(() => {})
  }, [getTodaysWorkouts])

  const effectiveDuration = useCustomDuration ? parseInt(customDuration) || 0 : duration
  const showDistance = ['walk', 'run', 'cycling', 'swimming'].includes(type)

  const previewXP = type ? calcWorkoutXP({
    duration_minutes: effectiveDuration,
    intensity,
  }) : 0

  async function handleSubmit() {
    if (!type || effectiveDuration <= 0) return
    try {
      await logWorkout({
        type,
        custom_label: type === 'other' ? customLabel : null,
        duration_minutes: effectiveDuration,
        intensity,
        distance: showDistance && distance ? parseFloat(distance) : null,
        distance_unit: showDistance && distance ? profile?.distance_unit : null,
        notes: notes || null,
      })
      onLogged?.(previewXP)
      onClose()
    } catch (err) {
      console.error('Failed to log workout:', err)
    }
  }

  async function handleDelete() {
    if (!deleteTarget) return
    await deleteWorkout(deleteTarget)
    setTodaysWorkouts(prev => prev.filter(w => w.id !== deleteTarget))
    setDeleteTarget(null)
    onLogged?.()
  }

  return (
    <div className="space-y-4">
      {/* Type picker */}
      <div>
        <label className="text-xs font-medium text-text-muted mb-2 block">Type</label>
        <div className="flex flex-wrap gap-2">
          {TYPES.map(t => (
            <button
              key={t.value}
              onClick={() => setType(t.value)}
              className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${
                type === t.value ? 'bg-primary text-white' : 'bg-bg text-text-muted'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
        {type === 'other' && (
          <input
            type="text"
            value={customLabel}
            onChange={e => setCustomLabel(e.target.value)}
            placeholder="What kind?"
            maxLength={30}
            className="mt-2 w-full px-3 py-2 rounded-lg bg-bg text-text border border-surface-light focus:border-primary focus:outline-none text-sm"
          />
        )}
      </div>

      {/* Duration */}
      <div>
        <label className="text-xs font-medium text-text-muted mb-2 block">Duration</label>
        {!useCustomDuration ? (
          <div className="flex flex-wrap gap-2">
            {DURATION_PRESETS.map(d => (
              <button
                key={d}
                onClick={() => setDuration(d)}
                className={`px-3 py-1.5 rounded-lg text-sm font-medium ${
                  duration === d ? 'bg-primary text-white' : 'bg-bg text-text-muted'
                }`}
              >
                {d}m
              </button>
            ))}
            <button
              onClick={() => setUseCustomDuration(true)}
              className="px-3 py-1.5 rounded-lg text-sm font-medium bg-bg text-text-muted"
            >
              Custom
            </button>
          </div>
        ) : (
          <div className="flex items-center gap-2">
            <input
              type="number"
              value={customDuration}
              onChange={e => setCustomDuration(e.target.value)}
              placeholder="Minutes"
              min="1"
              max="480"
              className="w-24 px-3 py-2 rounded-lg bg-bg text-text border border-surface-light focus:border-primary focus:outline-none text-sm"
            />
            <span className="text-sm text-text-muted">min</span>
            <button
              onClick={() => { setUseCustomDuration(false); setCustomDuration('') }}
              className="text-xs text-primary"
            >
              Presets
            </button>
          </div>
        )}
      </div>

      {/* Intensity */}
      <div>
        <label className="text-xs font-medium text-text-muted mb-2 block">Intensity</label>
        <div className="flex gap-2">
          {['light', 'moderate', 'intense'].map(i => (
            <button
              key={i}
              onClick={() => setIntensity(i)}
              className={`flex-1 py-2 rounded-lg text-sm font-medium capitalize ${
                intensity === i ? 'bg-primary text-white' : 'bg-bg text-text-muted'
              }`}
            >
              {i}
            </button>
          ))}
        </div>
      </div>

      {/* Distance (conditional) */}
      {showDistance && (
        <div>
          <label className="text-xs font-medium text-text-muted mb-2 block">
            Distance ({profile?.distance_unit || 'km'})
          </label>
          <input
            type="number"
            value={distance}
            onChange={e => setDistance(e.target.value)}
            placeholder="Optional"
            step="0.1"
            min="0"
            className="w-full px-3 py-2 rounded-lg bg-bg text-text border border-surface-light focus:border-primary focus:outline-none text-sm"
          />
        </div>
      )}

      {/* Notes */}
      <div>
        <label className="text-xs font-medium text-text-muted mb-2 block">Notes</label>
        <textarea
          value={notes}
          onChange={e => setNotes(e.target.value)}
          placeholder="Optional"
          maxLength={200}
          rows={2}
          className="w-full px-3 py-2 rounded-lg bg-bg text-text border border-surface-light focus:border-primary focus:outline-none text-sm resize-none"
        />
      </div>

      {/* XP Preview + Submit */}
      <div className="flex items-center justify-between pt-2">
        <span className="text-sm font-semibold text-primary">
          {type ? formatXP(previewXP) : ''}
        </span>
        <button
          onClick={handleSubmit}
          disabled={!type || effectiveDuration <= 0 || loading}
          className="px-6 py-2.5 rounded-xl bg-primary text-white font-semibold disabled:opacity-40 flex items-center gap-2"
        >
          {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Log Workout'}
        </button>
      </div>

      {/* Today's logged workouts */}
      {todaysWorkouts.length > 0 && (
        <div className="border-t border-surface-light pt-3 mt-2">
          <p className="text-xs font-medium text-text-muted mb-2">Today's Workouts</p>
          <div className="space-y-2">
            {todaysWorkouts.map(w => (
              <div key={w.id} className="flex items-center justify-between bg-bg rounded-xl px-3 py-2">
                <div className="flex-1 min-w-0">
                  <span className="text-sm font-medium text-text capitalize">{w.custom_label || w.type}</span>
                  <span className="text-xs text-text-muted ml-2">{formatDuration(w.duration_minutes)} · {w.intensity}</span>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="text-xs font-medium text-primary">{formatXP(w.xp_earned)}</span>
                  <button
                    onClick={() => setDeleteTarget(w.id)}
                    className="p-1.5 rounded-lg hover:bg-danger/10 text-text-muted hover:text-danger transition-colors"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      <ConfirmDialog
        isOpen={!!deleteTarget}
        title="Delete Workout"
        message="This will remove the workout and reverse the XP earned. This can't be undone."
        confirmLabel="Delete"
        danger
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  )
}

import { useState, useEffect, useRef } from 'react'
import { useWater } from '../../hooks/useWater'
import { useProfile } from '../../contexts/ProfileContext'
import { formatXP } from '../../utils/formatters'
import { calcWaterXP } from '../../utils/xpCalculator'
import { Minus, Plus, Loader2 } from 'lucide-react'

const DEBOUNCE_MS = 500

export default function WaterTracker({ onClose, onLogged }) {
  const { updateWater, getTodaysWater, loading } = useWater()
  const { profile } = useProfile()
  const [bottles, setBottles] = useState(0)
  const [initialized, setInitialized] = useState(false)
  const [saving, setSaving] = useState(false)

  const confirmedRef = useRef(0)
  const debounceRef = useRef(null)
  const bottlesRef = useRef(0)
  const updateWaterRef = useRef(updateWater)
  updateWaterRef.current = updateWater

  const goal = profile?.water_goal || 4

  useEffect(() => {
    getTodaysWater().then(data => {
      if (data) {
        setBottles(data.bottles)
        bottlesRef.current = data.bottles
        confirmedRef.current = data.bottles
      }
      setInitialized(true)
    }).catch(() => setInitialized(true))

    return () => {
      if (debounceRef.current) {
        clearTimeout(debounceRef.current)
        updateWaterRef.current(bottlesRef.current).catch(() => {})
      }
    }
  }, [getTodaysWater])

  async function saveToServer(value) {
    setSaving(true)
    try {
      const result = await updateWater(value)
      if (result) {
        confirmedRef.current = value
        onLogged?.()
      }
    } catch {
      setBottles(confirmedRef.current)
    } finally {
      setSaving(false)
    }
  }

  function handleChange(newBottles) {
    const clamped = Math.max(0, Math.min(newBottles, 20))
    setBottles(clamped)
    bottlesRef.current = clamped
    clearTimeout(debounceRef.current)
    debounceRef.current = setTimeout(() => {
      saveToServer(clamped)
      debounceRef.current = null
    }, DEBOUNCE_MS)
  }

  async function handleDone() {
    if (debounceRef.current) {
      clearTimeout(debounceRef.current)
      debounceRef.current = null
      setSaving(true)
      try {
        const result = await updateWater(bottles)
        if (result) {
          confirmedRef.current = bottles
          onLogged?.()
        }
      } catch {
        setBottles(confirmedRef.current)
        setSaving(false)
        return
      }
      setSaving(false)
    }
    onClose()
  }

  const progress = goal > 0 ? Math.min(bottles / goal, 1) : 0
  const goalReached = bottles >= goal

  if (!initialized) {
    return <div className="flex justify-center py-8"><Loader2 className="w-6 h-6 text-primary animate-spin" /></div>
  }

  return (
    <div className="flex flex-col items-center py-4">
      {/* Visual progress ring */}
      <div className="relative w-32 h-32 mb-4">
        <svg viewBox="0 0 100 100" className="w-full h-full -rotate-90">
          <circle cx="50" cy="50" r="42" fill="none" stroke="var(--color-surface-light)" strokeWidth="8" />
          <circle
            cx="50" cy="50" r="42" fill="none"
            stroke={goalReached ? 'var(--color-success)' : 'var(--color-primary)'}
            strokeWidth="8"
            strokeLinecap="round"
            strokeDasharray={`${progress * 264} 264`}
            className="transition-all duration-300"
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-2xl font-bold text-text">{bottles}</span>
          <span className="text-xs text-text-muted">/ {goal}</span>
        </div>
      </div>

      {goalReached && (
        <p className="text-sm font-medium text-success mb-1">Goal reached!</p>
      )}
      {bottles > 0 && (
        <p className="text-sm font-semibold text-primary mb-3">{formatXP(calcWaterXP(bottles, goal))}</p>
      )}

      {/* +/- buttons */}
      <div className="flex items-center gap-6 mb-6">
        <button
          onClick={() => handleChange(bottles - 1)}
          disabled={bottles <= 0}
          className="w-12 h-12 rounded-full bg-surface flex items-center justify-center disabled:opacity-30"
        >
          <Minus className="w-5 h-5 text-text" />
        </button>
        <button
          onClick={() => handleChange(bottles + 1)}
          disabled={bottles >= 20}
          className="w-12 h-12 rounded-full bg-primary flex items-center justify-center disabled:opacity-30"
        >
          <Plus className="w-5 h-5 text-white" />
        </button>
      </div>

      <button
        onClick={handleDone}
        disabled={saving}
        className="w-full py-2.5 rounded-xl bg-primary text-white font-semibold disabled:opacity-60 flex items-center justify-center gap-2"
      >
        {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Done'}
      </button>
    </div>
  )
}

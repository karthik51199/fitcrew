import { useState, useEffect } from 'react'
import { useWeight } from '../../hooks/useWeight'
import { useProfile } from '../../contexts/ProfileContext'
import { formatXP } from '../../utils/formatters'
import { calcWeightXP } from '../../utils/xpCalculator'
import { TrendingUp, TrendingDown, Minus, Loader2 } from 'lucide-react'

export default function WeightLogger({ onClose, onLogged }) {
  const { logWeight, getTodaysWeight, getRecentWeights, loading } = useWeight()
  const { profile } = useProfile()
  const [weight, setWeight] = useState('')
  const [recent, setRecent] = useState([])
  const [todayLogged, setTodayLogged] = useState(false)

  useEffect(() => {
    getTodaysWeight().then(data => {
      if (data) {
        setWeight(String(data.weight))
        setTodayLogged(true)
      }
    }).catch(() => {})

    getRecentWeights(7).then(setRecent).catch(() => {})
  }, [getTodaysWeight, getRecentWeights])

  async function handleSubmit() {
    const w = parseFloat(weight)
    if (!w || w <= 0) return
    try {
      await logWeight(w)
      setTodayLogged(true)
      onLogged?.()
      onClose()
    } catch (err) {
      console.error('Failed to log weight:', err)
    }
  }

  // Simple trend calculation
  const trend = recent.length >= 2
    ? recent[recent.length - 1].weight - recent[recent.length - 2].weight
    : null

  return (
    <div className="space-y-4">
      <div>
        <label className="text-xs font-medium text-text-muted mb-2 block">
          Weight ({profile?.weight_unit || 'kg'})
        </label>
        <input
          type="number"
          value={weight}
          onChange={e => setWeight(e.target.value)}
          placeholder={`e.g. ${(profile?.weight_unit || 'kg') === 'kg' ? '70' : '155'}`}
          step="0.1"
          min="0"
          className="w-full px-4 py-3 rounded-xl bg-bg text-text text-lg border border-surface-light focus:border-primary focus:outline-none"
        />
      </div>

      {/* Sparkline (simple bar representation) */}
      {recent.length > 1 && (
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="text-xs text-text-muted">Last {recent.length} entries</span>
            {trend !== null && (
              <span className={`flex items-center gap-0.5 text-xs ${trend > 0 ? 'text-accent' : trend < 0 ? 'text-success' : 'text-text-muted'}`}>
                {trend > 0 ? <TrendingUp className="w-3 h-3" /> : trend < 0 ? <TrendingDown className="w-3 h-3" /> : <Minus className="w-3 h-3" />}
                {Math.abs(trend).toFixed(1)} {profile?.weight_unit || 'kg'}
              </span>
            )}
          </div>
          <div className="flex items-end gap-1 h-12">
            {recent.map((r, i) => {
              const min = Math.min(...recent.map(r => Number(r.weight)))
              const max = Math.max(...recent.map(r => Number(r.weight)))
              const range = max - min || 1
              const height = ((Number(r.weight) - min) / range) * 100
              return (
                <div
                  key={i}
                  className="flex-1 bg-primary/30 rounded-t"
                  style={{ height: `${Math.max(height, 10)}%` }}
                  title={`${r.weight} ${r.unit}`}
                />
              )
            })}
          </div>
        </div>
      )}

      <div className="flex items-center justify-between pt-2">
        <span className="text-sm font-semibold text-primary">
          {weight && parseFloat(weight) > 0 ? formatXP(calcWeightXP()) : ''}
        </span>
        <button
          onClick={handleSubmit}
          disabled={!weight || parseFloat(weight) <= 0 || loading}
          className="px-6 py-2.5 rounded-xl bg-primary text-white font-semibold disabled:opacity-40 flex items-center gap-2"
        >
          {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : todayLogged ? 'Update' : 'Log Weight'}
        </button>
      </div>
    </div>
  )
}

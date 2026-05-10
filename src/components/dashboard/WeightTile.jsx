import { useState, useEffect } from 'react'
import { Scale, TrendingUp, TrendingDown } from 'lucide-react'
import { useProfile } from '../../contexts/ProfileContext'
import { useWeight } from '../../hooks/useWeight'
import BottomSheet from '../layout/BottomSheet'
import WeightLogger from '../trackers/WeightLogger'

export default function WeightTile() {
  const { profile } = useProfile()
  const { getTodaysWeight, getRecentWeights } = useWeight()
  const [todayWeight, setTodayWeight] = useState(null)
  const [trend, setTrend] = useState(null)
  const [showSheet, setShowSheet] = useState(false)

  function loadWeight() {
    getTodaysWeight()
      .then(data => { if (data) setTodayWeight(data.weight) })
      .catch(() => {})
    getRecentWeights(2).then(entries => {
      if (entries.length >= 2) {
        const prev = entries[0].weight
        const curr = entries[1].weight
        if (curr > prev) setTrend('up')
        else if (curr < prev) setTrend('down')
        else setTrend(null)
      }
    }).catch(() => {})
  }

  useEffect(() => { loadWeight() }, [getTodaysWeight, getRecentWeights])

  function handleLogged() { loadWeight() }

  return (
    <>
      <button
        onClick={() => setShowSheet(true)}
        className={`flex items-center gap-2 p-3 rounded-xl transition-colors ${
          todayWeight ? 'bg-success/10 border border-success/30' : 'bg-surface'
        }`}
      >
        <Scale className={`w-4 h-4 ${todayWeight ? 'text-success' : 'text-text-muted'}`} />
        <span className={`text-xs ${todayWeight ? 'text-success font-medium' : 'text-text-muted'}`}>
          {todayWeight ? `${todayWeight} ${profile?.weight_unit || 'kg'}` : 'Weight'}
        </span>
        {todayWeight && trend === 'up' && <TrendingUp className="w-3 h-3 text-danger" />}
        {todayWeight && trend === 'down' && <TrendingDown className="w-3 h-3 text-success" />}
      </button>

      <BottomSheet
        isOpen={showSheet}
        onClose={() => setShowSheet(false)}
        title="Log Weight"
      >
        <WeightLogger
          onClose={() => setShowSheet(false)}
          onLogged={handleLogged}
        />
      </BottomSheet>
    </>
  )
}

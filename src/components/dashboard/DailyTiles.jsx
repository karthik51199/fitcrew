import { useState, useEffect, useCallback, useRef } from 'react'
import { Dumbbell, UtensilsCrossed, Droplets, Brain, Moon, Check } from 'lucide-react'
import { supabase } from '../../supabaseClient'
import { useAuth } from '../../contexts/AuthContext'
import { getTodayIST } from '../../utils/dateUtils'
import BottomSheet from '../layout/BottomSheet'
import WorkoutLogger from '../trackers/WorkoutLogger'
import MealLogger from '../trackers/MealLogger'
import WaterTracker from '../trackers/WaterTracker'
import MoodTracker from '../trackers/MoodTracker'
import SleepLogger from '../trackers/SleepLogger'

const TILES = [
  { key: 'workout', icon: Dumbbell, label: 'Workout', table: 'workouts' },
  { key: 'meal', icon: UtensilsCrossed, label: 'Meals', table: 'meals' },
  { key: 'water', icon: Droplets, label: 'Water', table: 'water_logs' },
  { key: 'mood', icon: Brain, label: 'Mood', table: 'mood_logs' },
  { key: 'sleep', icon: Moon, label: 'Sleep', table: 'sleep_logs' },
]

export default function DailyTiles({ onLoggedChange }) {
  const { user } = useAuth()
  const [logged, setLogged] = useState({})
  const [activeSheet, setActiveSheet] = useState(null)
  const onLoggedChangeRef = useRef(onLoggedChange)
  onLoggedChangeRef.current = onLoggedChange

  const checkLogged = useCallback(async () => {
    if (!user) return
    const today = getTodayIST()

    const checks = await Promise.all(
      TILES.map(async (tile) => {
        const { data } = await supabase
          .from(tile.table)
          .select('id')
          .eq('user_id', user.id)
          .eq('logged_date', today)
          .limit(1)
        return { key: tile.key, hasData: data && data.length > 0 }
      })
    )

    const results = {}
    checks.forEach(({ key, hasData }) => { results[key] = hasData })
    setLogged(results)
    onLoggedChangeRef.current?.(results)
  }, [user?.id])

  useEffect(() => {
    checkLogged()
  }, [checkLogged])

  function handleLogged() {
    checkLogged()
  }

  const SHEET_COMPONENTS = {
    workout: WorkoutLogger,
    meal: MealLogger,
    water: WaterTracker,
    mood: MoodTracker,
    sleep: SleepLogger,
  }

  const SHEET_TITLES = {
    workout: 'Log Workout',
    meal: 'Log Meals',
    water: 'Water Tracker',
    mood: 'How are you feeling?',
    sleep: 'Log Sleep',
  }

  const ActiveComponent = activeSheet ? SHEET_COMPONENTS[activeSheet] : null

  return (
    <>
      <div className="grid grid-cols-5 gap-2 mb-4">
        {TILES.map(({ key, icon: Icon, label }) => {
          const isLogged = logged[key]
          return (
            <button
              key={key}
              onClick={() => setActiveSheet(key)}
              className={`flex flex-col items-center gap-1.5 p-3 rounded-xl transition-colors ${
                isLogged ? 'bg-success/10 border border-success/30' : 'bg-surface'
              }`}
            >
              <div className="relative">
                <Icon className={`w-5 h-5 ${isLogged ? 'text-success' : 'text-text-muted'}`} />
                {isLogged && (
                  <Check className="w-3 h-3 text-success absolute -top-1 -right-1" />
                )}
              </div>
              <span className={`text-xs ${isLogged ? 'text-success font-medium' : 'text-text-muted'}`}>
                {label}
              </span>
            </button>
          )
        })}
      </div>

      {/* Bottom sheets for each tracker */}
      <BottomSheet
        isOpen={!!activeSheet}
        onClose={() => setActiveSheet(null)}
        title={activeSheet ? SHEET_TITLES[activeSheet] : ''}
      >
        {ActiveComponent && (
          <ActiveComponent
            onClose={() => setActiveSheet(null)}
            onLogged={handleLogged}
          />
        )}
      </BottomSheet>
    </>
  )
}

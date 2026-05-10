import { useState, useEffect, useRef } from 'react'
import PageLayout from '../components/layout/PageLayout'
import WeeklySummary from '../components/charts/WeeklySummary'
import WorkoutChart from '../components/charts/WorkoutChart'
import MealChart from '../components/charts/MealChart'
import WaterChart from '../components/charts/WaterChart'
import WeightChart from '../components/charts/WeightChart'
import MoodChart from '../components/charts/MoodChart'
import SleepChart from '../components/charts/SleepChart'
import XPChart from '../components/charts/XPChart'
import ChartContainer from '../components/charts/ChartContainer'
import { useCharts } from '../hooks/useCharts'
import { Loader2 } from 'lucide-react'

const RANGES = [
  { key: '1W', label: '1 Week' },
  { key: '1M', label: '1 Month' },
  { key: '3M', label: '3 Months' },
]

const CHART_COMPONENTS = {
  workouts: { title: 'Workouts', Component: WorkoutChart },
  meals: { title: 'Meals', Component: MealChart },
  water: { title: 'Water', Component: WaterChart },
  weight: { title: 'Weight', Component: WeightChart },
  mood: { title: 'Mood', Component: MoodChart },
  sleep: { title: 'Sleep', Component: SleepChart },
  xp: { title: 'XP', Component: XPChart },
}

export default function Charts() {
  const { getWeeklySummary, getTrackerData, generateWeeklyRecap, loading } = useCharts()
  const [range, setRange] = useState('1W')
  const [summary, setSummary] = useState(null)
  const [drillDown, setDrillDown] = useState(null) // tracker key or null
  const [chartData, setChartData] = useState(null)
  const [initialLoad, setInitialLoad] = useState(true)

  const requestId = useRef(0)

  // Trigger weekly recap generation on mount
  useEffect(() => {
    generateWeeklyRecap().catch(() => {})
  }, [])

  // Load summary when range changes — guards against stale responses from rapid switching
  useEffect(() => {
    if (!drillDown) {
      const id = ++requestId.current
      setInitialLoad(true)
      getWeeklySummary(range).then(data => {
        if (requestId.current === id) {
          setSummary(data)
          setInitialLoad(false)
        }
      }).catch(() => {
        if (requestId.current === id) setInitialLoad(false)
      })
    }
  }, [range, drillDown])

  // Load chart data when drilling down
  useEffect(() => {
    if (drillDown) {
      const id = ++requestId.current
      setChartData(null)
      getTrackerData(range).then(data => {
        if (requestId.current === id) setChartData(data)
      }).catch(() => {
        if (requestId.current === id) setChartData({})
      })
    }
  }, [drillDown, range])

  function handleDrillDown(tracker) {
    setDrillDown(tracker)
  }

  function handleBack() {
    setDrillDown(null)
    setChartData(null)
  }

  return (
    <PageLayout title="Charts">
      {/* Range picker */}
      <div className="flex bg-surface rounded-xl p-1 mb-4">
        {RANGES.map(r => (
          <button
            key={r.key}
            onClick={() => setRange(r.key)}
            className={`flex-1 py-2 rounded-lg text-sm font-medium transition-colors ${
              range === r.key ? 'bg-primary text-white' : 'text-text-muted'
            }`}
          >
            {r.label}
          </button>
        ))}
      </div>

      {/* Loading */}
      {initialLoad && !drillDown && (
        <div className="flex justify-center py-12">
          <Loader2 className="w-6 h-6 text-primary animate-spin" />
        </div>
      )}

      {/* Summary view */}
      {!drillDown && !initialLoad && summary && (
        <WeeklySummary summary={summary} onDrillDown={handleDrillDown} />
      )}

      {/* Drill-down chart view */}
      {drillDown && CHART_COMPONENTS[drillDown] && (
        <ChartContainer
          title={CHART_COMPONENTS[drillDown].title}
          onBack={handleBack}
        >
          {!chartData ? (
            <div className="flex justify-center py-8">
              <Loader2 className="w-5 h-5 text-primary animate-spin" />
            </div>
          ) : (() => {
            const ChartComp = CHART_COMPONENTS[drillDown].Component
            return <ChartComp data={chartData} range={range} />
          })()}
        </ChartContainer>
      )}
    </PageLayout>
  )
}

import { useState, useEffect } from 'react'
import PageLayout from '../components/layout/PageLayout'
import LeaderboardRow from '../components/leaderboard/LeaderboardRow'
import Spotlights from '../components/leaderboard/Spotlights'
import { useLeaderboard } from '../hooks/useLeaderboard'
import { useAuth } from '../contexts/AuthContext'
import { Loader2, Crown } from 'lucide-react'
import { formatNumber } from '../utils/formatters'

export default function Leaderboard() {
  const { user } = useAuth()
  const { getWeeklyBoard, getAllTimeBoard, getSpotlights, getLastWeekChampion } = useLeaderboard()
  const [tab, setTab] = useState('weekly')
  const [entries, setEntries] = useState([])
  const [spotlights, setSpotlights] = useState(null)
  const [champion, setChampion] = useState(null)
  const [initialLoad, setInitialLoad] = useState(true)

  useEffect(() => {
    const fetch = tab === 'weekly' ? getWeeklyBoard : getAllTimeBoard
    fetch().then(data => {
      setEntries(data)
      setInitialLoad(false)
    }).catch(() => setInitialLoad(false))

    // Load spotlights + champion only for weekly tab, once
    if (tab === 'weekly') {
      getSpotlights().then(setSpotlights).catch(() => {})
      getLastWeekChampion().then(setChampion).catch(() => {})
    }
  }, [tab])

  // XP gap calculation
  const myIndex = entries.findIndex(e => e.id === user?.id)
  const xpField = tab === 'weekly' ? 'weeklyXP' : 'total_xp'
  let gapText = null
  if (myIndex >= 0 && entries.length > 1) {
    const myXP = entries[myIndex][xpField] ?? 0
    if (myIndex === 0 && entries[1]) {
      const gap = myXP - (entries[1][xpField] ?? 0)
      gapText = `Leading by ${formatNumber(gap)} XP over ${entries[1].display_name || entries[1].username}`
    } else if (myIndex > 0) {
      const gap = (entries[0][xpField] ?? 0) - myXP
      gapText = `${formatNumber(gap)} XP behind ${entries[0].display_name || entries[0].username}`
    }
  }

  return (
    <PageLayout title="Leaderboard">
      {/* Last week's champion */}
      {tab === 'weekly' && champion && (
        <div className="flex items-center gap-2 bg-accent/10 rounded-xl px-4 py-2.5 mb-3">
          <Crown className="w-4 h-4 text-accent" />
          <span className="text-xs text-text-muted">Last week's #1:</span>
          <span className="text-sm font-semibold text-text">
            {champion.display_name || champion.username}
          </span>
          <span className="text-xs text-text-muted ml-auto">{formatNumber(champion.last_week_xp)} XP</span>
        </div>
      )}

      {/* Tab toggle */}
      <div className="flex bg-surface rounded-xl p-1 mb-4">
        {['weekly', 'alltime'].map(t => (
          <button
            key={t}
            onClick={() => { setTab(t); setEntries([]); setInitialLoad(true) }}
            className={`flex-1 py-2 rounded-lg text-sm font-medium transition-colors ${
              tab === t ? 'bg-primary text-white' : 'text-text-muted'
            }`}
          >
            {t === 'weekly' ? 'This Week' : 'All Time'}
          </button>
        ))}
      </div>

      {initialLoad && (
        <div className="flex justify-center py-12">
          <Loader2 className="w-6 h-6 text-primary animate-spin" />
        </div>
      )}

      {!initialLoad && entries.length === 0 && (
        <div className="flex items-center justify-center h-40 text-text-muted text-sm">
          No data yet
        </div>
      )}

      <div className="space-y-2">
        {entries.map(entry => (
          <LeaderboardRow
            key={entry.id}
            entry={entry}
            xpField={tab === 'weekly' ? 'weeklyXP' : 'total_xp'}
            isCurrentUser={entry.id === user?.id}
          />
        ))}
      </div>

      {/* XP gap line */}
      {!initialLoad && gapText && (
        <p className="text-xs text-text-muted text-center mt-3">{gapText}</p>
      )}

      {/* Spotlights — weekly tab only */}
      {tab === 'weekly' && <Spotlights spotlights={spotlights} />}
    </PageLayout>
  )
}

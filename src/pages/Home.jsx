import { useState, useEffect, useRef } from 'react'
import PageLayout from '../components/layout/PageLayout'
import Greeting from '../components/dashboard/Greeting'
import LevelBar from '../components/dashboard/LevelBar'
import StreakBlock from '../components/dashboard/StreakBlock'
import TodaysSquad from '../components/dashboard/TodaysSquad'
import NudgeBanner from '../components/dashboard/NudgeBanner'
import ChallengeCard from '../components/dashboard/ChallengeCard'
import DailyTiles from '../components/dashboard/DailyTiles'
import WeightTile from '../components/dashboard/WeightTile'
import CompletionRing from '../components/dashboard/CompletionRing'
import XPPopup from '../components/shared/XPPopup'
import { useProfile } from '../contexts/ProfileContext'

export default function Home() {
  const { profile, levelInfo, loading } = useProfile()
  const [xpPopup, setXpPopup] = useState(null)
  const [loggedCount, setLoggedCount] = useState(0)
  const prevXPRef = useRef(null)

  useEffect(() => {
    if (!profile) return
    if (prevXPRef.current !== null && profile.total_xp !== prevXPRef.current) {
      const delta = profile.total_xp - prevXPRef.current
      if (delta > 0) {
        setXpPopup({ amount: delta, timestamp: Date.now() })
      }
    }
    prevXPRef.current = profile.total_xp
  }, [profile?.total_xp])

  // DailyTiles reports which trackers are logged — derive count from that
  function handleLoggedChange(loggedObj) {
    setLoggedCount(Object.values(loggedObj).filter(Boolean).length)
  }

  if (loading) {
    return (
      <PageLayout>
        <div className="animate-pulse space-y-4">
          <div className="h-8 bg-surface rounded w-2/3" />
          <div className="h-20 bg-surface rounded-2xl" />
          <div className="h-32 bg-surface rounded-2xl" />
        </div>
      </PageLayout>
    )
  }

  if (!profile) {
    return (
      <PageLayout>
        <div className="flex items-center justify-center h-64 text-text-muted text-sm">
          Unable to load profile. Please try again.
        </div>
      </PageLayout>
    )
  }

  if (profile.is_held) {
    return (
      <PageLayout>
        <div className="bg-accent/10 border border-accent/30 rounded-2xl p-4 mb-4">
          <p className="text-accent font-semibold text-sm">
            Your account is on hold. Contact the admin to reactivate.
          </p>
        </div>
        <Greeting name={profile.display_name || profile.username} />
        <LevelBar levelInfo={levelInfo} />
      </PageLayout>
    )
  }

  return (
    <PageLayout>
      <Greeting name={profile?.display_name || profile?.username} />
      <LevelBar levelInfo={levelInfo} />

      {/* Streak Block */}
      <StreakBlock />

      {/* Nudge Banner */}
      <NudgeBanner />

      {/* Today's Squad */}
      <TodaysSquad />

      {/* Active Challenge */}
      <ChallengeCard />

      {/* Completion Ring — above daily tiles per spec */}
      <div className="mb-4">
        <CompletionRing logged={loggedCount} total={5} />
      </div>

      {/* Daily Tiles */}
      <DailyTiles onLoggedChange={handleLoggedChange} />

      {/* Weight Tile */}
      <div className="mb-4">
        <WeightTile />
      </div>

      {/* XP Popup */}
      <XPPopup xpInfo={xpPopup} onDone={() => setXpPopup(null)} />
    </PageLayout>
  )
}

import { useState, useEffect } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { ChevronLeft, Bell, Swords, Loader2 } from 'lucide-react'
import { supabase } from '../supabaseClient'
import { useAuth } from '../contexts/AuthContext'
import { useNudges } from '../hooks/useNudges'
import { getTodayIST } from '../utils/dateUtils'
import { formatNumber } from '../utils/formatters'
import Avatar from '../components/shared/Avatar'
import FlameIcon from '../components/shared/FlameIcon'
import LevelBar from '../components/dashboard/LevelBar'
import BadgeShowcase from '../components/profile/BadgeShowcase'
import StatsGrid from '../components/profile/StatsGrid'
import { getLevelInfo } from '../utils/levelUtils'

export default function UserProfile() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { user } = useAuth()
  const { sendNudge } = useNudges()
  const [profile, setProfile] = useState(null)
  const [loading, setLoading] = useState(true)
  const [nudging, setNudging] = useState(false)

  // Redirect to own profile
  useEffect(() => {
    if (id === user?.id) {
      navigate('/profile', { replace: true })
    }
  }, [id, user?.id])

  useEffect(() => {
    if (!id || id === user?.id) return
    fetchProfile()
  }, [id])

  async function fetchProfile() {
    setLoading(true)
    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', id)
      .single()
    if (error || !data) {
      navigate('/', { replace: true })
      return
    }
    setProfile(data)
    setLoading(false)
  }

  async function handleNudge() {
    setNudging(true)
    try {
      await sendNudge(id)
    } catch (err) {
      console.error('Nudge failed:', err)
    } finally {
      setNudging(false)
    }
  }

  function handleChallenge() {
    navigate('/create-challenge', { state: { opponentId: id } })
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-bg pb-20">
        <header className="sticky top-0 z-40 bg-bg/80 backdrop-blur-sm border-b border-surface-light safe-top">
          <div className="max-w-lg mx-auto px-4 h-14 flex items-center gap-3">
            <button onClick={() => navigate(-1)} className="text-text-muted">
              <ChevronLeft className="w-6 h-6" />
            </button>
            <h1 className="text-lg font-bold text-text">Profile</h1>
          </div>
        </header>
        <div className="max-w-lg mx-auto px-4 py-4">
          <div className="animate-pulse space-y-4">
            <div className="h-24 bg-surface rounded-2xl" />
            <div className="h-32 bg-surface rounded-2xl" />
          </div>
        </div>
      </div>
    )
  }

  if (!profile) return null

  const today = getTodayIST()
  const loggedToday = profile.streak_last_logged_date === today
  const needsNudge = !profile.is_held && !loggedToday && profile.rest_days_remaining === 0 && profile.daily_streak > 0
  const levelInfo = getLevelInfo(profile.total_xp)

  return (
    <div className="min-h-screen bg-bg pb-20">
      <header className="sticky top-0 z-40 bg-bg/80 backdrop-blur-sm border-b border-surface-light safe-top">
        <div className="max-w-lg mx-auto px-4 h-14 flex items-center gap-3">
          <button onClick={() => navigate(-1)} className="text-text-muted">
            <ChevronLeft className="w-6 h-6" />
          </button>
          <h1 className="text-lg font-bold text-text">Profile</h1>
        </div>
      </header>

      <div className="max-w-lg mx-auto px-4 py-4">
        {/* Avatar + name */}
        <div className="flex items-center gap-4 mb-4">
          <Avatar profile={profile} size="lg" showFlame />
          <div className="flex-1">
            <h2 className="text-xl font-bold text-text">
              {profile.display_name || profile.username}
            </h2>
            <p className="text-sm text-text-muted">@{profile.username}</p>
            {needsNudge && (
              <p className="text-xs text-warning mt-1">Needs a nudge — streak at risk!</p>
            )}
          </div>
        </div>

        {/* Level bar */}
        {levelInfo && <LevelBar levelInfo={levelInfo} />}

        {/* Quick stats */}
        <div className="grid grid-cols-3 gap-3 mb-4">
          <div className="bg-surface rounded-xl p-3 text-center">
            <div className="flex items-center justify-center gap-1">
              <p className="text-lg font-bold text-text">{profile.daily_streak}</p>
              <FlameIcon streak={profile.daily_streak} size="sm" />
            </div>
            <p className="text-xs text-text-muted">Day Streak</p>
          </div>
          <div className="bg-surface rounded-xl p-3 text-center">
            <p className="text-lg font-bold text-text">{formatNumber(profile.total_xp)}</p>
            <p className="text-xs text-text-muted">Total XP</p>
          </div>
          <div className="bg-surface rounded-xl p-3 text-center">
            <p className="text-lg font-bold text-text">{profile.longest_streak}</p>
            <p className="text-xs text-text-muted">Best Streak</p>
          </div>
        </div>

        {/* Badge Showcase */}
        <div className="mb-4">
          <BadgeShowcase userId={profile.id} pinnedBadgeIds={profile.pinned_badges} />
        </div>

        {/* Stats Grid */}
        <StatsGrid userId={profile.id} />

        {/* Action buttons */}
        <div className="flex gap-3">
          <button
            onClick={handleNudge}
            disabled={loggedToday || nudging || profile.is_held}
            className="flex-1 flex items-center justify-center gap-2 py-3 rounded-xl bg-surface text-text font-medium disabled:opacity-40"
          >
            {nudging ? <Loader2 className="w-4 h-4 animate-spin" /> : <Bell className="w-4 h-4" />}
            Nudge
          </button>
          <button
            onClick={handleChallenge}
            disabled={profile.is_held}
            className="flex-1 flex items-center justify-center gap-2 py-3 rounded-xl bg-primary text-white font-medium disabled:opacity-40"
          >
            <Swords className="w-4 h-4" />
            Challenge
          </button>
        </div>
      </div>
    </div>
  )
}

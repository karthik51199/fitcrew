import { useState, useEffect } from 'react'
import { supabase } from '../../supabaseClient'
import { formatNumber } from '../../utils/formatters'
import BADGES from '../../constants/badges'

const TOTAL_BADGES = BADGES.length

function getRank(sortedValues, myValue) {
  const idx = sortedValues.indexOf(myValue)
  return idx === -1 ? sortedValues.length : idx + 1
}

export default function StatsGrid({ userId }) {
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!userId) return
    setLoading(true)

    Promise.all([
      supabase.from('workouts').select('id', { count: 'exact', head: true }).eq('user_id', userId),
      supabase.from('profiles').select('id, total_xp, daily_streak, weekly_streak').eq('is_held', false),
      supabase.from('badges_earned').select('id', { count: 'exact', head: true }).eq('user_id', userId),
      supabase.from('challenge_participants').select('id, target_met').eq('user_id', userId),
    ]).then(([workoutsRes, profilesRes, badgesRes, challengesRes]) => {
      const allProfiles = profilesRes.data || []
      const targetProfile = allProfiles.find(p => p.id === userId)
      const workoutCount = workoutsRes.count || 0
      const badgeCount = badgesRes.count || 0
      const challenges = challengesRes.data || []
      const challengesJoined = challenges.length
      const challengesCompleted = challenges.filter(c => c.target_met).length

      if (!targetProfile) {
        setData({ workoutCount, badgeCount, challengesJoined, challengesCompleted, targetProfile: null })
        return
      }

      const xpValues = allProfiles.map(p => p.total_xp).sort((a, b) => b - a)
      const streakValues = allProfiles.map(p => p.daily_streak).sort((a, b) => b - a)
      const weeklyValues = allProfiles.map(p => p.weekly_streak).sort((a, b) => b - a)

      const xpRank = getRank(xpValues, targetProfile.total_xp)
      const streakRank = getRank(streakValues, targetProfile.daily_streak)
      const weeklyRank = getRank(weeklyValues, targetProfile.weekly_streak)
      const isLongestStreak = streakRank === 1

      setData({
        workoutCount, xpRank, streakRank, weeklyRank, isLongestStreak,
        badgeCount, challengesJoined, challengesCompleted, targetProfile,
      })
    }).catch(() => {}).finally(() => setLoading(false))
  }, [userId])

  if (loading || !data) {
    return (
      <div className="grid grid-cols-3 gap-2 mb-4">
        {[1, 2, 3, 4, 5, 6].map(i => (
          <div key={i} className="bg-surface rounded-xl p-3 h-[72px] animate-pulse" />
        ))}
      </div>
    )
  }

  const tp = data.targetProfile

  const stats = [
    {
      label: 'Workouts',
      value: formatNumber(data.workoutCount),
    },
    {
      label: 'Day Streak',
      value: `${tp?.daily_streak || 0}d`,
      context: data.isLongestStreak ? 'Longest active' : data.streakRank ? `#${data.streakRank} in group` : '',
    },
    {
      label: 'Weekly Streak',
      value: `${tp?.weekly_streak || 0}w`,
      context: data.weeklyRank ? `#${data.weeklyRank} in group` : '',
    },
    {
      label: 'Badges',
      value: `${data.badgeCount}/${TOTAL_BADGES}`,
      context: TOTAL_BADGES > 0 ? `${Math.round((data.badgeCount / TOTAL_BADGES) * 100)}%` : '',
    },
    {
      label: 'Challenges',
      value: `${data.challengesCompleted}/${data.challengesJoined}`,
      context: data.challengesJoined > 0
        ? `${Math.round((data.challengesCompleted / data.challengesJoined) * 100)}%`
        : '',
    },
    {
      label: 'Total XP',
      value: formatNumber(tp?.total_xp || 0),
      context: data.xpRank ? `#${data.xpRank} all-time` : '',
    },
  ]

  return (
    <div className="grid grid-cols-3 gap-2 mb-4">
      {stats.map(({ label, value, context }) => (
        <div key={label} className="bg-surface rounded-xl p-3 text-center">
          <p className="text-lg font-bold text-text">{value}</p>
          <p className="text-xs text-text-muted">{label}</p>
          {context && <p className="text-[10px] text-primary mt-0.5">{context}</p>}
        </div>
      ))}
    </div>
  )
}

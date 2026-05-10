import { useState, useCallback } from 'react'
import { supabase } from '../supabaseClient'
import { useAuth } from '../contexts/AuthContext'
import BADGES from '../constants/badges'

export function useBadges() {
  const { user } = useAuth()
  const [loading, setLoading] = useState(false)

  // Get all earned badges for a user
  const getEarnedBadges = useCallback(async (userId) => {
    const targetId = userId || user?.id
    if (!targetId) return []

    const { data, error } = await supabase
      .from('badges_earned')
      .select('*')
      .eq('user_id', targetId)
      .order('earned_at', { ascending: false })
    if (error) throw error
    return data || []
  }, [user?.id])

  // Get badge progress for display (client-side computation)
  const getBadgeProgress = useCallback(async () => {
    if (!user) return []
    setLoading(true)
    try {
      const earned = await getEarnedBadges(user.id)
      const earnedIds = new Set(earned.map(b => b.badge_id))

      // Fetch counts for progress across all badge categories
      const [workouts, workoutTypes, waterGoals, sleepGoals, reactions, nudges, moodLogs, challenges, profile] = await Promise.all([
        supabase.from('workouts').select('id', { count: 'exact', head: true }).eq('user_id', user.id),
        supabase.from('workouts').select('type').eq('user_id', user.id),
        supabase.from('water_logs').select('id', { count: 'exact', head: true }).eq('user_id', user.id).eq('goal_reached', true),
        supabase.from('sleep_logs').select('id', { count: 'exact', head: true }).eq('user_id', user.id),
        supabase.from('reactions').select('id', { count: 'exact', head: true }).eq('user_id', user.id),
        supabase.from('nudges').select('id', { count: 'exact', head: true }).eq('from_user_id', user.id),
        supabase.from('mood_logs').select('id', { count: 'exact', head: true }).eq('user_id', user.id),
        supabase.from('challenge_participants').select('id, challenges!inner(status)', { count: 'exact', head: true }).eq('user_id', user.id).eq('challenges.status', 'completed'),
        supabase.from('profiles').select('total_xp').eq('id', user.id).single(),
      ])

      const uniqueTypes = new Set((workoutTypes.data || []).map(w => w.type))

      return BADGES.map(badge => {
        const isEarned = earnedIds.has(badge.id)
        const earnedData = earned.find(e => e.badge_id === badge.id)
        let progress = 0

        if (!isEarned && badge.target) {
          switch (badge.id) {
            case 'fifty_strong': case '200_club': case '500_club':
              progress = (workouts.count || 0) / badge.target; break
            case 'variety_pack': case 'all_rounder':
              progress = uniqueTypes.size / badge.target; break
            case 'hydration_hero':
              progress = (waterGoals.count || 0) / badge.target; break
            case 'sleep_scientist':
              progress = (sleepGoals.count || 0) / badge.target; break
            case 'cheerleader':
              progress = (reactions.count || 0) / badge.target; break
            case 'motivator':
              progress = (nudges.count || 0) / badge.target; break
            case 'check_in':
              progress = (moodLogs.count || 0) / badge.target; break
            case 'challenge_finisher':
              progress = (challenges.count || 0) / badge.target; break
            case 'xp_hoarder':
              progress = (profile.data?.total_xp || 0) / badge.target; break
            case 'early_bird': case 'night_and_day':
              progress = 0; break // requires time-of-day check, leave at 0
            default:
              if (badge.category === 'workout') progress = (workouts.count || 0) / (badge.target || 1)
              else if (badge.category === 'water') progress = (waterGoals.count || 0) / (badge.target || 1)
              else if (badge.category === 'sleep') progress = (sleepGoals.count || 0) / (badge.target || 1)
          }
        }

        return {
          ...badge,
          earned: isEarned,
          earned_at: earnedData?.earned_at || null,
          progress: isEarned ? 1 : Math.min(progress, 0.99),
        }
      })
    } finally {
      setLoading(false)
    }
  }, [user?.id, getEarnedBadges])

  return { getEarnedBadges, getBadgeProgress, loading }
}

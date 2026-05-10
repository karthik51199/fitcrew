import { useState, useCallback, useRef } from 'react'
import { supabase } from '../supabaseClient'
import { useAuth } from '../contexts/AuthContext'
import { useProfile } from '../contexts/ProfileContext'
import { useXP } from './useXP'
import { calcWaterXP } from '../utils/xpCalculator'
import { getTodayIST } from '../utils/dateUtils'
import { updateChallengeProgress } from '../utils/challengeProgress'

export function useWater() {
  const { user } = useAuth()
  const { profile } = useProfile()
  const { awardDeltaXP, checkCompletionBonus } = useXP()
  const [loading, setLoading] = useState(false)
  const submittingRef = useRef(false)

  // Get today's water log
  const getTodaysWater = useCallback(async () => {
    if (!user) return null
    const today = getTodayIST()
    const { data, error } = await supabase
      .from('water_logs')
      .select('*')
      .eq('user_id', user.id)
      .eq('logged_date', today)
      .single()
    if (error && error.code !== 'PGRST116') throw error
    return data // null if no log today
  }, [user?.id])

  // Update water count (UPSERT — one row per day)
  const updateWater = useCallback(async (bottles) => {
    if (!user || !profile) return null
    if (submittingRef.current) return null
    submittingRef.current = true
    setLoading(true)
    try {
      const today = getTodayIST()
      const goal = profile.water_goal
      const goalReached = bottles >= goal
      const newXP = calcWaterXP(bottles, goal)

      // Check existing for delta
      const { data: existing } = await supabase
        .from('water_logs')
        .select('id, xp_earned')
        .eq('user_id', user.id)
        .eq('logged_date', today)
        .single()

      const oldXP = existing?.xp_earned || 0

      const { data, error } = await supabase
        .from('water_logs')
        .upsert({
          user_id: user.id,
          bottles,
          goal,
          goal_reached: goalReached,
          xp_earned: newXP,
          logged_date: today,
          updated_at: new Date().toISOString(),
        }, { onConflict: 'user_id,logged_date' })
        .select()
        .single()

      if (error) throw error

      await awardDeltaXP(oldXP, newXP, 'water', data.id, `${bottles}/${goal} bottles`)
      await updateChallengeProgress(user.id, 'water_goals').catch(() => {})
      await checkCompletionBonus()

      return data
    } finally {
      submittingRef.current = false
      setLoading(false)
    }
  }, [user?.id, profile?.water_goal, awardDeltaXP, checkCompletionBonus])

  return { updateWater, getTodaysWater, loading }
}

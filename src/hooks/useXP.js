import { useState, useCallback } from 'react'
import { supabase } from '../supabaseClient'
import { useAuth } from '../contexts/AuthContext'
import { useProfile } from '../contexts/ProfileContext'
import { MEAL_XP, COMPLETION_XP } from '../constants/xp'
import { getTodayIST } from '../utils/dateUtils'

export function useXP() {
  const { user } = useAuth()
  const { refreshProfile } = useProfile()
  const [lastXPAwarded, setLastXPAwarded] = useState(null)

  // Award XP via the public.award_xp() RPC
  const awardXP = useCallback(async (amount, source, sourceId = null, description = null) => {
    if (amount === 0) return // no-op for zero delta

    const { error } = await supabase.rpc('award_xp', {
      p_amount: amount,
      p_source: source,
      p_source_id: sourceId,
      p_description: description,
    })

    if (error) {
      console.error('award_xp error:', error)
      throw error
    }

    setLastXPAwarded({ amount, source, timestamp: Date.now() })
    await refreshProfile()
  }, [refreshProfile])

  // Award delta XP for upsertable trackers (meals, water, mood, sleep, weight)
  // oldXP = previous xp_earned on the row (0 if first log of the day)
  // newXP = XP for the updated state
  const awardDeltaXP = useCallback(async (oldXP, newXP, source, sourceId = null, description = null) => {
    const delta = newXP - oldXP
    if (delta === 0) return
    await awardXP(delta, source, sourceId, description)
  }, [awardXP])

  // Check and award 4-meal bonus (all 4 meals logged today)
  const checkMealBonus = useCallback(async () => {
    if (!user) return
    const today = getTodayIST()

    // Check if all 4 meals are logged today
    const { data: meals, error } = await supabase
      .from('meals')
      .select('meal_type')
      .eq('user_id', user.id)
      .eq('logged_date', today)

    if (error || !meals) return

    const types = new Set(meals.map(m => m.meal_type))
    if (types.size < 4) return // not all 4 logged yet

    // Dedup: check if bonus already awarded today
    const [y, m, d] = today.split('-').map(Number)
    const tomorrowDate = new Date(y, m - 1, d + 1)
    const tomorrow = `${tomorrowDate.getFullYear()}-${String(tomorrowDate.getMonth() + 1).padStart(2, '0')}-${String(tomorrowDate.getDate()).padStart(2, '0')}`
    const { data: existing } = await supabase
      .from('xp_transactions')
      .select('id')
      .eq('user_id', user.id)
      .eq('source', 'meal')
      .eq('description', '4-meal bonus')
      .gte('created_at', `${today}T00:00:00+05:30`)
      .lt('created_at', `${tomorrow}T00:00:00+05:30`)
      .limit(1)

    if (existing && existing.length > 0) return // already awarded

    await awardXP(MEAL_XP.all_four_bonus, 'meal', null, '4-meal bonus')
  }, [user?.id, awardXP])

  // Check and award completion bonus (5/5 trackers logged today)
  const checkCompletionBonus = useCallback(async () => {
    if (!user) return
    const today = getTodayIST()

    // Check each tracker type for today
    const checks = await Promise.all([
      supabase.from('workouts').select('id').eq('user_id', user.id).eq('logged_date', today).limit(1),
      supabase.from('meals').select('id').eq('user_id', user.id).eq('logged_date', today).limit(1),
      supabase.from('water_logs').select('id').eq('user_id', user.id).eq('logged_date', today).limit(1),
      supabase.from('mood_logs').select('id').eq('user_id', user.id).eq('logged_date', today).limit(1),
      supabase.from('sleep_logs').select('id').eq('user_id', user.id).eq('logged_date', today).limit(1),
    ])

    const allLogged = checks.every(({ data }) => data && data.length > 0)
    if (!allLogged) return

    // award_xp() RPC handles dedup via SELECT EXISTS + partial unique index
    await awardXP(COMPLETION_XP.all_five, 'completion_bonus', null, 'All 5 trackers logged')
  }, [user?.id, awardXP])

  return {
    awardXP,
    awardDeltaXP,
    checkMealBonus,
    checkCompletionBonus,
    lastXPAwarded,
    clearLastXP: () => setLastXPAwarded(null),
  }
}

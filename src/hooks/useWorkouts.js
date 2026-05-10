import { useState, useCallback, useRef } from 'react'
import { supabase } from '../supabaseClient'
import { useAuth } from '../contexts/AuthContext'
import { useProfile } from '../contexts/ProfileContext'
import { useXP } from './useXP'
import { calcWorkoutXP } from '../utils/xpCalculator'
import { getTodayIST } from '../utils/dateUtils'
import { updateChallengeProgress } from '../utils/challengeProgress'

export function useWorkouts() {
  const { user } = useAuth()
  const { refreshProfile } = useProfile()
  const { awardXP, checkCompletionBonus } = useXP()
  const [loading, setLoading] = useState(false)
  const submittingRef = useRef(false)

  // Get today's workouts
  const getTodaysWorkouts = useCallback(async () => {
    if (!user) return []
    const today = getTodayIST()
    const { data, error } = await supabase
      .from('workouts')
      .select('*')
      .eq('user_id', user.id)
      .eq('logged_date', today)
      .order('created_at', { ascending: false })
    if (error) throw error
    return data || []
  }, [user?.id])

  // Log a new workout (INSERT-only, no upsert)
  const logWorkout = useCallback(async ({ type, custom_label, duration_minutes, intensity, distance, distance_unit, notes }) => {
    if (!user) return
    if (submittingRef.current) return
    submittingRef.current = true
    setLoading(true)
    try {
      const today = getTodayIST()
      const xp = calcWorkoutXP({ duration_minutes, intensity })

      const { data, error } = await supabase
        .from('workouts')
        .insert({
          user_id: user.id,
          type,
          custom_label: type === 'other' ? custom_label : null,
          duration_minutes,
          intensity,
          distance: distance || null,
          distance_unit: distance ? distance_unit : null,
          notes: notes || null,
          xp_earned: xp,
          logged_date: today,
        })
        .select()
        .single()

      if (error) throw error

      // Award XP (workouts are INSERT-only, always full XP)
      await awardXP(xp, 'workout', data.id, `${type} ${duration_minutes}min`)
      await checkCompletionBonus()

      // Update challenge progress
      await updateChallengeProgress(user.id, 'workouts').catch(() => {})

      // Post to feed (workout_id enables server-side cleanup on delete)
      await supabase.from('feed_items').insert({
        user_id: user.id,
        type: 'workout',
        data: { workout_id: data.id, type, duration_minutes, intensity, xp, distance: distance || null },
      })

      return data
    } finally {
      submittingRef.current = false
      setLoading(false)
    }
  }, [user?.id, awardXP, checkCompletionBonus])

  const deleteWorkout = useCallback(async (workoutId) => {
    if (!user) return
    const { error } = await supabase.rpc('delete_own_workout', { p_workout_id: workoutId })
    if (error) throw error
    await refreshProfile()
  }, [user?.id, refreshProfile])

  return { logWorkout, getTodaysWorkouts, deleteWorkout, loading }
}

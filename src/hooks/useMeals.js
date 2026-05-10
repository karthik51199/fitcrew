import { useState, useCallback, useRef } from 'react'
import { supabase } from '../supabaseClient'
import { useAuth } from '../contexts/AuthContext'
import { useXP } from './useXP'
import { calcMealXP } from '../utils/xpCalculator'
import { getTodayIST } from '../utils/dateUtils'
import { updateChallengeProgress } from '../utils/challengeProgress'

export function useMeals() {
  const { user } = useAuth()
  const { awardDeltaXP, checkMealBonus, checkCompletionBonus } = useXP()
  const [loading, setLoading] = useState(false)
  const submittingRef = useRef(new Set())

  // Get today's meals
  const getTodaysMeals = useCallback(async () => {
    if (!user) return []
    const today = getTodayIST()
    const { data, error } = await supabase
      .from('meals')
      .select('*')
      .eq('user_id', user.id)
      .eq('logged_date', today)
    if (error) throw error
    return data || []
  }, [user?.id])

  // Log or update a meal (UPSERT — one per meal_type per day)
  const logMeal = useCallback(async ({ meal_type, is_clean, description }) => {
    if (!user) return
    if (submittingRef.current.has(meal_type)) return
    submittingRef.current.add(meal_type)
    setLoading(true)
    try {
      const today = getTodayIST()
      const newXP = calcMealXP(is_clean)

      // Check if existing row (for delta calculation)
      const { data: existing } = await supabase
        .from('meals')
        .select('id, xp_earned')
        .eq('user_id', user.id)
        .eq('meal_type', meal_type)
        .eq('logged_date', today)
        .single()

      const oldXP = existing?.xp_earned || 0

      const { data, error } = await supabase
        .from('meals')
        .upsert({
          user_id: user.id,
          meal_type,
          is_clean,
          description: description || null,
          logged_date: today,
          xp_earned: newXP,
          updated_at: new Date().toISOString(),
        }, { onConflict: 'user_id,meal_type,logged_date' })
        .select()
        .single()

      if (error) throw error

      // Award delta XP
      await awardDeltaXP(oldXP, newXP, 'meal', data.id, `${meal_type} ${is_clean ? 'clean' : 'junk'}`)

      // Update challenge progress
      await updateChallengeProgress(user.id, 'clean_meals').catch(() => {})

      // Check 4-meal bonus
      await checkMealBonus()
      await checkCompletionBonus()

      return data
    } finally {
      submittingRef.current.delete(meal_type)
      setLoading(submittingRef.current.size > 0)
    }
  }, [user?.id, awardDeltaXP, checkMealBonus, checkCompletionBonus])

  // Meal favorites
  const getFavorites = useCallback(async (meal_type) => {
    if (!user) return []
    const { data, error } = await supabase
      .from('meal_favorites')
      .select('*')
      .eq('user_id', user.id)
      .eq('meal_type', meal_type)
      .order('use_count', { ascending: false })
      .limit(5)
    if (error) throw error
    return data || []
  }, [user?.id])

  const saveFavorite = useCallback(async ({ meal_type, description, is_clean }) => {
    if (!user) return
    // Check if favorite already exists
    const { data: existing } = await supabase
      .from('meal_favorites')
      .select('id, use_count')
      .eq('user_id', user.id)
      .eq('meal_type', meal_type)
      .eq('description', description)
      .single()

    if (existing) {
      await supabase
        .from('meal_favorites')
        .update({ use_count: existing.use_count + 1, is_clean })
        .eq('id', existing.id)
    } else {
      await supabase
        .from('meal_favorites')
        .insert({ user_id: user.id, meal_type, description, is_clean })
    }
  }, [user?.id])

  return { logMeal, getTodaysMeals, getFavorites, saveFavorite, loading }
}

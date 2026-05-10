import { useState, useCallback, useRef } from 'react'
import { supabase } from '../supabaseClient'
import { useAuth } from '../contexts/AuthContext'
import { useProfile } from '../contexts/ProfileContext'
import { useXP } from './useXP'
import { calcWeightXP } from '../utils/xpCalculator'
import { getTodayIST } from '../utils/dateUtils'

export function useWeight() {
  const { user } = useAuth()
  const { profile } = useProfile()
  const { awardDeltaXP } = useXP()
  const [loading, setLoading] = useState(false)
  const submittingRef = useRef(false)

  // Get today's weight log
  const getTodaysWeight = useCallback(async () => {
    if (!user) return null
    const today = getTodayIST()
    const { data, error } = await supabase
      .from('weight_logs')
      .select('*')
      .eq('user_id', user.id)
      .eq('logged_date', today)
      .single()
    if (error && error.code !== 'PGRST116') throw error
    return data
  }, [user?.id])

  // Get recent weight logs (for sparkline)
  const getRecentWeights = useCallback(async (limit = 7) => {
    if (!user) return []
    const { data, error } = await supabase
      .from('weight_logs')
      .select('weight, unit, logged_date')
      .eq('user_id', user.id)
      .order('logged_date', { ascending: false })
      .limit(limit)
    if (error) throw error
    return (data || []).reverse()
  }, [user?.id])

  // Log weight (UPSERT — one per day)
  const logWeight = useCallback(async (weight) => {
    if (!user || !profile) return null
    if (submittingRef.current) return null
    submittingRef.current = true
    setLoading(true)
    try {
      const today = getTodayIST()
      const unit = profile.weight_unit
      const newXP = calcWeightXP()

      // Check existing for delta
      const { data: existing } = await supabase
        .from('weight_logs')
        .select('id, xp_earned')
        .eq('user_id', user.id)
        .eq('logged_date', today)
        .single()

      const oldXP = existing?.xp_earned || 0

      const { data, error } = await supabase
        .from('weight_logs')
        .upsert({
          user_id: user.id,
          weight,
          unit,
          xp_earned: newXP,
          logged_date: today,
        }, { onConflict: 'user_id,logged_date' })
        .select()
        .single()

      if (error) throw error

      await awardDeltaXP(oldXP, newXP, 'weight', data.id, `${weight} ${unit}`)

      return data
    } finally {
      submittingRef.current = false
      setLoading(false)
    }
  }, [user?.id, profile?.weight_unit, awardDeltaXP])

  return { logWeight, getTodaysWeight, getRecentWeights, loading }
}

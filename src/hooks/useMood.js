import { useState, useCallback, useRef } from 'react'
import { supabase } from '../supabaseClient'
import { useAuth } from '../contexts/AuthContext'
import { useXP } from './useXP'
import { calcMoodXP } from '../utils/xpCalculator'
import { getTodayIST } from '../utils/dateUtils'

export function useMood() {
  const { user } = useAuth()
  const { awardDeltaXP, checkCompletionBonus } = useXP()
  const [loading, setLoading] = useState(false)
  const submittingRef = useRef(false)

  // Get today's mood log
  const getTodaysMood = useCallback(async () => {
    if (!user) return null
    const today = getTodayIST()
    const { data, error } = await supabase
      .from('mood_logs')
      .select('*')
      .eq('user_id', user.id)
      .eq('logged_date', today)
      .single()
    if (error && error.code !== 'PGRST116') throw error
    return data
  }, [user?.id])

  // Log mood (UPSERT — one per day)
  const logMood = useCallback(async (mood, journal = null) => {
    if (!user) return
    if (submittingRef.current) return
    submittingRef.current = true
    setLoading(true)
    try {
      const today = getTodayIST()
      const hasJournal = journal && journal.trim().length > 0
      const newXP = calcMoodXP(hasJournal)

      // Check existing for delta
      const { data: existing } = await supabase
        .from('mood_logs')
        .select('id, xp_earned')
        .eq('user_id', user.id)
        .eq('logged_date', today)
        .single()

      const oldXP = existing?.xp_earned || 0

      const { data, error } = await supabase
        .from('mood_logs')
        .upsert({
          user_id: user.id,
          mood,
          journal: journal || null,
          xp_earned: newXP,
          logged_date: today,
        }, { onConflict: 'user_id,logged_date' })
        .select()
        .single()

      if (error) throw error

      await awardDeltaXP(oldXP, newXP, 'mood', data.id, `mood ${mood}/5`)
      await checkCompletionBonus()

      return data
    } finally {
      submittingRef.current = false
      setLoading(false)
    }
  }, [user?.id, awardDeltaXP, checkCompletionBonus])

  return { logMood, getTodaysMood, loading }
}

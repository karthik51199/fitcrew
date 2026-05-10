import { useState, useCallback, useRef } from 'react'
import { supabase } from '../supabaseClient'
import { useAuth } from '../contexts/AuthContext'
import { useProfile } from '../contexts/ProfileContext'
import { useXP } from './useXP'
import { calcSleepXP } from '../utils/xpCalculator'
import { getTodayIST } from '../utils/dateUtils'
import { updateChallengeProgress } from '../utils/challengeProgress'

export function useSleep() {
  const { user } = useAuth()
  const { profile } = useProfile()
  const { awardDeltaXP, checkCompletionBonus } = useXP()
  const [loading, setLoading] = useState(false)
  const submittingRef = useRef(false)

  // Get today's sleep log
  const getTodaysSleep = useCallback(async () => {
    if (!user) return null
    const today = getTodayIST()
    const { data, error } = await supabase
      .from('sleep_logs')
      .select('*')
      .eq('user_id', user.id)
      .eq('logged_date', today)
      .single()
    if (error && error.code !== 'PGRST116') throw error
    return data
  }, [user?.id])

  // Log sleep (UPSERT — one per day)
  // bedtimeHour/bedtimeMin and wakeHour/wakeMin are in IST
  const logSleep = useCallback(async ({ bedtimeHour, bedtimeMin, wakeHour, wakeMin, quality }) => {
    if (!user || !profile) return null
    if (submittingRef.current) return null
    submittingRef.current = true
    setLoading(true)
    try {
      const today = getTodayIST()

      // Build full timestamps with overnight handling
      const todayDate = new Date(`${today}T00:00:00+05:30`)
      let bedtime, wakeTime

      if (bedtimeHour > wakeHour || (bedtimeHour === wakeHour && bedtimeMin > wakeMin)) {
        // Overnight: bedtime is yesterday, wake is today
        // Use IST date arithmetic (not toISOString which is UTC)
        const todayParts = today.split('-').map(Number) // [YYYY, MM, DD]
        const yDate = new Date(todayParts[0], todayParts[1] - 1, todayParts[2] - 1)
        const yStr = `${yDate.getFullYear()}-${String(yDate.getMonth() + 1).padStart(2, '0')}-${String(yDate.getDate()).padStart(2, '0')}`
        bedtime = new Date(`${yStr}T${String(bedtimeHour).padStart(2, '0')}:${String(bedtimeMin).padStart(2, '0')}:00+05:30`)
        wakeTime = new Date(`${today}T${String(wakeHour).padStart(2, '0')}:${String(wakeMin).padStart(2, '0')}:00+05:30`)
      } else {
        // Same day (nap or late morning)
        bedtime = new Date(`${today}T${String(bedtimeHour).padStart(2, '0')}:${String(bedtimeMin).padStart(2, '0')}:00+05:30`)
        wakeTime = new Date(`${today}T${String(wakeHour).padStart(2, '0')}:${String(wakeMin).padStart(2, '0')}:00+05:30`)
      }

      const durationHours = Math.round(((wakeTime - bedtime) / (1000 * 60 * 60)) * 10) / 10
      const metGoal = durationHours >= profile.sleep_goal
      const newXP = calcSleepXP(metGoal)

      // Check existing for delta
      const { data: existing } = await supabase
        .from('sleep_logs')
        .select('id, xp_earned')
        .eq('user_id', user.id)
        .eq('logged_date', today)
        .single()

      const oldXP = existing?.xp_earned || 0

      const { data, error } = await supabase
        .from('sleep_logs')
        .upsert({
          user_id: user.id,
          bedtime: bedtime.toISOString(),
          wake_time: wakeTime.toISOString(),
          duration_hours: durationHours,
          quality,
          met_goal: metGoal,
          xp_earned: newXP,
          logged_date: today,
        }, { onConflict: 'user_id,logged_date' })
        .select()
        .single()

      if (error) throw error

      await awardDeltaXP(oldXP, newXP, 'sleep', data.id, `${durationHours}h quality ${quality}/5`)
      await updateChallengeProgress(user.id, 'sleep_hours').catch(() => {})
      await checkCompletionBonus()

      return data
    } finally {
      submittingRef.current = false
      setLoading(false)
    }
  }, [user?.id, profile?.sleep_goal, awardDeltaXP, checkCompletionBonus])

  return { logSleep, getTodaysSleep, loading }
}

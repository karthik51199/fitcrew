import { useCallback } from 'react'
import { supabase } from '../supabaseClient'
import { useAuth } from '../contexts/AuthContext'
import { getTodayIST } from '../utils/dateUtils'

const NUDGE_MESSAGES = [
  'Get moving!',
  'Your streak is waiting!',
  'Your turn!',
  'The leaderboard misses you!',
  'Rest day or forgot?',
]

export function useNudges() {
  const { user } = useAuth()

  // Send a nudge to a user
  const sendNudge = useCallback(async (toUserId) => {
    if (!user) return
    const today = getTodayIST()
    const message = NUDGE_MESSAGES[Math.floor(Math.random() * NUDGE_MESSAGES.length)]

    const { error } = await supabase
      .from('nudges')
      .insert({
        from_user_id: user.id,
        to_user_id: toUserId,
        message,
        nudge_date: today,
      })

    if (error) {
      if (error.code === '23505') return // unique constraint — already nudged today
      throw error
    }
  }, [user?.id])

  // Get unseen nudges for current user
  const getUnseenNudges = useCallback(async () => {
    if (!user) return []
    const { data, error } = await supabase
      .from('nudges')
      .select('*, profiles:from_user_id(username, display_name, avatar_url)')
      .eq('to_user_id', user.id)
      .eq('seen', false)
      .order('created_at', { ascending: false })
    if (error) throw error
    return data || []
  }, [user?.id])

  // Dismiss a nudge
  const dismissNudge = useCallback(async (nudgeId) => {
    await supabase
      .from('nudges')
      .update({ seen: true })
      .eq('id', nudgeId)
  }, [])

  return { sendNudge, getUnseenNudges, dismissNudge }
}

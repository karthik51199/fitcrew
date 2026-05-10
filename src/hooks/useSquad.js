import { useState, useCallback } from 'react'
import { supabase } from '../supabaseClient'
import { getTodayIST } from '../utils/dateUtils'

export function useSquad() {
  const [loading, setLoading] = useState(false)

  // Fetch all active (non-held) members with today's logged status
  const getSquad = useCallback(async () => {
    setLoading(true)
    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('id, username, display_name, avatar_url, daily_streak, streak_last_logged_date, is_held')
        .eq('is_held', false)
        .order('username')
      if (error) throw error

      const today = getTodayIST()
      return (data || []).map(member => ({
        ...member,
        loggedToday: member.streak_last_logged_date === today,
      }))
    } finally {
      setLoading(false)
    }
  }, [])

  return { getSquad, loading }
}

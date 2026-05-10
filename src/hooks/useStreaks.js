import { useState, useCallback } from 'react'
import { supabase } from '../supabaseClient'
import { useAuth } from '../contexts/AuthContext'
import { useProfile } from '../contexts/ProfileContext'

export function useStreaks() {
  const { user } = useAuth()
  const { refreshProfile } = useProfile()
  const [loading, setLoading] = useState(false)

  // Run catch-up processing on app open
  const processCatchup = useCallback(async () => {
    if (!user) return null
    setLoading(true)
    try {
      const { data, error } = await supabase.rpc('process_user_catchup', {
        p_user_id: user.id
      })
      if (error) throw error
      await refreshProfile()
      return data
    } finally {
      setLoading(false)
    }
  }, [user?.id, refreshProfile])

  // Compute streak for any user (read-only, for viewing others)
  const computeStreak = useCallback(async (userId) => {
    const { data, error } = await supabase.rpc('compute_streak', {
      p_user_id: userId
    })
    if (error) throw error
    return data
  }, [])

  // Recover a broken streak (costs 100 XP)
  const recoverStreak = useCallback(async () => {
    if (!user) return null
    setLoading(true)
    try {
      const { data, error } = await supabase.rpc('recover_streak', {
        p_user_id: user.id
      })
      if (error) throw error
      await refreshProfile()
      return data
    } finally {
      setLoading(false)
    }
  }, [user?.id, refreshProfile])

  return { processCatchup, computeStreak, recoverStreak, loading }
}

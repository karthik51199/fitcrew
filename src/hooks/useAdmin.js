import { useState, useCallback } from 'react'
import { supabase } from '../supabaseClient'

export function useAdmin() {
  const [loading, setLoading] = useState(false)

  const fetchAllMembers = useCallback(async () => {
    setLoading(true)
    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .order('username')
      if (error) throw error
      return data || []
    } finally {
      setLoading(false)
    }
  }, [])

  const resetPin = useCallback(async (targetUserId, newPin) => {
    const { error } = await supabase.rpc('admin_reset_pin', {
      target_user_id: targetUserId,
      new_pin: newPin,
    })
    if (error) throw error
  }, [])

  const deleteUser = useCallback(async (targetUserId) => {
    const { error } = await supabase.rpc('admin_delete_user', {
      target_user_id: targetUserId,
    })
    if (error) throw error
  }, [])

  const toggleHold = useCallback(async (targetUserId, holdStatus) => {
    const { error } = await supabase.rpc('admin_toggle_hold', {
      target_user_id: targetUserId,
      hold_status: holdStatus,
    })
    if (error) throw error
  }, [])

  const toggleAdmin = useCallback(async (targetUserId, adminStatus) => {
    const { error } = await supabase.rpc('admin_toggle_admin', {
      target_user_id: targetUserId,
      admin_status: adminStatus,
    })
    if (error) throw error
  }, [])

  const adjustXP = useCallback(async (targetUserId, amount, reason) => {
    const { error } = await supabase.rpc('admin_adjust_xp', {
      target_user_id: targetUserId,
      p_amount: amount,
      p_reason: reason,
    })
    if (error) throw error
  }, [])

  return { fetchAllMembers, resetPin, deleteUser, toggleHold, toggleAdmin, adjustXP, loading }
}

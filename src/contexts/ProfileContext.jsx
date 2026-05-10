import { createContext, useContext, useState, useEffect, useCallback, useMemo } from 'react'
import { supabase } from '../supabaseClient'
import { useAuth } from './AuthContext'
import { getLevelInfo } from '../utils/levelUtils'

const ProfileContext = createContext(null)

export function ProfileProvider({ children }) {
  const { user } = useAuth()
  const [profile, setProfile] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  const fetchProfile = useCallback(async () => {
    if (!user) {
      setProfile(null)
      setError(null)
      setLoading(false)
      return
    }

    const { data, error: fetchErr } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', user.id)
      .single()

    if (fetchErr) {
      console.error('Error fetching profile:', fetchErr)
      setProfile(null)
      setError(fetchErr)
    } else {
      setProfile(data)
      setError(null)
    }
    setLoading(false)
  }, [user?.id])

  useEffect(() => {
    fetchProfile()
  }, [fetchProfile])

  // Subscribe to profile changes (real-time)
  useEffect(() => {
    if (!user) return

    const channel = supabase
      .channel(`profile-changes-${user.id}`)
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'profiles',
          filter: `id=eq.${user.id}`,
        },
        (payload) => {
          setProfile(payload.new)
        }
      )
      .subscribe()

    return () => {
      supabase.removeChannel(channel)
    }
  }, [user?.id])

  const updateProfile = useCallback(async (fields) => {
    const { error: rpcErr } = await supabase.rpc('update_profile', { fields })
    if (rpcErr) throw rpcErr
    await fetchProfile()
  }, [fetchProfile])

  const deleteAccount = useCallback(async () => {
    const { error: rpcErr } = await supabase.rpc('delete_own_account')
    if (rpcErr) throw rpcErr
  }, [])

  const levelInfo = useMemo(() => profile ? getLevelInfo(profile.total_xp) : null, [profile?.total_xp])

  const value = useMemo(() => ({
    profile,
    loading,
    error,
    levelInfo,
    updateProfile,
    deleteAccount,
    refreshProfile: fetchProfile,
  }), [profile, loading, error, levelInfo, updateProfile, deleteAccount, fetchProfile])

  return <ProfileContext.Provider value={value}>{children}</ProfileContext.Provider>
}

export function useProfile() {
  const context = useContext(ProfileContext)
  if (!context) throw new Error('useProfile must be used within ProfileProvider')
  return context
}

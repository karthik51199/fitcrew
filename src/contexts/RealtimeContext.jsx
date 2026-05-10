import { createContext, useContext, useEffect, useMemo, useState } from 'react'
import { supabase } from '../supabaseClient'
import { useAuth } from './AuthContext'

const RealtimeContext = createContext(null)

export function RealtimeProvider({ children }) {
  const { user } = useAuth()
  const [newFeedItem, setNewFeedItem] = useState(null)
  const [newNudge, setNewNudge] = useState(null)

  useEffect(() => {
    if (!user) return

    const channel = supabase
      .channel(`social-realtime-${user.id}`)
      // New feed items
      .on('postgres_changes', {
        event: 'INSERT',
        schema: 'public',
        table: 'feed_items',
      }, (payload) => {
        setNewFeedItem({ ...payload.new, _ts: Date.now() })
      })
      // Nudges for current user
      .on('postgres_changes', {
        event: 'INSERT',
        schema: 'public',
        table: 'nudges',
        filter: `to_user_id=eq.${user.id}`,
      }, (payload) => {
        setNewNudge({ ...payload.new, _ts: Date.now() })
      })
      .subscribe()

    return () => {
      supabase.removeChannel(channel)
    }
  }, [user?.id])

  const value = useMemo(() => ({ newFeedItem, newNudge }), [newFeedItem, newNudge])

  return (
    <RealtimeContext.Provider value={value}>
      {children}
    </RealtimeContext.Provider>
  )
}

export function useRealtime() {
  const context = useContext(RealtimeContext)
  if (!context) throw new Error('useRealtime must be used within RealtimeProvider')
  return context
}

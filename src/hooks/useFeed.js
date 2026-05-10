import { useState, useCallback, useRef } from 'react'
import { supabase } from '../supabaseClient'
import { useAuth } from '../contexts/AuthContext'

export function useFeed() {
  const { user } = useAuth()
  const [loading, setLoading] = useState(false)
  const togglingRef = useRef(false)

  // Fetch feed items with profile info
  const getFeed = useCallback(async (limit = 30) => {
    setLoading(true)
    try {
      const { data, error } = await supabase
        .from('feed_items')
        .select('*, profiles:user_id(username, display_name, avatar_url, daily_streak)')
        .order('created_at', { ascending: false })
        .limit(limit)
      if (error) throw error
      return data || []
    } finally {
      setLoading(false)
    }
  }, [])

  // Get reactions for a feed item
  const getReactions = useCallback(async (feedItemId) => {
    const { data, error } = await supabase
      .from('reactions')
      .select('type, user_id')
      .eq('feed_item_id', feedItemId)
    if (error) throw error
    return data || []
  }, [])

  // Toggle a reaction
  const toggleReaction = useCallback(async (feedItemId, reactionType) => {
    if (!user) return
    if (togglingRef.current) return
    togglingRef.current = true
    try {
      const { data: existing } = await supabase
        .from('reactions')
        .select('id')
        .eq('feed_item_id', feedItemId)
        .eq('user_id', user.id)
        .eq('type', reactionType)
        .single()

      if (existing) {
        const { error } = await supabase.from('reactions').delete().eq('id', existing.id)
        if (error) throw error
        return false
      } else {
        const { error } = await supabase.from('reactions').insert({
          feed_item_id: feedItemId,
          user_id: user.id,
          type: reactionType,
        })
        if (error) throw error
        return true
      }
    } finally {
      togglingRef.current = false
    }
  }, [user?.id])

  // Add a comment
  const addComment = useCallback(async (feedItemId, text) => {
    if (!user) return
    const { data, error } = await supabase
      .from('comments')
      .insert({
        feed_item_id: feedItemId,
        user_id: user.id,
        text,
      })
      .select('*, profiles:user_id(username, display_name, avatar_url)')
      .single()
    if (error) throw error
    return data
  }, [user?.id])

  // Get comments for a feed item
  const getComments = useCallback(async (feedItemId) => {
    const { data, error } = await supabase
      .from('comments')
      .select('*, profiles:user_id(username, display_name, avatar_url)')
      .eq('feed_item_id', feedItemId)
      .order('created_at', { ascending: true })
    if (error) throw error
    return data || []
  }, [])

  // Post a feed item
  const postFeedItem = useCallback(async (type, data) => {
    if (!user) return
    const { error } = await supabase
      .from('feed_items')
      .insert({ user_id: user.id, type, data })
    if (error) throw error
  }, [user?.id])

  return { getFeed, getReactions, toggleReaction, addComment, getComments, postFeedItem, loading }
}

import { useState, useCallback } from 'react'
import { supabase } from '../supabaseClient'
import { useAuth } from '../contexts/AuthContext'
import { getTodayIST } from '../utils/dateUtils'

export function useChallenges() {
  const { user } = useAuth()
  const [loading, setLoading] = useState(false)

  // Get all challenges with participants
  const getChallenges = useCallback(async (statusFilter = null) => {
    setLoading(true)
    try {
      let query = supabase
        .from('challenges')
        .select('*, challenge_participants(user_id, progress, target_met, xp_earned, profiles:user_id(username, display_name, avatar_url))')
        .order('created_at', { ascending: false })

      if (statusFilter) query = query.eq('status', statusFilter)

      const { data, error } = await query
      if (error) throw error
      return data || []
    } finally {
      setLoading(false)
    }
  }, [])

  // Get a single challenge with full details
  const getChallenge = useCallback(async (challengeId) => {
    const today = getTodayIST()

    // Check if challenge needs finalization
    const { data: ch } = await supabase
      .from('challenges')
      .select('status, end_date')
      .eq('id', challengeId)
      .single()

    if (ch && ch.status === 'active' && ch.end_date < today) {
      try {
        await supabase.rpc('finalize_challenge', { p_challenge_id: challengeId })
      } catch {}
    }

    // Fetch full details
    const { data, error } = await supabase
      .from('challenges')
      .select('*, challenge_participants(*, profiles:user_id(username, display_name, avatar_url, daily_streak, is_held))')
      .eq('id', challengeId)
      .single()

    if (error) throw error
    return data
  }, [])

  // Create a challenge
  const createChallenge = useCallback(async ({ title, mode, template, description, target_value, metric, xp_reward, start_date, end_date, opponent_id }) => {
    if (!user) return
    setLoading(true)
    try {
      const { data, error } = await supabase
        .from('challenges')
        .insert({
          created_by: user.id,
          title, mode, template, description, target_value, metric, xp_reward,
          start_date, end_date,
          opponent_id: mode === 'head_to_head' ? opponent_id : null,
        })
        .select()
        .single()

      if (error) throw error

      // Auto-join creator (+ opponent for head-to-head)
      const participants = [{ challenge_id: data.id, user_id: user.id }]
      if (mode === 'head_to_head' && opponent_id) {
        participants.push({ challenge_id: data.id, user_id: opponent_id })
      }
      const { error: joinErr } = await supabase
        .from('challenge_participants')
        .insert(participants)
      if (joinErr) {
        await supabase.from('challenges').delete().eq('id', data.id)
        throw new Error(
          mode === 'head_to_head'
            ? 'Could not add opponent. They may be on hold.'
            : 'Failed to join challenge'
        )
      }

      // Auto-join all active members for team challenges
      if (mode === 'team') {
        const { data: activeMembers } = await supabase
          .from('profiles')
          .select('id')
          .eq('is_held', false)
          .neq('id', user.id)
        if (activeMembers) {
          const rows = activeMembers.map(m => ({ challenge_id: data.id, user_id: m.id }))
          if (rows.length > 0) {
            await supabase.from('challenge_participants').insert(rows)
          }
        }
      }

      // Post to feed
      await supabase.from('feed_items').insert({
        user_id: user.id,
        type: 'challenge_created',
        data: { title, mode, challenge_id: data.id },
      })

      return data
    } finally {
      setLoading(false)
    }
  }, [user?.id])

  // Join a challenge
  const joinChallenge = useCallback(async (challengeId) => {
    if (!user) return
    const { error } = await supabase
      .from('challenge_participants')
      .insert({ challenge_id: challengeId, user_id: user.id })

    if (error) {
      if (error.code === '23505') return // already joined
      throw error
    }

    // Post to feed
    const { data: ch } = await supabase
      .from('challenges')
      .select('title')
      .eq('id', challengeId)
      .single()

    if (ch) {
      await supabase.from('feed_items').insert({
        user_id: user.id,
        type: 'challenge_joined',
        data: { title: ch.title, challenge_id: challengeId },
      })
    }
  }, [user?.id])

  // Cancel a challenge (admin only)
  const cancelChallenge = useCallback(async (challengeId) => {
    const { data, error } = await supabase
      .from('challenges')
      .update({ status: 'cancelled' })
      .eq('id', challengeId)
      .select()
    if (error) throw error
    if (!data || data.length === 0) throw new Error('Challenge not found or already cancelled')
  }, [])

  // Get my active challenges
  const getMyActiveChallenges = useCallback(async () => {
    if (!user) return []
    const { data, error } = await supabase
      .from('challenge_participants')
      .select('challenge_id, progress, target_met, challenges:challenge_id(title, mode, end_date, status, target_value, xp_reward)')
      .eq('user_id', user.id)

    if (error) throw error
    return (data || []).filter(cp => cp.challenges?.status === 'active')
  }, [user?.id])

  return { getChallenges, getChallenge, createChallenge, joinChallenge, cancelChallenge, getMyActiveChallenges, loading }
}

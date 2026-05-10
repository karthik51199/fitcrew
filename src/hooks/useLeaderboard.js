import { useState, useCallback } from 'react'
import { supabase } from '../supabaseClient'
import { getWeekStartIST } from '../utils/dateUtils'

export function useLeaderboard() {
  const [loading, setLoading] = useState(false)

  // Weekly leaderboard: XP earned this week
  const getWeeklyBoard = useCallback(async () => {
    setLoading(true)
    try {
      const weekStart = getWeekStartIST()

      // Get all profiles with their weekly XP
      const { data: profiles, error: pErr } = await supabase
        .from('profiles')
        .select('id, username, display_name, avatar_url, daily_streak, last_week_rank, last_week_xp, champion_tag, is_held')
        .eq('is_held', false)

      if (pErr) throw pErr

      // Get weekly XP per user (from Monday midnight IST)
      const { data: xpData, error: xErr } = await supabase
        .from('xp_transactions')
        .select('user_id, amount')
        .gte('created_at', `${weekStart}T00:00:00+05:30`)

      if (xErr) throw xErr

      // Aggregate XP per user
      const xpMap = {}
      ;(xpData || []).forEach(tx => {
        xpMap[tx.user_id] = (xpMap[tx.user_id] || 0) + tx.amount
      })

      // Build ranked list
      const ranked = (profiles || [])
        .map(p => ({
          ...p,
          weeklyXP: xpMap[p.id] || 0,
        }))
        .sort((a, b) => b.weeklyXP - a.weeklyXP)
        .map((p, i) => ({
          ...p,
          rank: i + 1,
          movement: p.last_week_rank ? p.last_week_rank - (i + 1) : null,
        }))

      return ranked
    } finally {
      setLoading(false)
    }
  }, [])

  // All-time leaderboard: total XP
  const getAllTimeBoard = useCallback(async () => {
    setLoading(true)
    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('id, username, display_name, avatar_url, total_xp, level, daily_streak, longest_streak, champion_tag, is_held')
        .eq('is_held', false)
        .order('total_xp', { ascending: false })

      if (error) throw error
      return (data || []).map((p, i) => ({ ...p, rank: i + 1 }))
    } finally {
      setLoading(false)
    }
  }, [])

  // Category spotlights
  const getSpotlights = useCallback(async () => {
    const weekStart = getWeekStartIST()

    const [workouts, streaks, weeklyXPData, meals] = await Promise.all([
      // Most workouts this week
      supabase
        .from('workouts')
        .select('user_id')
        .gte('logged_date', weekStart),
      // Current streaks
      supabase
        .from('profiles')
        .select('id, username, display_name, avatar_url, daily_streak, last_week_xp, total_xp')
        .eq('is_held', false),
      // For biggest climber
      supabase
        .from('xp_transactions')
        .select('user_id, amount')
        .gte('created_at', `${weekStart}T00:00:00+05:30`),
      // For cleanest eater
      supabase
        .from('meals')
        .select('user_id, is_clean, logged_date')
        .gte('logged_date', weekStart),
    ])

    const profileMap = {}
    ;(streaks.data || []).forEach(p => { profileMap[p.id] = p })

    // Most workouts (only non-held users)
    const workoutCounts = {}
    ;(workouts.data || []).forEach(w => {
      if (!profileMap[w.user_id]) return // skip held users
      workoutCounts[w.user_id] = (workoutCounts[w.user_id] || 0) + 1
    })
    const mostWorkoutsId = Object.entries(workoutCounts).sort((a, b) => b[1] - a[1])[0]

    // Longest streak
    const longestStreak = (streaks.data || []).sort((a, b) => b.daily_streak - a.daily_streak)[0]

    // Biggest climber (most XP gained this week vs last)
    const weekXP = {}
    ;(weeklyXPData.data || []).forEach(tx => {
      weekXP[tx.user_id] = (weekXP[tx.user_id] || 0) + tx.amount
    })

    let biggestClimber = null
    let maxClimb = -Infinity
    for (const [uid, thisWeek] of Object.entries(weekXP)) {
      const p = profileMap[uid]
      if (!p) continue
      const climb = thisWeek - (p.last_week_xp || 0)
      if (climb > maxClimb) {
        maxClimb = climb
        biggestClimber = { ...p, climb, thisWeekXP: thisWeek }
      }
    }

    // Cleanest eater: most days where ALL meals logged that day were clean
    const userDayMeals = {} // { uid: { date: { total: N, clean: N } } }
    ;(meals.data || []).forEach(m => {
      if (!userDayMeals[m.user_id]) userDayMeals[m.user_id] = {}
      if (!userDayMeals[m.user_id][m.logged_date]) userDayMeals[m.user_id][m.logged_date] = { total: 0, clean: 0 }
      userDayMeals[m.user_id][m.logged_date].total++
      if (m.is_clean) userDayMeals[m.user_id][m.logged_date].clean++
    })

    let cleanestEater = null
    let maxCleanDays = 0
    for (const [uid, days] of Object.entries(userDayMeals)) {
      const cleanDays = Object.values(days).filter(d => d.total > 0 && d.clean === d.total).length
      if (cleanDays > maxCleanDays && profileMap[uid]) {
        maxCleanDays = cleanDays
        cleanestEater = { ...profileMap[uid], cleanDays }
      }
    }

    return {
      mostWorkouts: mostWorkoutsId ? { ...profileMap[mostWorkoutsId[0]], count: mostWorkoutsId[1] } : null,
      longestStreak: longestStreak || null,
      biggestClimber,
      cleanestEater,
    }
  }, [])

  // Last week's champion — computed from xp_transactions (not denormalized last_week_rank)
  const getLastWeekChampion = useCallback(async () => {
    const weekStart = getWeekStartIST()
    // Previous week: 7 days before current Monday
    const [y, m, d] = weekStart.split('-').map(Number)
    const prevMonday = new Date(y, m - 1, d - 7)
    const prevMondayStr = `${prevMonday.getFullYear()}-${String(prevMonday.getMonth() + 1).padStart(2, '0')}-${String(prevMonday.getDate()).padStart(2, '0')}`

    const [{ data: xpData }, { data: profiles }] = await Promise.all([
      supabase
        .from('xp_transactions')
        .select('user_id, amount')
        .gte('created_at', `${prevMondayStr}T00:00:00+05:30`)
        .lt('created_at', `${weekStart}T00:00:00+05:30`),
      supabase
        .from('profiles')
        .select('id, display_name, username')
        .eq('is_held', false),
    ])

    if (!xpData || xpData.length === 0) return null

    const xpMap = {}
    xpData.forEach(tx => { xpMap[tx.user_id] = (xpMap[tx.user_id] || 0) + tx.amount })

    const profileMap = {}
    ;(profiles || []).forEach(p => { profileMap[p.id] = p })

    let champion = null
    let maxXP = 0
    for (const [uid, xp] of Object.entries(xpMap)) {
      if (xp > maxXP && profileMap[uid]) {
        maxXP = xp
        champion = { ...profileMap[uid], last_week_xp: xp }
      }
    }
    return champion
  }, [])

  return { getWeeklyBoard, getAllTimeBoard, getSpotlights, getLastWeekChampion, loading }
}

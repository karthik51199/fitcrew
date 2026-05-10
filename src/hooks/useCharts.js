import { useState, useCallback } from 'react'
import { supabase } from '../supabaseClient'
import { useAuth } from '../contexts/AuthContext'
import { getTodayIST, getWeekStartIST } from '../utils/dateUtils'

export function useCharts() {
  const { user } = useAuth()
  const [loading, setLoading] = useState(false)

  // Format a Date object as YYYY-MM-DD
  function fmtDate(d) {
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
  }

  // Compute date range boundaries (IST dates as YYYY-MM-DD)
  function getDateRange(range) {
    const today = getTodayIST()
    const [y, m, d] = today.split('-').map(Number)
    let startDate
    if (range === '1W') {
      startDate = getWeekStartIST()
    } else if (range === '1M') {
      startDate = fmtDate(new Date(y, m - 1, d - 29))
    } else {
      startDate = fmtDate(new Date(y, m - 1, d - 89))
    }
    return { startDate, endDate: today }
  }

  // IST midnight boundaries for xp_transactions (timestamptz)
  function getXPBounds(startDate, endDate) {
    const [ey, em, ed] = endDate.split('-').map(Number)
    const nextDay = fmtDate(new Date(ey, em - 1, ed + 1))
    return {
      gte: `${startDate}T00:00:00+05:30`,
      lt: `${nextDay}T00:00:00+05:30`,
    }
  }

  // Previous period for "vs last week/month" comparison
  function getPreviousRange(range) {
    const { startDate, endDate } = getDateRange(range)
    const [sy, sm, sd] = startDate.split('-').map(Number)
    const [ey, em, ed] = endDate.split('-').map(Number)
    const days = Math.round((new Date(ey, em - 1, ed) - new Date(sy, sm - 1, sd)) / (1000 * 60 * 60 * 24)) + 1
    const prevEnd = new Date(sy, sm - 1, sd - 1)
    const prevStart = new Date(sy, sm - 1, sd - days)
    return {
      startDate: `${prevStart.getFullYear()}-${String(prevStart.getMonth() + 1).padStart(2, '0')}-${String(prevStart.getDate()).padStart(2, '0')}`,
      endDate: `${prevEnd.getFullYear()}-${String(prevEnd.getMonth() + 1).padStart(2, '0')}-${String(prevEnd.getDate()).padStart(2, '0')}`,
    }
  }

  // Fetch all tracker data for a date range
  const getTrackerData = useCallback(async (range = '1W') => {
    if (!user) return null
    setLoading(true)
    try {
      const { startDate, endDate } = getDateRange(range)

      const [workouts, meals, water, weight, mood, sleep, xp] = await Promise.all([
        supabase.from('workouts').select('type, duration_minutes, intensity, xp_earned, logged_date')
          .eq('user_id', user.id).gte('logged_date', startDate).lte('logged_date', endDate)
          .order('logged_date'),
        supabase.from('meals').select('meal_type, is_clean, logged_date')
          .eq('user_id', user.id).gte('logged_date', startDate).lte('logged_date', endDate)
          .order('logged_date'),
        supabase.from('water_logs').select('bottles, goal, goal_reached, logged_date')
          .eq('user_id', user.id).gte('logged_date', startDate).lte('logged_date', endDate)
          .order('logged_date'),
        supabase.from('weight_logs').select('weight, unit, logged_date')
          .eq('user_id', user.id).gte('logged_date', startDate).lte('logged_date', endDate)
          .order('logged_date'),
        supabase.from('mood_logs').select('mood, journal, logged_date')
          .eq('user_id', user.id).gte('logged_date', startDate).lte('logged_date', endDate)
          .order('logged_date'),
        supabase.from('sleep_logs').select('duration_hours, quality, met_goal, logged_date')
          .eq('user_id', user.id).gte('logged_date', startDate).lte('logged_date', endDate)
          .order('logged_date'),
        (() => {
          const xpBounds = getXPBounds(startDate, endDate)
          return supabase.from('xp_transactions').select('amount, source, created_at')
            .eq('user_id', user.id).gte('created_at', xpBounds.gte)
            .lt('created_at', xpBounds.lt)
            .order('created_at')
        })(),
      ])

      return {
        workouts: workouts.data || [],
        meals: meals.data || [],
        water: water.data || [],
        weight: weight.data || [],
        mood: mood.data || [],
        sleep: sleep.data || [],
        xp: xp.data || [],
        startDate,
        endDate,
      }
    } finally {
      setLoading(false)
    }
  }, [user?.id])

  // Compute weekly summary: this period vs previous period
  const getWeeklySummary = useCallback(async (range = '1W') => {
    if (!user) return null
    setLoading(true)
    try {
      const current = getDateRange(range)
      const previous = getPreviousRange(range)

      // Fetch current and previous period data in parallel
      const [cWorkouts, cMeals, cWater, cWeight, cMood, cSleep, cXP,
             pWorkouts, pMeals, pWater, pWeight, pMood, pSleep, pXP] = await Promise.all([
        // Current period
        supabase.from('workouts').select('type, duration_minutes, logged_date')
          .eq('user_id', user.id).gte('logged_date', current.startDate).lte('logged_date', current.endDate),
        supabase.from('meals').select('is_clean, logged_date')
          .eq('user_id', user.id).gte('logged_date', current.startDate).lte('logged_date', current.endDate),
        supabase.from('water_logs').select('goal_reached, logged_date')
          .eq('user_id', user.id).gte('logged_date', current.startDate).lte('logged_date', current.endDate),
        supabase.from('weight_logs').select('weight, logged_date')
          .eq('user_id', user.id).gte('logged_date', current.startDate).lte('logged_date', current.endDate),
        supabase.from('mood_logs').select('mood, logged_date')
          .eq('user_id', user.id).gte('logged_date', current.startDate).lte('logged_date', current.endDate),
        supabase.from('sleep_logs').select('duration_hours, quality, logged_date')
          .eq('user_id', user.id).gte('logged_date', current.startDate).lte('logged_date', current.endDate),
        (() => {
          const b = getXPBounds(current.startDate, current.endDate)
          return supabase.from('xp_transactions').select('amount')
            .eq('user_id', user.id).gte('created_at', b.gte).lt('created_at', b.lt)
        })(),
        // Previous period
        supabase.from('workouts').select('type, duration_minutes, logged_date')
          .eq('user_id', user.id).gte('logged_date', previous.startDate).lte('logged_date', previous.endDate),
        supabase.from('meals').select('is_clean, logged_date')
          .eq('user_id', user.id).gte('logged_date', previous.startDate).lte('logged_date', previous.endDate),
        supabase.from('water_logs').select('goal_reached, logged_date')
          .eq('user_id', user.id).gte('logged_date', previous.startDate).lte('logged_date', previous.endDate),
        supabase.from('weight_logs').select('weight, logged_date')
          .eq('user_id', user.id).gte('logged_date', previous.startDate).lte('logged_date', previous.endDate),
        supabase.from('mood_logs').select('mood, logged_date')
          .eq('user_id', user.id).gte('logged_date', previous.startDate).lte('logged_date', previous.endDate),
        supabase.from('sleep_logs').select('duration_hours, logged_date')
          .eq('user_id', user.id).gte('logged_date', previous.startDate).lte('logged_date', previous.endDate),
        (() => {
          const b = getXPBounds(previous.startDate, previous.endDate)
          return supabase.from('xp_transactions').select('amount')
            .eq('user_id', user.id).gte('created_at', b.gte).lt('created_at', b.lt)
        })(),
      ])

      const cw = cWorkouts.data || []
      const pw = pWorkouts.data || []
      const cm = cMeals.data || []
      const pm = pMeals.data || []
      const cwa = cWater.data || []
      const pwa = pWater.data || []
      const cwt = cWeight.data || []
      const pwt = pWeight.data || []
      const cmo = cMood.data || []
      const pmo = pMood.data || []
      const csl = cSleep.data || []
      const psl = pSleep.data || []
      const cxp = cXP.data || []
      const pxp = pXP.data || []

      const cleanPct = (meals) => {
        if (!meals.length) return 0
        return Math.round((meals.filter(m => m.is_clean).length / meals.length) * 100)
      }
      const avg = (arr) => arr.length ? arr.reduce((s, v) => s + v, 0) / arr.length : 0
      const sum = (arr) => arr.reduce((s, v) => s + v, 0)

      return {
        workouts: {
          current: cw.length, previous: pw.length,
          types: [...new Set(cw.map(w => w.type))],
        },
        meals: { current: cleanPct(cm), previous: cleanPct(pm), label: '% clean' },
        water: { current: cwa.filter(w => w.goal_reached).length, previous: pwa.filter(w => w.goal_reached).length, label: 'days goal met' },
        weight: {
          current: cwt.length ? cwt[cwt.length - 1].weight : null,
          previous: pwt.length ? pwt[pwt.length - 1].weight : null,
          delta: cwt.length >= 2 ? Math.round((cwt[cwt.length - 1].weight - cwt[0].weight) * 10) / 10 : null,
          values: cwt.map(w => w.weight),
        },
        mood: {
          current: cmo.length ? Math.round(avg(cmo.map(m => m.mood)) * 10) / 10 : null,
          previous: pmo.length ? Math.round(avg(pmo.map(m => m.mood)) * 10) / 10 : null,
        },
        sleep: {
          current: csl.length ? Math.round(avg(csl.map(s => Number(s.duration_hours))) * 10) / 10 : null,
          previous: psl.length ? Math.round(avg(psl.map(s => Number(s.duration_hours))) * 10) / 10 : null,
          quality: csl.length ? Math.round(avg(csl.map(s => Number(s.quality))) * 10) / 10 : null,
        },
        xp: { current: sum(cxp.map(x => x.amount)), previous: sum(pxp.map(x => x.amount)) },
      }
    } finally {
      setLoading(false)
    }
  }, [user?.id])

  // Generate weekly recap for the previous completed week
  const generateWeeklyRecap = useCallback(async () => {
    if (!user) return null

    // Find last completed week's Monday
    const today = getTodayIST()
    const weekStart = getWeekStartIST() // This week's Monday
    const [wy, wm, wd] = weekStart.split('-').map(Number)
    const prevMonday = new Date(wy, wm - 1, wd - 7)
    const prevMondayStr = `${prevMonday.getFullYear()}-${String(prevMonday.getMonth() + 1).padStart(2, '0')}-${String(prevMonday.getDate()).padStart(2, '0')}`
    const prevSunday = new Date(wy, wm - 1, wd - 1)
    const prevSundayStr = `${prevSunday.getFullYear()}-${String(prevSunday.getMonth() + 1).padStart(2, '0')}-${String(prevSunday.getDate()).padStart(2, '0')}`

    // Only generate if the previous week is complete (today >= this Monday)
    if (today < weekStart) return null

    // Check if recap already exists
    const { data: existing } = await supabase
      .from('feed_items')
      .select('id')
      .eq('user_id', user.id)
      .eq('type', 'weekly_recap')
      .eq('data->>week_start', prevMondayStr)
      .limit(1)

    if (existing && existing.length > 0) return existing[0]

    // Fetch data for the previous week
    const [workouts, meals, water, sleep, xpData, profile] = await Promise.all([
      supabase.from('workouts').select('id').eq('user_id', user.id)
        .gte('logged_date', prevMondayStr).lte('logged_date', prevSundayStr),
      supabase.from('meals').select('is_clean').eq('user_id', user.id)
        .gte('logged_date', prevMondayStr).lte('logged_date', prevSundayStr),
      supabase.from('water_logs').select('goal_reached').eq('user_id', user.id)
        .gte('logged_date', prevMondayStr).lte('logged_date', prevSundayStr),
      supabase.from('sleep_logs').select('duration_hours').eq('user_id', user.id)
        .gte('logged_date', prevMondayStr).lte('logged_date', prevSundayStr),
      (() => {
        const b = getXPBounds(prevMondayStr, prevSundayStr)
        return supabase.from('xp_transactions').select('amount').eq('user_id', user.id)
          .gte('created_at', b.gte).lt('created_at', b.lt)
      })(),
      supabase.from('profiles').select('daily_streak, last_week_rank, last_week_xp')
        .eq('id', user.id).single(),
    ])

    const w = workouts.data || []
    const m = meals.data || []
    const totalXP = (xpData.data || []).reduce((s, x) => s + x.amount, 0)
    const cleanPct = m.length ? Math.round((m.filter(x => x.is_clean).length / m.length) * 100) : 0
    const prof = profile.data

    const recapData = {
      week_start: prevMondayStr,
      week_end: prevSundayStr,
      total_xp: totalXP,
      workouts_count: w.length,
      streak: prof?.daily_streak || 0,
      rank: prof?.last_week_rank || null,
      clean_meal_pct: cleanPct,
    }

    // Insert recap feed item (dedup index prevents duplicates on race)
    const { data: inserted, error } = await supabase
      .from('feed_items')
      .insert({ user_id: user.id, type: 'weekly_recap', data: recapData })
      .select()
      .single()

    if (error) {
      // Likely unique constraint violation — recap already exists
      if (error.code === '23505') return null
      console.error('Failed to generate weekly recap:', error)
      return null
    }

    return inserted
  }, [user?.id])

  return { getTrackerData, getWeeklySummary, generateWeeklyRecap, getDateRange, loading }
}

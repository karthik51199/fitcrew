import { supabase } from '../supabaseClient'
import { getTodayIST } from './dateUtils'

// Update challenge progress after a tracker log
// Called by tracker hooks after each log
export async function updateChallengeProgress(userId, metric) {
  // Find active challenges matching this metric
  const { data: participations, error } = await supabase
    .from('challenge_participants')
    .select('id, challenge_id, challenges:challenge_id(metric, start_date, end_date, status, target_value)')
    .eq('user_id', userId)

  if (error || !participations) return

  for (const cp of participations) {
    const challenge = cp.challenges
    if (!challenge || challenge.status !== 'active') continue
    if (challenge.metric !== metric && challenge.metric !== 'xp' && challenge.metric !== 'morning_logs') continue

    const today = getTodayIST()
    if (today < challenge.start_date || today > challenge.end_date) continue

    let newProgress

    if (challenge.metric === 'workouts') {
      const { count } = await supabase
        .from('workouts')
        .select('id', { count: 'exact', head: true })
        .eq('user_id', userId)
        .gte('logged_date', challenge.start_date)
        .lte('logged_date', challenge.end_date)
      newProgress = count || 0

    } else if (challenge.metric === 'clean_meals') {
      const { data: meals } = await supabase
        .from('meals')
        .select('logged_date, is_clean')
        .eq('user_id', userId)
        .gte('logged_date', challenge.start_date)
        .lte('logged_date', challenge.end_date)
      if (meals) {
        const dayMap = {}
        meals.forEach(m => {
          if (!dayMap[m.logged_date]) dayMap[m.logged_date] = { count: 0, allClean: true }
          dayMap[m.logged_date].count++
          if (!m.is_clean) dayMap[m.logged_date].allClean = false
        })
        newProgress = Object.values(dayMap).filter(d => d.count === 4 && d.allClean).length
      } else {
        newProgress = 0
      }

    } else if (challenge.metric === 'water_goals') {
      const { count } = await supabase
        .from('water_logs')
        .select('id', { count: 'exact', head: true })
        .eq('user_id', userId)
        .eq('goal_reached', true)
        .gte('logged_date', challenge.start_date)
        .lte('logged_date', challenge.end_date)
      newProgress = count || 0

    } else if (challenge.metric === 'sleep_hours') {
      const { count } = await supabase
        .from('sleep_logs')
        .select('id', { count: 'exact', head: true })
        .eq('user_id', userId)
        .eq('met_goal', true)
        .gte('logged_date', challenge.start_date)
        .lte('logged_date', challenge.end_date)
      newProgress = count || 0

    } else if (challenge.metric === 'xp') {
      const [ey, em, ed] = challenge.end_date.split('-').map(Number)
      const nextDay = new Date(ey, em - 1, ed + 1)
      const nextDayStr = `${nextDay.getFullYear()}-${String(nextDay.getMonth() + 1).padStart(2, '0')}-${String(nextDay.getDate()).padStart(2, '0')}`
      const { data: xpData } = await supabase
        .from('xp_transactions')
        .select('amount')
        .eq('user_id', userId)
        .gte('created_at', `${challenge.start_date}T00:00:00+05:30`)
        .lt('created_at', `${nextDayStr}T00:00:00+05:30`)
      newProgress = (xpData || []).reduce((sum, tx) => sum + tx.amount, 0)

    } else if (challenge.metric === 'morning_logs') {
      const startTs = `${challenge.start_date}T00:00:00+05:30`
      const [ey, em, ed] = challenge.end_date.split('-').map(Number)
      const nextDay = new Date(ey, em - 1, ed + 1)
      const endTs = `${nextDay.getFullYear()}-${String(nextDay.getMonth() + 1).padStart(2, '0')}-${String(nextDay.getDate()).padStart(2, '0')}T00:00:00+05:30`

      const tables = [
        { table: 'workouts', col: 'created_at' },
        { table: 'meals', col: 'created_at' },
        { table: 'water_logs', col: 'created_at' },
        { table: 'sleep_logs', col: 'created_at' },
        { table: 'mood_logs', col: 'created_at' },
        { table: 'weight_logs', col: 'created_at' },
      ]
      const results = await Promise.all(tables.map(({ table, col }) =>
        supabase.from(table).select(col).eq('user_id', userId).gte(col, startTs).lt(col, endTs)
      ))

      const earlyDates = new Set()
      results.forEach(({ data }) => {
        (data || []).forEach(row => {
          const ts = new Date(row.created_at)
          const istHour = (ts.getUTCHours() + 5 + Math.floor((ts.getUTCMinutes() + 30) / 60)) % 24
          if (istHour < 7) {
            const istDate = new Date(ts.getTime() + 5.5 * 60 * 60 * 1000)
            earlyDates.add(istDate.toISOString().slice(0, 10))
          }
        })
      })
      newProgress = earlyDates.size

    } else {
      continue
    }

    // Update progress
    const targetMet = challenge.target_value ? newProgress >= challenge.target_value : false
    await supabase
      .from('challenge_participants')
      .update({ progress: newProgress, target_met: targetMet })
      .eq('id', cp.id)
  }
}

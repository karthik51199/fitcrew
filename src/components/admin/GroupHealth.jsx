import { useState, useEffect } from 'react'
import { AlertTriangle, Clock, BarChart3 } from 'lucide-react'
import { supabase } from '../../supabaseClient'
import { getTodayIST } from '../../utils/dateUtils'
import Avatar from '../shared/Avatar'

export default function GroupHealth({ members }) {
  const [weeklyEngagement, setWeeklyEngagement] = useState([])

  const today = getTodayIST()

  // Inactive: never logged OR 3+ days since last log (exclude held — they can't log)
  const inactive = members.filter(m => {
    if (m.is_held) return false
    if (!m.streak_last_logged_date) return true
    const last = new Date(m.streak_last_logged_date + 'T00:00:00')
    const now = new Date(today + 'T00:00:00')
    const days = Math.round((now - last) / 86400000)
    return days >= 3
  })

  // At-risk: has a streak, no rest days left, hasn't logged today
  const atRisk = members.filter(m =>
    m.daily_streak > 0 &&
    m.rest_days_remaining === 0 &&
    m.streak_last_logged_date !== today &&
    !m.is_held
  )

  // Weekly engagement: count distinct IST dates with XP this week
  useEffect(() => {
    fetchWeeklyEngagement()
  }, [members])

  async function fetchWeeklyEngagement() {
    if (members.length === 0) return
    // Get start of current week (Monday IST)
    const todayDate = new Date(today + 'T00:00:00')
    const dayOfWeek = todayDate.getDay() // 0=Sun
    const mondayOffset = dayOfWeek === 0 ? 6 : dayOfWeek - 1
    const monday = new Date(todayDate)
    monday.setDate(monday.getDate() - mondayOffset)
    const mondayStr = `${monday.getFullYear()}-${String(monday.getMonth() + 1).padStart(2, '0')}-${String(monday.getDate()).padStart(2, '0')}`

    const { data } = await supabase
      .from('xp_transactions')
      .select('user_id, created_at')
      .gte('created_at', mondayStr + 'T00:00:00+05:30')
      .lte('created_at', today + 'T23:59:59+05:30')

    if (!data) return

    // Count distinct IST dates per user
    const userDays = {}
    data.forEach(row => {
      const istDate = new Date(row.created_at).toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' })
      const key = row.user_id
      if (!userDays[key]) userDays[key] = new Set()
      userDays[key].add(istDate)
    })

    // Max possible days = days elapsed this week including today
    const elapsed = mondayOffset + 1
    const engagement = members
      .filter(m => !m.is_held)
      .map(m => ({
        ...m,
        activeDays: userDays[m.id]?.size || 0,
        maxDays: elapsed,
      }))
      .sort((a, b) => b.activeDays - a.activeDays)

    setWeeklyEngagement(engagement)
  }

  function daysAgoLabel(dateStr) {
    if (!dateStr) return 'Never'
    const last = new Date(dateStr + 'T00:00:00')
    const now = new Date(today + 'T00:00:00')
    const days = Math.round((now - last) / 86400000)
    if (days === 0) return 'Today'
    if (days === 1) return 'Yesterday'
    return `${days}d ago`
  }

  return (
    <div className="space-y-4">
      {/* Inactive Members */}
      <div className="bg-surface rounded-2xl p-4">
        <div className="flex items-center gap-2 mb-3">
          <Clock className="w-4 h-4 text-warning" />
          <h3 className="text-sm font-semibold text-text">Inactive Members</h3>
          <span className="text-xs text-text-muted ml-auto">{inactive.length}</span>
        </div>
        {inactive.length === 0 ? (
          <p className="text-xs text-text-muted">Everyone's been active recently</p>
        ) : (
          <div className="space-y-2">
            {inactive.map(m => (
              <div key={m.id} className="flex items-center gap-2">
                <Avatar profile={m} size="sm" />
                <span className="text-sm text-text flex-1 truncate">{m.display_name || m.username}</span>
                <span className="text-xs text-warning">{daysAgoLabel(m.streak_last_logged_date)}</span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* At-Risk Streaks */}
      <div className="bg-surface rounded-2xl p-4">
        <div className="flex items-center gap-2 mb-3">
          <AlertTriangle className="w-4 h-4 text-danger" />
          <h3 className="text-sm font-semibold text-text">At-Risk Streaks</h3>
          <span className="text-xs text-text-muted ml-auto">{atRisk.length}</span>
        </div>
        {atRisk.length === 0 ? (
          <p className="text-xs text-text-muted">No streaks at risk right now</p>
        ) : (
          <div className="space-y-2">
            {atRisk.map(m => (
              <div key={m.id} className="flex items-center gap-2">
                <Avatar profile={m} size="sm" showFlame />
                <span className="text-sm text-text flex-1 truncate">{m.display_name || m.username}</span>
                <span className="text-xs text-danger">{m.daily_streak}d streak</span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Weekly Engagement */}
      <div className="bg-surface rounded-2xl p-4">
        <div className="flex items-center gap-2 mb-3">
          <BarChart3 className="w-4 h-4 text-primary" />
          <h3 className="text-sm font-semibold text-text">Weekly Engagement</h3>
        </div>
        {weeklyEngagement.length === 0 ? (
          <p className="text-xs text-text-muted">No data yet</p>
        ) : (
          <div className="space-y-2">
            {weeklyEngagement.map(m => (
              <div key={m.id} className="flex items-center gap-2">
                <Avatar profile={m} size="sm" />
                <span className="text-sm text-text flex-1 truncate">{m.display_name || m.username}</span>
                <div className="flex items-center gap-2">
                  <div className="w-16 h-1.5 bg-surface-light rounded-full overflow-hidden">
                    <div
                      className="h-full bg-primary rounded-full"
                      style={{ width: `${(m.activeDays / m.maxDays) * 100}%` }}
                    />
                  </div>
                  <span className="text-xs text-text-muted w-8 text-right">{m.activeDays}/{m.maxDays}</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

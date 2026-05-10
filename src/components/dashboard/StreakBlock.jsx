import { useState, useEffect, useRef } from 'react'
import { useProfile } from '../../contexts/ProfileContext'
import { useAuth } from '../../contexts/AuthContext'
import { useStreaks } from '../../hooks/useStreaks'
import { supabase } from '../../supabaseClient'
import FlameIcon from '../shared/FlameIcon'
import BottomSheet from '../layout/BottomSheet'
import { Zap, Shield, AlertTriangle } from 'lucide-react'
import { RECOVERY_COST } from '../../constants/xp'
import { formatNumber } from '../../utils/formatters'
import { getTodayIST } from '../../utils/dateUtils'

const MAX_REST_DAYS = 2

export default function StreakBlock() {
  const { profile } = useProfile()
  const { user } = useAuth()
  const { processCatchup, recoverStreak, loading } = useStreaks()
  const [catchupDone, setCatchupDone] = useState(false)
  const [showRecovery, setShowRecovery] = useState(false)
  const [recovering, setRecovering] = useState(false)
  const [rival, setRival] = useState(null)
  const catchupStarted = useRef(false)
  const rivalFetched = useRef(false)

  // Run catch-up once per session — ref prevents double-fire from StrictMode or profile updates
  useEffect(() => {
    if (!catchupStarted.current && profile) {
      catchupStarted.current = true
      processCatchup().then(() => setCatchupDone(true)).catch(() => setCatchupDone(true))
    }
  }, [profile])

  // Fetch closest rival once
  useEffect(() => {
    if (!profile || !user || rivalFetched.current) return
    rivalFetched.current = true
    supabase
      .from('profiles')
      .select('display_name, username, daily_streak')
      .eq('is_held', false)
      .neq('id', user.id)
      .order('daily_streak', { ascending: false })
      .limit(50)
      .then(({ data }) => {
        if (!data || data.length === 0) return
        const myStreak = profile.daily_streak
        // Find closest rival: prefer someone ahead, else someone behind
        let closest = null
        let minDiff = Infinity
        for (const p of data) {
          const diff = Math.abs(p.daily_streak - myStreak)
          if (diff < minDiff) {
            minDiff = diff
            closest = p
          }
        }
        if (closest) setRival(closest)
      })
  }, [profile, user])

  if (!profile) return null

  const { daily_streak, weekly_streak, rest_days_remaining, streak_broken_at, total_xp } = profile
  const isBroken = !!streak_broken_at
  const withinWindow = isBroken && new Date() - new Date(streak_broken_at) < 24 * 60 * 60 * 1000
  const canRecover = isBroken && withinWindow && total_xp >= RECOVERY_COST

  async function handleRecover() {
    setRecovering(true)
    try {
      await recoverStreak()
      setShowRecovery(false)
    } catch (err) {
      console.error('Recovery failed:', err)
    } finally {
      setRecovering(false)
    }
  }

  return (
    <>
      <div className={`rounded-2xl p-4 mb-4 ${isBroken ? 'bg-danger/10 border border-danger/30' : 'bg-surface'}`}>
        <div className="flex items-center justify-between mb-2">
          <div className="flex items-center gap-2">
            <FlameIcon streak={daily_streak} size="lg" />
            <div>
              <span className="text-2xl font-bold text-text">{daily_streak}</span>
              <span className="text-sm text-text-muted ml-1">day streak</span>
              {!isBroken && (daily_streak > 0 || profile.streak_last_logged_date === getTodayIST()) && (
                <p className="text-xs text-text-muted mt-0.5">
                  {profile.streak_last_logged_date === getTodayIST()
                    ? `Keep it up, ${daily_streak + 1} ${daily_streak + 1 === 1 ? 'day' : 'days'} tomorrow`
                    : rest_days_remaining > 0
                      ? `Log today or use a rest day (${rest_days_remaining} left)`
                      : 'Log today to keep your streak alive'}
                </p>
              )}
            </div>
          </div>
          <div className="flex items-center gap-3 text-right">
            <div>
              <p className="text-sm font-semibold text-text">{weekly_streak}w</p>
              <p className="text-xs text-text-muted">weekly</p>
            </div>
          </div>
        </div>

        {/* Closest rival */}
        {!isBroken && rival && (
          <p className="text-xs text-text-muted mt-1">
            {rival.daily_streak > daily_streak
              ? `Closest rival: ${rival.display_name || rival.username} at ${rival.daily_streak}d`
              : rival.daily_streak === daily_streak
                ? `Tied with ${rival.display_name || rival.username} at ${rival.daily_streak}d`
                : `${rival.display_name || rival.username} is ${daily_streak - rival.daily_streak}d behind you`}
          </p>
        )}

        {/* Rest days indicator (visible once 1+ used) */}
        {!isBroken && rest_days_remaining < MAX_REST_DAYS && (
          <div className="flex items-center gap-1.5 mt-2">
            <Shield className="w-3.5 h-3.5 text-accent" />
            <span className="text-xs text-accent">
              {rest_days_remaining === 0 ? 'No rest days remaining' : `${rest_days_remaining} rest day${rest_days_remaining !== 1 ? 's' : ''} left`}
            </span>
          </div>
        )}

        {/* Broken streak */}
        {isBroken && (
          <div className="mt-2">
            <div className="flex items-center gap-1.5 mb-2">
              <AlertTriangle className="w-4 h-4 text-danger" />
              <span className="text-sm text-danger font-medium">Streak broken!</span>
            </div>
            {canRecover ? (
              <button
                onClick={() => setShowRecovery(true)}
                className="w-full py-2 rounded-xl bg-primary text-white text-sm font-semibold flex items-center justify-center gap-2"
              >
                <Zap className="w-4 h-4" />
                Recover for {RECOVERY_COST} XP
              </button>
            ) : (
              <p className="text-xs text-text-muted">
                {!withinWindow
                  ? 'Recovery window has passed'
                  : `Need ${RECOVERY_COST} XP to recover (have ${formatNumber(total_xp)})`}
              </p>
            )}
          </div>
        )}
      </div>

      {/* Recovery confirmation */}
      <BottomSheet
        isOpen={showRecovery}
        onClose={() => setShowRecovery(false)}
        title="Recover Streak"
      >
        <div className="text-center py-4">
          <FlameIcon streak={daily_streak} size="lg" />
          <p className="text-lg font-bold text-text mt-2">
            Save your {daily_streak}-day streak?
          </p>
          <p className="text-sm text-text-muted mt-1 mb-6">
            This costs {RECOVERY_COST} XP. You have {formatNumber(total_xp)} XP.
          </p>
          <div className="flex gap-3">
            <button
              onClick={() => setShowRecovery(false)}
              className="flex-1 py-2.5 rounded-xl bg-surface-light text-text font-medium"
            >
              Let it go
            </button>
            <button
              onClick={handleRecover}
              disabled={recovering}
              className="flex-1 py-2.5 rounded-xl bg-primary text-white font-semibold disabled:opacity-40"
            >
              {recovering ? 'Recovering...' : 'Recover'}
            </button>
          </div>
        </div>
      </BottomSheet>
    </>
  )
}

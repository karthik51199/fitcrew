import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { useChallenges } from '../../hooks/useChallenges'
import { getTodayIST } from '../../utils/dateUtils'
import { Trophy } from 'lucide-react'

function formatCountdown(endDate) {
  if (!endDate) return ''
  const today = getTodayIST()
  const [ty, tm, td] = today.split('-').map(Number)
  const [ey, em, ed] = endDate.split('-').map(Number)
  const diff = Math.round((new Date(ey, em - 1, ed) - new Date(ty, tm - 1, td)) / (1000 * 60 * 60 * 24))
  if (diff < 0) return 'Ended'
  if (diff === 0) return 'Ends today'
  if (diff === 1) return '1 day left'
  return `${diff} days left`
}

export default function ChallengeCard() {
  const navigate = useNavigate()
  const { getMyActiveChallenges } = useChallenges()
  const [challenges, setChallenges] = useState([])

  useEffect(() => {
    getMyActiveChallenges().then(setChallenges).catch(() => {})
  }, [getMyActiveChallenges])

  if (challenges.length === 0) return null

  const ch = challenges[0] // Show first active challenge
  const challenge = ch.challenges
  if (!challenge) return null

  const progressPct = challenge.target_value ? Math.min((ch.progress / challenge.target_value) * 100, 100) : 0

  return (
    <button
      onClick={() => navigate(`/challenge/${ch.challenge_id}`)}
      className="w-full bg-surface rounded-2xl p-3 mb-4 text-left"
    >
      <div className="flex items-center gap-2 mb-1">
        <Trophy className="w-4 h-4 text-accent" />
        <span className="text-sm font-semibold text-text truncate">{challenge.title}</span>
      </div>
      <div className="w-full h-1.5 bg-surface-light rounded-full overflow-hidden mb-1">
        <div className="h-full bg-primary rounded-full" style={{ width: `${progressPct}%` }} />
      </div>
      <p className="text-xs text-text-muted">
        {ch.progress}/{challenge.target_value || '?'} — {ch.target_met ? 'Target met!' : formatCountdown(challenge.end_date)}
      </p>
    </button>
  )
}

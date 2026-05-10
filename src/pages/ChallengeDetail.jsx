import { useState, useEffect } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { ChevronLeft, Loader2 } from 'lucide-react'
import { useChallenges } from '../hooks/useChallenges'
import { useAuth } from '../contexts/AuthContext'
import Avatar from '../components/shared/Avatar'
import { formatDate } from '../utils/dateUtils'

export default function ChallengeDetail() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { user } = useAuth()
  const { getChallenge, joinChallenge } = useChallenges()
  const [challenge, setChallenge] = useState(null)
  const [loading, setLoading] = useState(true)
  const [joining, setJoining] = useState(false)
  const [joinError, setJoinError] = useState(null)

  useEffect(() => {
    if (!id) return
    getChallenge(id).then(data => {
      setChallenge(data)
      setLoading(false)
    }).catch(() => setLoading(false))
  }, [id])

  if (loading) {
    return (
      <div className="min-h-screen bg-bg flex items-center justify-center">
        <Loader2 className="w-6 h-6 text-primary animate-spin" />
      </div>
    )
  }

  if (!challenge) {
    return (
      <div className="min-h-screen bg-bg flex items-center justify-center text-text-muted">
        Challenge not found
      </div>
    )
  }

  const participants = challenge.challenge_participants || []
  const isJoined = participants.some(p => p.user_id === user?.id)
  const sorted = [...participants].sort((a, b) => b.progress - a.progress)

  async function handleJoin() {
    if (joining) return
    setJoining(true)
    setJoinError(null)
    try {
      await joinChallenge(challenge.id)
      const data = await getChallenge(challenge.id)
      setChallenge(data)
    } catch (err) {
      setJoinError(err.message || 'Failed to join challenge')
    } finally {
      setJoining(false)
    }
  }

  return (
    <div className="min-h-screen bg-bg pb-20">
      <header className="sticky top-0 z-40 bg-bg/80 backdrop-blur-sm border-b border-surface-light safe-top">
        <div className="max-w-lg mx-auto px-4 h-14 flex items-center gap-3">
          <button onClick={() => navigate(-1)} className="text-text-muted">
            <ChevronLeft className="w-6 h-6" />
          </button>
          <h1 className="text-lg font-bold text-text truncate">{challenge.title}</h1>
        </div>
      </header>

      <div className="max-w-lg mx-auto px-4 py-4 space-y-4">
        {/* Info */}
        <div className="bg-surface rounded-2xl p-4">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-medium text-text-muted capitalize">{challenge.mode.replace(/_/g, ' ')}</span>
            <span className={`text-xs px-2 py-0.5 rounded-full ${
              challenge.status === 'active' ? 'bg-success/20 text-success' :
              challenge.status === 'completed' ? 'bg-primary/20 text-primary' :
              'bg-surface-light text-text-muted'
            }`}>
              {challenge.status}
            </span>
          </div>
          <div className="flex justify-between text-xs text-text-muted mt-2">
            <span>{formatDate(challenge.start_date)} — {formatDate(challenge.end_date)}</span>
            <span>{challenge.xp_reward} XP reward</span>
          </div>
          {challenge.description && (
            <p className="text-sm text-text-muted mt-2">{challenge.description}</p>
          )}
        </div>

        {/* Participants */}
        <div>
          <h3 className="text-xs font-semibold text-text-muted uppercase tracking-wider mb-2 px-1">
            Participants ({participants.length})
          </h3>
          <div className="space-y-2">
            {sorted.map((p, i) => {
              const profile = p.profiles
              const progressPct = challenge.target_value ? Math.min((p.progress / challenge.target_value) * 100, 100) : 0
              return (
                <div key={p.user_id} className={`bg-surface rounded-xl p-3 ${p.user_id === user?.id ? 'ring-1 ring-primary' : ''}`}>
                  <div className="flex items-center gap-3 mb-1">
                    <span className="text-xs font-bold text-text-muted w-5">{i + 1}</span>
                    <Avatar profile={profile} size="sm" />
                    <span className="text-sm font-medium text-text flex-1 truncate">
                      {profile?.display_name || profile?.username}
                    </span>
                    <span className="text-sm font-semibold text-text">{p.progress}</span>
                  </div>
                  {challenge.target_value && (
                    <div className="ml-8">
                      <div className="w-full h-1.5 bg-surface-light rounded-full overflow-hidden">
                        <div
                          className={`h-full rounded-full ${p.target_met ? 'bg-success' : 'bg-primary'}`}
                          style={{ width: `${progressPct}%` }}
                        />
                      </div>
                      <p className="text-xs text-text-muted mt-0.5">
                        {p.progress}/{challenge.target_value} {p.target_met && '— Done!'}
                        {p.xp_earned > 0 && ` (+${p.xp_earned} XP)`}
                      </p>
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        </div>

        {/* Join button */}
        {!isJoined && challenge.status === 'active' && (
          <>
            {joinError && <p className="text-sm text-danger text-center mb-2">{joinError}</p>}
            <button
              onClick={handleJoin}
              disabled={joining}
              className="w-full py-3 rounded-xl bg-primary text-white font-semibold disabled:opacity-50"
            >
              {joining ? 'Joining…' : 'Join Challenge'}
            </button>
          </>
        )}
      </div>
    </div>
  )
}

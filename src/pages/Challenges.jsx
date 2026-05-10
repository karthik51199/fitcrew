import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import PageLayout from '../components/layout/PageLayout'
import { useChallenges } from '../hooks/useChallenges'
import { useAuth } from '../contexts/AuthContext'
import { Plus, Trophy, Users, Swords, Loader2 } from 'lucide-react'
import { formatDate } from '../utils/dateUtils'

const MODE_ICONS = { competitive: Trophy, team: Users, head_to_head: Swords }

export default function Challenges() {
  const navigate = useNavigate()
  const { user } = useAuth()
  const { getChallenges, joinChallenge } = useChallenges()
  const [tab, setTab] = useState('active')
  const [challenges, setChallenges] = useState([])
  const [initialLoad, setInitialLoad] = useState(true)

  useEffect(() => {
    getChallenges(tab === 'active' ? 'active' : null).then(data => {
      if (tab === 'past') {
        setChallenges(data.filter(c => c.status !== 'active'))
      } else {
        setChallenges(data)
      }
      setInitialLoad(false)
    }).catch(() => setInitialLoad(false))
  }, [tab])

  async function handleJoin(challengeId) {
    try {
      await joinChallenge(challengeId)
      const data = await getChallenges(tab === 'active' ? 'active' : null)
      setChallenges(tab === 'past' ? data.filter(c => c.status !== 'active') : data)
    } catch (err) {
      console.error('Failed to join challenge:', err)
    }
  }

  return (
    <PageLayout title="Challenges">
      {/* Tab + Create */}
      <div className="flex items-center gap-2 mb-4">
        <div className="flex flex-1 bg-surface rounded-xl p-1">
          {['active', 'past'].map(t => (
            <button
              key={t}
              onClick={() => { setTab(t); setChallenges([]); setInitialLoad(true) }}
              className={`flex-1 py-2 rounded-lg text-sm font-medium capitalize ${
                tab === t ? 'bg-primary text-white' : 'text-text-muted'
              }`}
            >
              {t}
            </button>
          ))}
        </div>
        <button
          onClick={() => navigate('/create-challenge')}
          className="p-2.5 rounded-xl bg-primary text-white"
        >
          <Plus className="w-5 h-5" />
        </button>
      </div>

      {initialLoad && (
        <div className="flex justify-center py-12">
          <Loader2 className="w-6 h-6 text-primary animate-spin" />
        </div>
      )}

      {!initialLoad && challenges.length === 0 && (
        <div className="flex flex-col items-center justify-center h-40 text-text-muted">
          <p className="text-sm">{tab === 'active' ? 'No active challenges' : 'No past challenges'}</p>
        </div>
      )}

      <div className="space-y-3">
        {challenges.map(ch => {
          const ModeIcon = MODE_ICONS[ch.mode] || Trophy
          const participants = ch.challenge_participants || []
          const isJoined = participants.some(p => p.user_id === user?.id)
          const myProgress = participants.find(p => p.user_id === user?.id)

          return (
            <div
              key={ch.id}
              onClick={() => navigate(`/challenge/${ch.id}`)}
              role="button"
              tabIndex={0}
              onKeyDown={e => e.key === 'Enter' && navigate(`/challenge/${ch.id}`)}
              className="w-full bg-surface rounded-2xl p-4 text-left cursor-pointer"
            >
              <div className="flex items-center gap-2 mb-2">
                <ModeIcon className="w-4 h-4 text-primary" />
                <span className="text-sm font-semibold text-text flex-1">{ch.title}</span>
                <span className={`text-xs px-2 py-0.5 rounded-full ${
                  ch.status === 'active' ? 'bg-success/20 text-success' :
                  ch.status === 'completed' ? 'bg-primary/20 text-primary' :
                  'bg-surface-light text-text-muted'
                }`}>
                  {ch.status}
                </span>
              </div>

              <div className="flex items-center justify-between text-xs text-text-muted">
                <span>{participants.length} participants</span>
                <span>Ends {formatDate(ch.end_date)}</span>
              </div>

              {myProgress && ch.status === 'active' && (
                <div className="mt-2">
                  <div className="w-full h-1.5 bg-surface-light rounded-full overflow-hidden">
                    <div
                      className="h-full bg-primary rounded-full"
                      style={{ width: `${Math.min((myProgress.progress / (ch.target_value || 1)) * 100, 100)}%` }}
                    />
                  </div>
                  <p className="text-xs text-text-muted mt-1">
                    {myProgress.progress}/{ch.target_value || '?'} {myProgress.target_met && '— Target met!'}
                  </p>
                </div>
              )}

              {!isJoined && ch.status === 'active' && (
                <button
                  onClick={(e) => { e.stopPropagation(); handleJoin(ch.id) }}
                  className="mt-2 w-full py-1.5 rounded-lg bg-primary/10 text-primary text-xs font-medium"
                >
                  Join Challenge
                </button>
              )}
            </div>
          )
        })}
      </div>
    </PageLayout>
  )
}

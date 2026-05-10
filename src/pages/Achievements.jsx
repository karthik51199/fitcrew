import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { ChevronLeft, Award, Lock } from 'lucide-react'
import { useBadges } from '../hooks/useBadges'
import { formatDate } from '../utils/dateUtils'

export default function Achievements() {
  const navigate = useNavigate()
  const { getBadgeProgress } = useBadges()
  const [badges, setBadges] = useState([])
  const [initialLoad, setInitialLoad] = useState(true)

  useEffect(() => {
    getBadgeProgress().then(data => {
      setBadges(data)
      setInitialLoad(false)
    }).catch(() => setInitialLoad(false))
  }, [])

  const earned = badges.filter(b => b.earned)
  const inProgress = badges.filter(b => !b.earned && !b.hidden)
  const hidden = badges.filter(b => !b.earned && b.hidden)

  return (
    <div className="min-h-screen bg-bg pb-20">
      <header className="sticky top-0 z-40 bg-bg/80 backdrop-blur-sm border-b border-surface-light safe-top">
        <div className="max-w-lg mx-auto px-4 h-14 flex items-center gap-3">
          <button onClick={() => navigate(-1)} className="text-text-muted">
            <ChevronLeft className="w-6 h-6" />
          </button>
          <h1 className="text-lg font-bold text-text">Achievements</h1>
          {!initialLoad && <span className="text-sm text-text-muted ml-auto">{earned.length}/{badges.length}</span>}
        </div>
      </header>

      <div className="max-w-lg mx-auto px-4 py-4 space-y-6">
        {initialLoad && (
          <div className="animate-pulse space-y-3">
            {[1,2,3].map(i => <div key={i} className="h-16 bg-surface rounded-xl" />)}
          </div>
        )}

        {/* Earned */}
        {earned.length > 0 && (
          <Section title={`Earned (${earned.length})`}>
            {earned.map(badge => (
              <BadgeRow key={badge.id} badge={badge} />
            ))}
          </Section>
        )}

        {/* In Progress */}
        {inProgress.length > 0 && (
          <Section title="In Progress">
            {inProgress.map(badge => (
              <BadgeRow key={badge.id} badge={badge} />
            ))}
          </Section>
        )}

        {/* Hidden */}
        {hidden.length > 0 && (
          <Section title="Hidden">
            {hidden.map(badge => (
              <div key={badge.id} className="flex items-center gap-3 bg-bg rounded-xl p-3">
                <div className="w-10 h-10 rounded-full bg-surface-light flex items-center justify-center">
                  <Lock className="w-5 h-5 text-text-muted" />
                </div>
                <div>
                  <p className="text-sm font-medium text-text-muted">???</p>
                  <p className="text-xs text-text-muted">Hidden badge</p>
                </div>
              </div>
            ))}
          </Section>
        )}
      </div>
    </div>
  )
}

function Section({ title, children }) {
  return (
    <div>
      <h3 className="text-xs font-semibold text-text-muted uppercase tracking-wider mb-2 px-1">{title}</h3>
      <div className="space-y-2">{children}</div>
    </div>
  )
}

function BadgeRow({ badge }) {
  const tierColor = {
    starter: 'text-green-500 bg-green-500/10',
    effort: 'text-blue-500 bg-blue-500/10',
    social: 'text-pink-500 bg-pink-500/10',
    rare: 'text-purple-500 bg-purple-500/10',
    legendary: 'text-yellow-400 bg-yellow-400/10',
    group: 'text-amber-500 bg-amber-500/10',
  }[badge.tier] || 'text-text-muted bg-surface-light'

  const [colorClass, bgClass] = tierColor.split(' ')

  return (
    <div className={`flex items-center gap-3 rounded-xl p-3 ${badge.earned ? 'bg-surface' : 'bg-bg'}`}>
      <div className={`w-10 h-10 rounded-full flex items-center justify-center ${bgClass} ${badge.earned ? '' : 'opacity-40'}`}>
        <Award className={`w-5 h-5 ${colorClass}`} />
      </div>
      <div className="flex-1 min-w-0">
        <p className={`text-sm font-medium ${badge.earned ? 'text-text' : 'text-text-muted'}`}>
          {badge.name}
        </p>
        <p className="text-xs text-text-muted">{badge.description}</p>
        {badge.earned && badge.earned_at && (
          <p className="text-xs text-text-muted mt-0.5">Earned {formatDate(badge.earned_at.slice(0, 10))}</p>
        )}
      </div>
      <div className="text-right">
        {badge.earned ? (
          <span className="text-xs font-medium text-success">+{badge.xp} XP</span>
        ) : badge.target && badge.progress > 0 ? (
          <div className="w-12">
            <div className="w-full h-1.5 bg-surface-light rounded-full overflow-hidden">
              <div className="h-full bg-primary rounded-full" style={{ width: `${badge.progress * 100}%` }} />
            </div>
            <p className="text-xs text-text-muted mt-0.5 text-center">{Math.round(badge.progress * 100)}%</p>
          </div>
        ) : null}
      </div>
    </div>
  )
}

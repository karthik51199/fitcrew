import { useState } from 'react'
import Avatar from '../shared/Avatar'
import ReactionBar from './ReactionBar'
import CommentSection from './CommentSection'
import { formatRelativeTime } from '../../utils/dateUtils'
import { formatXP, formatDuration } from '../../utils/formatters'
import { Zap, Dumbbell, Flame, UtensilsCrossed, Crown } from 'lucide-react'
import LEVELS from '../../constants/levels'
import { getBadgeById } from '../../constants/badges'

function getFeedText(type, data) {
  switch (type) {
    case 'workout':
      return `logged a ${data?.type || 'workout'} — ${formatDuration(data?.duration_minutes)}`
    case 'badge':
      return `earned the ${getBadgeById(data?.badge_id)?.name || 'a'} badge`
    case 'streak_milestone':
      return `hit a ${data?.streak}-day streak!`
    case 'level_up': {
      const lvl = data?.new_level
      const title = LEVELS.find(l => l.level === lvl)?.title
      return `reached Level ${lvl}${title ? ` — ${title}` : ''}`
    }
    case 'personal_best':
      return `set a new personal best: ${data?.type || 'record'}`
    case 'streak_recovery':
      return `recovered a ${data?.streak_count}-day streak`
    case 'challenge_created':
      return `created a challenge: ${data?.title}`
    case 'challenge_joined':
      return `joined ${data?.title}`
    case 'challenge_complete':
      return `completed ${data?.title}`
    case 'challenge_winner':
      return `won ${data?.title}!`
    case 'weekly_recap':
      return 'posted a weekly recap'
    default:
      return 'did something'
  }
}

export default function FeedItem({ item, currentUserId }) {
  const [expanded, setExpanded] = useState(false)
  const profile = item.profiles

  return (
    <div className="bg-surface rounded-2xl p-4">
      {/* Header */}
      <div className="flex items-start gap-3 mb-2">
        <Avatar profile={profile} size="md" showFlame />
        <div className="flex-1 min-w-0">
          <p className="text-sm">
            <span className="font-semibold text-text">{profile?.display_name || profile?.username}</span>
            {' '}
            <span className="text-text-muted">{getFeedText(item.type, item.data)}</span>
          </p>
          <div className="flex items-center gap-2 mt-0.5">
            <span className="text-xs text-text-muted">{formatRelativeTime(item.created_at)}</span>
            {item.data?.xp != null && (
              <span className="text-xs font-medium text-primary">{formatXP(item.data.xp)}</span>
            )}
          </div>
        </div>
      </div>

      {/* Weekly recap inline */}
      {item.type === 'weekly_recap' && item.data && (
        <div className="flex gap-2 mb-3">
          <RecapStat icon={Zap} value={item.data.total_xp?.toLocaleString() || '0'} label="XP" />
          <RecapStat icon={Dumbbell} value={item.data.workouts_count || 0} label="Workouts" />
          <RecapStat icon={Flame} value={`${item.data.streak || 0}d`} label="Streak" />
          {item.data.rank != null && <RecapStat icon={Crown} value={`#${item.data.rank}`} label="Rank" />}
          <RecapStat icon={UtensilsCrossed} value={`${item.data.clean_meal_pct || 0}%`} label="Clean" />
        </div>
      )}

      {/* Reactions */}
      <ReactionBar feedItemId={item.id} currentUserId={currentUserId} />

      {/* Comments (expandable) */}
      <button
        onClick={() => setExpanded(!expanded)}
        className="text-xs text-text-muted mt-2 hover:text-text"
      >
        {expanded ? 'Hide comments' : 'Comments'}
      </button>
      {expanded && <CommentSection feedItemId={item.id} currentUserId={currentUserId} />}
    </div>
  )
}

function RecapStat({ icon: Icon, value, label }) {
  return (
    <div className="flex-1 min-w-0 bg-bg rounded-lg p-2 text-center">
      <Icon className="w-3.5 h-3.5 mx-auto mb-0.5 text-primary" />
      <p className="text-sm font-bold text-text">{value}</p>
      <p className="text-[10px] text-text-muted">{label}</p>
    </div>
  )
}

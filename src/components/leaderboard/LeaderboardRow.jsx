import Avatar from '../shared/Avatar'
import { formatNumber } from '../../utils/formatters'
import { TrendingUp, TrendingDown, Minus, Crown } from 'lucide-react'

const MEDALS = { 1: '\u{1F947}', 2: '\u{1F948}', 3: '\u{1F949}' }

export default function LeaderboardRow({ entry, xpField = 'weeklyXP', isCurrentUser }) {
  const xp = entry[xpField] ?? entry.total_xp ?? 0
  const medal = MEDALS[entry.rank]

  return (
    <div className={`flex items-center gap-3 p-3 rounded-xl ${isCurrentUser ? 'bg-primary/10 border border-primary/30' : 'bg-surface'}`}>
      {/* Rank */}
      <div className="w-8 text-center">
        {medal ? (
          <span className="text-lg">{medal}</span>
        ) : (
          <span className="text-sm font-bold text-text-muted">{entry.rank}</span>
        )}
      </div>

      {/* Avatar */}
      <Avatar profile={entry} size="sm" showFlame />

      {/* Name + streak */}
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-1">
          <span className={`text-sm font-medium truncate ${isCurrentUser ? 'text-primary' : 'text-text'}`}>
            {entry.display_name || entry.username}
          </span>
          {entry.champion_tag && <Crown className="w-3.5 h-3.5 text-accent" />}
        </div>
      </div>

      {/* Movement indicator */}
      {entry.movement != null && entry.movement !== 0 && (
        <div className={`flex items-center gap-0.5 ${entry.movement > 0 ? 'text-success' : 'text-danger'}`}>
          {entry.movement > 0 ? <TrendingUp className="w-3 h-3" /> : <TrendingDown className="w-3 h-3" />}
          <span className="text-xs">{Math.abs(entry.movement)}</span>
        </div>
      )}
      {entry.movement === 0 && (
        <Minus className="w-3 h-3 text-text-muted" />
      )}
      {entry.movement === null && !entry.last_week_rank && (
        <span className="text-[10px] font-bold text-primary uppercase">New</span>
      )}

      {/* XP */}
      <span className="text-sm font-semibold text-text">{formatNumber(xp)}</span>
    </div>
  )
}

import Avatar from '../shared/Avatar'

const CARDS = [
  { key: 'mostWorkouts', emoji: '\u{1F3CB}', label: 'Most Workouts', stat: s => `${s.count} workouts` },
  { key: 'longestStreak', emoji: '\u{1F525}', label: 'Longest Streak', stat: s => `${s.daily_streak}d` },
  { key: 'biggestClimber', emoji: '\u{1F4C8}', label: 'Biggest Climber', stat: s => `+${s.climb} XP` },
  { key: 'cleanestEater', emoji: '\u{1F957}', label: 'Cleanest Eater', stat: s => `${s.cleanDays}d clean` },
]

export default function Spotlights({ spotlights }) {
  if (!spotlights) return null

  const visible = CARDS.filter(c => spotlights[c.key])
  if (visible.length === 0) return null

  return (
    <div className="mt-4">
      <h3 className="text-xs font-semibold text-text-muted uppercase tracking-wider mb-2 px-1">
        This Week's Highlights
      </h3>
      <div className="grid grid-cols-2 gap-2">
        {visible.map(card => {
          const data = spotlights[card.key]
          return (
            <div key={card.key} className="bg-surface rounded-xl p-3">
              <div className="flex items-center gap-1.5 mb-1.5">
                <span className="text-sm">{card.emoji}</span>
                <span className="text-xs text-text-muted">{card.label}</span>
              </div>
              <div className="flex items-center gap-2">
                <Avatar profile={data} size="xs" />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium text-text truncate">
                    {data.display_name || data.username}
                  </p>
                  <p className="text-xs text-primary">{card.stat(data)}</p>
                </div>
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}

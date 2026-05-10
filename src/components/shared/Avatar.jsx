import FlameIcon from './FlameIcon'

export default function Avatar({ profile, size = 'md', showFlame = false }) {
  const sizeClasses = {
    xs: 'w-6 h-6 text-xs',
    sm: 'w-8 h-8 text-sm',
    md: 'w-10 h-10 text-base',
    lg: 'w-14 h-14 text-xl',
  }[size] || 'w-10 h-10 text-base'

  const initial = (profile?.display_name || profile?.username || '?').charAt(0).toUpperCase()

  return (
    <div className="relative inline-flex">
      {profile?.avatar_url ? (
        <img
          src={profile.avatar_url}
          alt={profile.display_name || profile.username}
          className={`${sizeClasses} rounded-full object-cover`}
        />
      ) : (
        <div className={`${sizeClasses} rounded-full bg-primary/20 flex items-center justify-center font-bold text-primary`}>
          {initial}
        </div>
      )}
      {showFlame && profile?.daily_streak > 0 && (
        <div className="absolute -top-1 -right-1">
          <FlameIcon streak={profile.daily_streak} size="sm" />
        </div>
      )}
    </div>
  )
}

export default function CompletionRing({ logged, total }) {
  const progress = total > 0 ? logged / total : 0
  const complete = logged >= total

  return (
    <div className="flex items-center gap-3 bg-surface rounded-2xl p-3">
      <div className="relative w-12 h-12">
        <svg viewBox="0 0 100 100" className="w-full h-full -rotate-90">
          <circle cx="50" cy="50" r="42" fill="none" stroke="var(--color-surface-light)" strokeWidth="8" />
          <circle
            cx="50" cy="50" r="42" fill="none"
            stroke={complete ? 'var(--color-success)' : 'var(--color-primary)'}
            strokeWidth="8"
            strokeLinecap="round"
            strokeDasharray={`${progress * 264} 264`}
            className="transition-all duration-500"
          />
        </svg>
        <div className="absolute inset-0 flex items-center justify-center">
          <span className="text-xs font-bold text-text">{logged}/{total}</span>
        </div>
      </div>
      <div>
        <p className="text-sm font-semibold text-text">
          {complete ? 'All done!' : `${logged}/${total} logged today`}
        </p>
        <p className="text-xs text-text-muted">
          {complete ? '+50 XP bonus earned' : `${total - logged} more for +50 XP`}
        </p>
      </div>
    </div>
  )
}

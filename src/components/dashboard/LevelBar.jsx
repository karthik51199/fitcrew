import { formatNumber } from '../../utils/formatters'

export default function LevelBar({ levelInfo }) {
  if (!levelInfo) return null

  const { level, title, totalXP, xpIntoLevel, xpNeededForNext, progress, isMaxLevel } = levelInfo

  return (
    <div className="bg-surface rounded-2xl p-4 mb-4">
      <div className="flex items-center justify-between mb-2">
        <span className="text-base font-bold text-text">{title}</span>
        <span className="text-xs text-text-muted">
          {formatNumber(totalXP)} XP
        </span>
      </div>

      {/* Progress bar with level number inside */}
      <div className="relative w-full h-5 bg-surface-light rounded-full overflow-hidden">
        <div
          className="h-full bg-primary rounded-full transition-all duration-500"
          style={{ width: `${Math.min(progress * 100, 100)}%` }}
        />
        <span className="absolute inset-0 flex items-center justify-center text-[10px] font-medium text-text-muted">
          Level {level}
        </span>
      </div>

      <div className="flex justify-between mt-1">
        <span className="text-xs text-text-muted">
          {formatNumber(xpIntoLevel)} / {formatNumber(xpNeededForNext)}
        </span>
        {!isMaxLevel && (
          <span className="text-xs text-text-muted">
            {formatNumber(xpNeededForNext - xpIntoLevel)} to next
          </span>
        )}
        {isMaxLevel && (
          <span className="text-xs text-accent font-medium">MAX LEVEL</span>
        )}
      </div>
    </div>
  )
}

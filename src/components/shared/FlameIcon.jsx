import { Flame } from 'lucide-react'
import { getFlameTier } from '../../constants/streaks'

export default function FlameIcon({ streak, size = 'md' }) {
  const { tier, color } = getFlameTier(streak)

  if (tier === 'none' || streak <= 0) return null

  const sizeClass = {
    sm: 'w-4 h-4',
    md: 'w-5 h-5',
    lg: 'w-7 h-7',
  }[size] || 'w-5 h-5'

  return (
    <Flame
      className={sizeClass}
      style={{ color, fill: color }}
    />
  )
}

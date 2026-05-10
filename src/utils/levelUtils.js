import LEVELS from '../constants/levels'

// Get level info for a given XP amount
export function getLevelInfo(totalXP) {
  let current = LEVELS[0]
  for (let i = LEVELS.length - 1; i >= 0; i--) {
    if (totalXP >= LEVELS[i].xp) {
      current = LEVELS[i]
      break
    }
  }

  const next = LEVELS.find(l => l.level === current.level + 1)
  const xpForCurrentLevel = current.xp
  const xpForNextLevel = next ? next.xp : current.xp
  const xpIntoLevel = totalXP - xpForCurrentLevel
  const xpNeededForNext = xpForNextLevel - xpForCurrentLevel

  return {
    level: current.level,
    title: current.title,
    totalXP,
    xpIntoLevel,
    xpNeededForNext,
    progress: xpNeededForNext > 0 ? xpIntoLevel / xpNeededForNext : 1,
    isMaxLevel: !next,
  }
}

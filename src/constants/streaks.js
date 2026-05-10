// Flame tiers by streak count — matches spec exactly
// 1-6 small orange, 7-13 medium, 14-29 large, 30-89 blue, 90+ purple
export const FLAME_TIERS = [
  { min: 90, tier: 'purple', label: 'Legendary', color: '#a855f7' },
  { min: 30, tier: 'blue', label: 'Rare territory', color: '#3b82f6' },
  { min: 14, tier: 'large', label: 'Now it hurts to lose', color: '#f97316' },
  { min: 7,  tier: 'medium', label: 'Building momentum', color: '#f97316' },
  { min: 1,  tier: 'small', label: 'Getting started', color: '#f97316' },
]

export function getFlameTier(streak) {
  for (const { min, tier, color, label } of FLAME_TIERS) {
    if (streak >= min) return { tier, color, label }
  }
  return { tier: 'none', color: null, label: null }
}

// Milestone bonuses — matches spec exactly
export const STREAK_MILESTONES = {
  7: 50,
  14: 75,
  30: 150,
  60: 200,
  90: 300,
  180: 500,
  365: 1000,
}

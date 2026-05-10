// Badge definitions — 25 badges across 5 tiers
// DB triggers (check_badges, check_social_badges) are authoritative for awarding
// This file is for UI display: names, descriptions, progress tracking

const BADGES = [
  // === STARTER (earn in first 1-2 weeks) ===
  { id: 'first_steps', name: 'First Steps', description: 'Log your first workout', tier: 'starter', xp: 25, hidden: false, category: 'workout' },
  { id: 'full_plate', name: 'Full Plate', description: 'Log all 4 meals in one day', tier: 'starter', xp: 25, hidden: false, category: 'meal' },
  { id: 'hydrated', name: 'Hydrated', description: 'Hit your water goal for the first time', tier: 'starter', xp: 25, hidden: false, category: 'water' },
  { id: 'check_in', name: 'Check-in', description: 'Log your mood for 3 days', tier: 'starter', xp: 25, hidden: false, category: 'mood', target: 3 },

  // === EFFORT (earn in 1-3 months) ===
  { id: 'fifty_strong', name: 'Fifty Strong', description: 'Log 50 total workouts', tier: 'effort', xp: 75, hidden: false, category: 'workout', target: 50 },
  { id: 'variety_pack', name: 'Variety Pack', description: 'Log 5 different workout types', tier: 'effort', xp: 50, hidden: false, category: 'workout', target: 5 },
  { id: 'clean_streak', name: 'Clean Streak', description: '7 days of all-clean meals', tier: 'effort', xp: 50, hidden: false, category: 'meal', target: 7 },
  { id: 'hydration_hero', name: 'Hydration Hero', description: 'Hit water goal on 14 different days', tier: 'effort', xp: 75, hidden: false, category: 'water', target: 14 },
  { id: 'sleep_scientist', name: 'Sleep Scientist', description: 'Log sleep for 21 days total', tier: 'effort', xp: 50, hidden: false, category: 'sleep', target: 21 },
  { id: 'early_bird', name: 'Early Bird', description: 'Log before 7 AM on 10 different days', tier: 'effort', xp: 75, hidden: false, category: 'special', target: 10 },
  { id: 'perfect_day', name: 'Perfect Day', description: 'Log all 5 daily trackers in a single day', tier: 'effort', xp: 100, hidden: false, category: 'special' },

  // === SOCIAL (ongoing) ===
  { id: 'cheerleader', name: 'Cheerleader', description: 'Send 30 reactions on friends\' activities', tier: 'social', xp: 50, hidden: false, category: 'social', target: 30 },
  { id: 'motivator', name: 'Motivator', description: 'Send 10 nudges', tier: 'social', xp: 75, hidden: false, category: 'social', target: 10 },
  { id: 'challenge_finisher', name: 'Challenge Finisher', description: 'Complete 3 group challenges', tier: 'social', xp: 100, hidden: false, category: 'challenge', target: 3 },

  // === RARE (3-12 months) ===
  { id: '200_club', name: '200 Club', description: 'Log 200 total workouts', tier: 'rare', xp: 150, hidden: false, category: 'workout', target: 200 },
  { id: 'all_rounder', name: 'All-Rounder', description: 'Log all 9 workout types at least once', tier: 'rare', xp: 100, hidden: false, category: 'workout', target: 9 },
  { id: 'clean_machine', name: 'Clean Machine', description: '30 days of all-clean meals', tier: 'rare', xp: 150, hidden: false, category: 'meal', target: 30 },
  { id: 'perfect_week', name: 'Perfect Week', description: 'Log all 5 daily trackers every day for 7 straight days', tier: 'rare', xp: 200, hidden: false, category: 'special' },
  { id: 'comeback_kid', name: 'Comeback Kid', description: 'Recover a broken streak, then rebuild to 14+ days', tier: 'rare', xp: 100, hidden: true, category: 'streak' },

  // === LEGENDARY (6+ months) ===
  { id: '500_club', name: '500 Club', description: 'Log 500 total workouts', tier: 'legendary', xp: 300, hidden: false, category: 'workout', target: 500 },
  { id: 'xp_hoarder', name: 'XP Hoarder', description: 'Earn 50,000 total XP', tier: 'legendary', xp: 200, hidden: true, category: 'xp', target: 50000 },
  { id: 'night_and_day', name: 'Night & Day', description: 'Earn Early Bird and log after 10 PM on 10 different days', tier: 'legendary', xp: 200, hidden: true, category: 'special', target: 10 },

  // === GROUP (earned by entire squad) ===
  { id: 'full_house', name: 'Full House', description: 'Every active member logged today', tier: 'group', xp: 50, hidden: false, category: 'group' },
  { id: 'squad_streak', name: 'Squad Streak', description: 'Every active member holds a 7+ day streak', tier: 'group', xp: 100, hidden: false, category: 'group' },
  { id: 'team_effort', name: 'Team Effort', description: 'Complete 3 team challenges where everyone hit the target', tier: 'group', xp: 150, hidden: true, category: 'group', target: 3 },
]

export default BADGES

export function getBadgeById(id) {
  return BADGES.find(b => b.id === id) || null
}

export function getBadgesByCategory(category) {
  return BADGES.filter(b => b.category === category)
}

export function getBadgesByTier(tier) {
  return BADGES.filter(b => b.tier === tier)
}

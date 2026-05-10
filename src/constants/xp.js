// XP formulas and caps — matches spec exactly

export const WORKOUT_XP = {
  base: 30,            // +30 just for showing up
  per_minute: 1,       // +1 XP per minute of duration
  intensity: {
    light: 0,
    moderate: 20,
    intense: 40,
  },
  cap: 200,            // max per single workout
}

export const MEAL_XP = {
  clean: 15,           // 10 base + 5 clean bonus
  junk: 10,            // 10 base, no bonus
  all_four_bonus: 20,  // logging all 4 meals in a day
  cap: 80,             // max meal XP per day
}

export const WATER_XP = {
  per_bottle: 5,       // +5 per bottle
  goal_bonus: 10,      // +10 when hitting daily goal
  cap: 50,             // max per single award (matches SQL cap)
}

export const WEIGHT_XP = {
  log: 10,
}

export const MOOD_XP = {
  log: 10,             // base
  journal_bonus: 5,    // +5 if journal note is written
}

export const SLEEP_XP = {
  base: 15,
  goal_met_bonus: 10,  // +10 if met sleep goal
}

export const COMPLETION_XP = {
  all_five: 50,        // logging all 5 core trackers in a day
}

export const STREAK_XP = {
  // daily: min(streak_count * 10, 200)
  daily_multiplier: 10,
  daily_cap: 200,
  // weekly: min(weekly_streak * 50, 300)
  weekly_multiplier: 50,
  weekly_cap: 300,
  // milestone bonuses → constants/streaks.js (single source)
}

export const RECOVERY_COST = 100

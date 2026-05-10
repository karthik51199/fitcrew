import { WORKOUT_XP, MEAL_XP, WATER_XP, WEIGHT_XP, MOOD_XP, SLEEP_XP } from '../constants/xp'

// Calculate XP for a workout
// Spec: base 30 + 1/min + intensity (0/20/40), cap 200
export function calcWorkoutXP({ duration_minutes, intensity }) {
  const dur = Math.max(0, duration_minutes || 0)
  let xp = WORKOUT_XP.base
  xp += dur * WORKOUT_XP.per_minute
  xp += WORKOUT_XP.intensity[intensity] || 0
  return Math.min(xp, WORKOUT_XP.cap)
}

// Calculate XP for a single meal
// Spec: 10 base + 5 if clean
export function calcMealXP(is_clean) {
  return is_clean ? MEAL_XP.clean : MEAL_XP.junk
}

export function calcWaterXP(bottles, goal) {
  const b = Number(bottles) || 0
  let xp = Math.max(0, b) * WATER_XP.per_bottle
  if (goal && b >= goal) {
    xp += WATER_XP.goal_bonus
  }
  return Math.min(xp, WATER_XP.cap)
}

// Calculate XP for weight log
export function calcWeightXP() {
  return WEIGHT_XP.log
}

// Calculate XP for mood log
// Spec: 10 base + 5 if journal note
export function calcMoodXP(hasJournal) {
  return MOOD_XP.log + (hasJournal ? MOOD_XP.journal_bonus : 0)
}

// Calculate XP for sleep log
// Spec: 15 base + 10 if met goal
export function calcSleepXP(met_goal) {
  let xp = SLEEP_XP.base
  if (met_goal) {
    xp += SLEEP_XP.goal_met_bonus
  }
  return xp
}

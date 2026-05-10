// Shared constants, functions, and test harness for FitCrew simulations.
// Constants and formatters imported from src/ (single source of truth).
// Calculator and level functions kept here because src/ versions use
// extensionless imports that Node.js ESM can't resolve.

// ===== IMPORTS FROM SOURCE =====

import {
  WORKOUT_XP, MEAL_XP, WATER_XP, WEIGHT_XP, MOOD_XP, SLEEP_XP,
  COMPLETION_XP, STREAK_XP, RECOVERY_COST,
} from '../src/constants/xp.js'

import LEVELS from '../src/constants/levels.js'
import { STREAK_MILESTONES } from '../src/constants/streaks.js'
import { formatNumber, formatXP, formatHours, formatDuration } from '../src/utils/formatters.js'

export {
  WORKOUT_XP, MEAL_XP, WATER_XP, WEIGHT_XP, MOOD_XP, SLEEP_XP,
  COMPLETION_XP, STREAK_XP, RECOVERY_COST,
  LEVELS, STREAK_MILESTONES,
  formatNumber, formatXP, formatHours, formatDuration,
}

// ===== XP CALCULATORS (mirrors src/utils/xpCalculator.js) =====

export function calcWorkoutXP({ duration_minutes, intensity }) {
  const dur = Math.max(0, duration_minutes || 0)
  let xp = WORKOUT_XP.base
  xp += dur * WORKOUT_XP.per_minute
  xp += WORKOUT_XP.intensity[intensity] || 0
  return Math.min(xp, WORKOUT_XP.cap)
}

export function calcMealXP(is_clean) {
  return is_clean ? MEAL_XP.clean : MEAL_XP.junk
}

export function calcWaterXP(bottles, goal) {
  const b = Number(bottles) || 0
  let xp = Math.max(0, b) * WATER_XP.per_bottle
  if (goal && b >= goal) xp += WATER_XP.goal_bonus
  return Math.min(xp, WATER_XP.cap)
}

export function calcWeightXP() { return WEIGHT_XP.log }

export function calcMoodXP(hasJournal) {
  return MOOD_XP.log + (hasJournal ? MOOD_XP.journal_bonus : 0)
}

export function calcSleepXP(met_goal) {
  return SLEEP_XP.base + (met_goal ? SLEEP_XP.goal_met_bonus : 0)
}

// ===== LEVEL SYSTEM (mirrors src/utils/levelUtils.js) =====

export function getLevelInfo(totalXP) {
  let current = LEVELS[0]
  for (let i = LEVELS.length - 1; i >= 0; i--) {
    if (totalXP >= LEVELS[i].xp) { current = LEVELS[i]; break }
  }
  const next = LEVELS.find(l => l.level === current.level + 1)
  const xpForCurrentLevel = current.xp
  const xpForNextLevel = next ? next.xp : current.xp
  const xpIntoLevel = totalXP - xpForCurrentLevel
  const xpNeededForNext = xpForNextLevel - xpForCurrentLevel
  return {
    level: current.level, title: current.title, totalXP,
    xpIntoLevel, xpNeededForNext,
    progress: xpNeededForNext > 0 ? xpIntoLevel / xpNeededForNext : 1,
    isMaxLevel: !next,
  }
}

// ===== TEST HARNESS =====

export function createHarness() {
  const errors = []
  const warnings = []
  let totalActions = 0

  function assert(condition, message) {
    if (!condition) {
      errors.push(`FAIL: ${message}`)
      return false
    }
    return true
  }

  function warn(message) {
    warnings.push(`WARN: ${message}`)
  }

  function addActions(n) { totalActions += n }

  function printResults(label, edgeResults) {
    console.log('\n══════════════════════════════════════════')
    console.log(`  ${label} — RESULTS`)
    console.log('══════════════════════════════════════════\n')

    if (errors.length > 0) {
      console.log(`  ✗ ${errors.length} ERROR(S):`)
      for (const e of errors) console.log(`    ${e}`)
    } else {
      console.log('  ✓ All assertions passed')
    }

    if (warnings.length > 0) {
      console.log(`\n  ⚠ ${warnings.length} WARNING(S):`)
      for (const w of warnings) console.log(`    ${w}`)
    }

    if (totalActions > 0) {
      console.log(`\n  Total actions simulated: ${totalActions}`)
    }
    if (edgeResults) {
      console.log(`  Edge case tests: ${edgeResults.passed} passed, ${edgeResults.failed} failed`)
    }
    console.log(`  Errors: ${errors.length}`)
    console.log(`  Warnings: ${warnings.length}`)

    if (errors.length > 0 || (edgeResults && edgeResults.failed > 0)) {
      process.exitCode = 1
    }
  }

  return { errors, warnings, totalActions: () => totalActions, assert, warn, addActions, printResults }
}

// ===== SIMULATION ENGINE =====

export function simulateDay(day, persona, harness) {
  const dayXP = { workout: 0, meals: 0, water: 0, mood: 0, sleep: 0, weight: 0, completion: 0 }
  const trackersLogged = { workout: false, meal: false, water: false, mood: false, sleep: false }
  const dayActions = []

  if (persona.shouldLog(day, 'workout')) {
    for (const w of persona.getWorkouts(day)) {
      const xp = calcWorkoutXP(w)
      harness.assert(typeof xp === 'number' && isFinite(xp), `${persona.name} day ${day}: calcWorkoutXP returned ${xp} for ${JSON.stringify(w)}`)
      harness.assert(xp >= 0, `${persona.name} day ${day}: negative workout XP ${xp}`)
      harness.assert(xp <= WORKOUT_XP.cap, `${persona.name} day ${day}: workout XP ${xp} exceeds cap`)
      dayXP.workout += xp
      dayActions.push(`workout:${w.type} ${w.duration_minutes}min ${w.intensity} → ${xp}XP`)
      harness.addActions(1)
    }
    trackersLogged.workout = true
  }

  if (persona.shouldLog(day, 'meals')) {
    let mealXPToday = 0
    const meals = persona.getMeals(day)
    for (const m of meals) {
      const xp = calcMealXP(m.is_clean)
      harness.assert(typeof xp === 'number' && isFinite(xp), `${persona.name} day ${day}: calcMealXP returned ${xp}`)
      mealXPToday += xp
      dayActions.push(`meal:${m.type} ${m.is_clean ? 'clean' : 'junk'} → ${xp}XP`)
      harness.addActions(1)
    }
    if (meals.length === 4) {
      mealXPToday += MEAL_XP.all_four_bonus
      dayActions.push(`meal:4-meal-bonus → ${MEAL_XP.all_four_bonus}XP`)
    }
    dayXP.meals = mealXPToday
    trackersLogged.meal = true
  }

  if (persona.shouldLog(day, 'water')) {
    const bottles = persona.getWaterBottles(day)
    const xp = calcWaterXP(bottles, persona.waterGoal)
    harness.assert(typeof xp === 'number' && isFinite(xp), `${persona.name} day ${day}: calcWaterXP returned ${xp} for bottles=${bottles}`)
    harness.assert(xp >= 0, `${persona.name} day ${day}: negative water XP ${xp} for bottles=${bottles}`)
    harness.assert(xp <= WATER_XP.cap, `${persona.name} day ${day}: water XP ${xp} exceeds cap`)
    dayXP.water = xp
    dayActions.push(`water:${bottles}/${persona.waterGoal} → ${xp}XP`)
    harness.addActions(1)
    trackersLogged.water = true
  }

  if (persona.shouldLog(day, 'mood')) {
    const hasJournal = persona.getJournal ? persona.getJournal(day) : Math.random() > 0.5
    const xp = calcMoodXP(hasJournal)
    harness.assert(typeof xp === 'number' && isFinite(xp), `${persona.name} day ${day}: calcMoodXP returned ${xp}`)
    dayXP.mood = xp
    dayActions.push(`mood:${hasJournal ? 'with journal' : 'no journal'} → ${xp}XP`)
    harness.addActions(1)
    trackersLogged.mood = true
  }

  if (persona.shouldLog(day, 'sleep')) {
    const hours = persona.getSleepHours(day)
    const metGoal = hours >= persona.sleepGoal
    const xp = calcSleepXP(metGoal)
    harness.assert(typeof xp === 'number' && isFinite(xp), `${persona.name} day ${day}: calcSleepXP returned ${xp}`)
    dayXP.sleep = xp
    const formatted = formatHours(hours)
    harness.assert(typeof formatted === 'string' && formatted.endsWith('h'), `${persona.name} day ${day}: formatHours(${hours}) = "${formatted}"`)
    dayActions.push(`sleep:${hours}h → ${xp}XP`)
    harness.addActions(1)
    trackersLogged.sleep = true
  }

  if (persona.shouldLog(day, 'weight')) {
    const xp = calcWeightXP()
    dayXP.weight = xp
    dayActions.push(`weight → ${xp}XP`)
    harness.addActions(1)
  }

  const allFive = Object.values(trackersLogged).every(Boolean)
  if (allFive) {
    dayXP.completion = COMPLETION_XP.all_five
    dayActions.push(`completion → ${COMPLETION_XP.all_five}XP`)
  }

  const logged = Object.values(trackersLogged).some(Boolean)
  if (logged) {
    persona.streak++
  } else if (persona.streak > 0) {
    persona.streak = 0
  }

  const totalDayXP = Object.values(dayXP).reduce((s, v) => s + v, 0)
  persona.totalXP += totalDayXP

  const fmtNum = formatNumber(persona.totalXP)
  harness.assert(typeof fmtNum === 'string', `formatNumber(${persona.totalXP}) returned non-string`)
  const fmtXP = formatXP(totalDayXP)
  harness.assert(typeof fmtXP === 'string' && fmtXP.includes('XP'), `formatXP(${totalDayXP}) = "${fmtXP}"`)
  const lvl = getLevelInfo(persona.totalXP)
  harness.assert(lvl.level >= 1 && lvl.level <= 20, `${persona.name} level ${lvl.level} out of range for XP ${persona.totalXP}`)
  harness.assert(lvl.progress >= 0 && lvl.progress <= 1, `${persona.name} progress ${lvl.progress} out of range`)

  return { persona: persona.name, day, actions: dayActions, dayXP: totalDayXP, totalXP: persona.totalXP, streak: persona.streak, level: lvl }
}

export function runSimulation(personas, days, harness) {
  const dailySummaries = []
  for (let day = 1; day <= days; day++) {
    const dayResults = []
    for (const persona of personas) {
      dayResults.push(simulateDay(day, persona, harness))
    }
    const dayTotal = dayResults.reduce((s, r) => s + r.dayXP, 0)
    const dayActions = dayResults.reduce((s, r) => s + r.actions.length, 0)
    dailySummaries.push({ day, totalXP: dayTotal, actions: dayActions, results: dayResults })
    console.log(`  Day ${String(day).padStart(2)}: ${dayActions} actions, ${dayTotal} XP awarded`)
  }
  console.log(`\n  Total actions across all days: ${harness.totalActions()}`)
  return dailySummaries
}

export function printFinalState(personas, harness) {
  console.log('\n══════════════════════════════════════════')
  console.log('  FINAL USER STATE')
  console.log('══════════════════════════════════════════\n')

  console.log('  Name     │ Profile           │ Level │ Total XP │ Streak │ Title')
  console.log('  ─────────┼───────────────────┼───────┼──────────┼────────┼──────────')
  for (const p of personas) {
    const lvl = getLevelInfo(p.totalXP)
    console.log(`  ${p.name.padEnd(8)} │ ${p.profile.padEnd(17)} │   ${String(lvl.level).padStart(2)}  │ ${String(p.totalXP).padStart(8)} │   ${String(p.streak).padStart(4)} │ ${lvl.title}`)
  }

  console.log('\n══════════════════════════════════════════')
  console.log('  DATA INTEGRITY CHECKS')
  console.log('══════════════════════════════════════════\n')

  for (const p of personas) {
    harness.assert(p.totalXP >= 0, `${p.name} has negative total XP: ${p.totalXP}`)
    harness.assert(isFinite(p.totalXP), `${p.name} has non-finite total XP: ${p.totalXP}`)
    harness.assert(p.streak >= 0, `${p.name} has negative streak: ${p.streak}`)
    const lvl = getLevelInfo(p.totalXP)
    harness.assert(lvl.level >= 1 && lvl.level <= 20, `${p.name} has invalid level: ${lvl.level}`)
    harness.assert(lvl.progress >= 0 && lvl.progress <= 1, `${p.name} has invalid progress: ${lvl.progress}`)
  }
  console.log(`  Integrity checks complete`)
}
